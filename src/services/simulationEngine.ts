/**
 * DFIMS Simulation Engine
 * Simulates physical degradation models for 4 critical vehicle components
 * and handles anomaly injection and time progression.
 */

import { Asset, AssetStatus, ComponentHealth, ComponentType, SensorTelemetry, AnomalyAlert } from '../types/fleet';

export interface AnomalyInjectionRequest {
  assetId: string;
  component: ComponentType;
  anomalyType: 'bearing_defect' | 'brake_sticking' | 'engine_oil_leak' | 'tyre_puncture';
}

export class SimulationEngine {
  /**
   * Advance one simulation day for all assets.
   * If an asset is in maintenance or inspection on that day, its components get serviced.
   */
  public static simulateNextDay(
    assets: Asset[],
    currentDay: number,
    maintenanceAssetMap: Map<string, { type: 'preventive_inspection' | 'component_replacement'; component?: ComponentType }>
  ): { assets: Asset[]; newAnomalies: AnomalyAlert[] } {
    const nextDay = currentDay + 1;
    const newAnomalies: AnomalyAlert[] = [];

    const updatedAssets = assets.map((asset) => {
      const isServicedToday = maintenanceAssetMap.has(asset.id);
      const serviceInfo = maintenanceAssetMap.get(asset.id);

      // Clone components
      const components: Record<ComponentType, ComponentHealth> = JSON.parse(JSON.stringify(asset.components));
      let currentTelemetry = { ...asset.currentTelemetry };

      if (isServicedToday) {
        // Asset is under maintenance today
        if (serviceInfo?.type === 'component_replacement' && serviceInfo.component) {
          // Replace the specific faulty component
          const comp = serviceInfo.component;
          components[comp] = {
            ...components[comp],
            healthIndex: 100,
            rulDays: comp === 'brakes' ? 45 : comp === 'bearings' ? 50 : comp === 'engine' ? 60 : 40,
            status: 'optimal',
            lastReplacedDaysAgo: 0,
          };
          if (comp === 'brakes') {
            currentTelemetry.brakePadWearPct = 0;
            currentTelemetry.brakeTempC = 65;
          } else if (comp === 'bearings') {
            currentTelemetry.bearingVibrationRms = 1.05;
            currentTelemetry.bearingTempC = 55;
          } else if (comp === 'engine') {
            currentTelemetry.engineOilPressurePsi = 50;
            currentTelemetry.engineTempC = 90;
          } else if (comp === 'tyres') {
            currentTelemetry.tyreTreadDepthMm = 8.0;
            currentTelemetry.tyrePressurePsi = 33.5;
          }
        } else if (serviceInfo?.type === 'preventive_inspection') {
          // General inspection + lubrication + tyre top-up
          currentTelemetry.tyrePressurePsi = 33.5;
          if (components.tyres.healthIndex > 30) {
            components.tyres.healthIndex = Math.min(100, components.tyres.healthIndex + 5);
          }
        }

        // Clear active resolved anomalies for the serviced component
        const remainingAnomalies = asset.activeAnomalies.filter((a) => {
          if (serviceInfo?.type === 'component_replacement' && a.component === serviceInfo.component) {
            return false;
          }
          if (serviceInfo?.type === 'preventive_inspection' && a.severity === 'low') {
            return false;
          }
          return true;
        });

        const minRul = Math.min(...Object.values(components).map((c) => c.rulDays));
        const limitingComp = (Object.keys(components) as ComponentType[]).find(
          (k) => components[k].rulDays === minRul
        ) || 'brakes';

        return {
          ...asset,
          currentStatus: 'in_maintenance' as AssetStatus,
          components,
          lastInspectionDay: serviceInfo?.type === 'preventive_inspection' ? nextDay : asset.lastInspectionDay,
          nextInspectionDueDay: serviceInfo?.type === 'preventive_inspection' ? nextDay + 7 : asset.nextInspectionDueDay,
          minComponentRulDays: minRul,
          limitingComponent: limitingComp,
          overallHealthIndex: Math.round(
            (components.brakes.healthIndex +
              components.bearings.healthIndex +
              components.engine.healthIndex +
              components.tyres.healthIndex) /
              4
          ),
          activeAnomalies: remainingAnomalies,
        };
      }

      // Operational degradation on regular road drive (approx 120 - 180 km/day)
      const dailyKm = 120 + Math.round((Math.random() - 0.5) * 50);
      const totalKm = asset.totalMileageKm + dailyKm;
      const hours = asset.currentTelemetry.hourmeterHours + 4.2;

      // 1. BRAKES: Linear wear model with usage
      // Wear rate ~ 1.5 - 2.5% per operational day
      const wearDelta = 1.4 + Math.random() * 0.8;
      const newBrakeWear = Math.min(100, currentTelemetry.brakePadWearPct + wearDelta);
      const newBrakeTemp = Math.round(65 + newBrakeWear * 0.95 + (Math.random() - 0.5) * 12);
      const newBrakePressure = Math.round(85 + (Math.random() - 0.5) * 6);

      // 2. BEARINGS: Exponential degradation model
      // V(t) = V(0) * e^(alpha * t)
      const alpha = 0.045; // Degradation rate parameter
      const vibNoise = (Math.random() - 0.48) * 0.15;
      const newBearingVib = Number(
        Math.min(9.5, Math.max(0.7, currentTelemetry.bearingVibrationRms * Math.exp(alpha) + vibNoise)).toFixed(2)
      );
      const newBearingTemp = Math.round(52 + newBearingVib * 3.6 + (Math.random() - 0.5) * 4);

      // 3. ENGINE: Random walk with negative drift for oil pressure
      // P(t) = P(t-1) - drift + Gaussian noise
      const drift = 0.35;
      const walkStep = (Math.random() - 0.52) * 1.2;
      const newEngineOil = Math.max(12, Math.round(currentTelemetry.engineOilPressurePsi - drift + walkStep));
      const newEngineTemp = Math.round(91 + (50 - newEngineOil) * 0.45 + (Math.random() - 0.5) * 3);
      const newRpm = Math.round(2000 + (Math.random() - 0.5) * 300);

      // 4. TYRES: Linear tread wear + gradual pressure leakage
      const treadDelta = 0.07 + Math.random() * 0.04;
      const newTread = Number(Math.max(1.0, currentTelemetry.tyreTreadDepthMm - treadDelta).toFixed(2));
      const pressureLoss = 0.08 + Math.random() * 0.05;
      const newTyrePressure = Number(Math.max(18.0, currentTelemetry.tyrePressurePsi - pressureLoss).toFixed(1));
      const newTyreTemp = Math.round(36 + (Math.random() - 0.5) * 6);

      // Calculate component RUL and health index
      // Brakes: failure at 95% wear
      const brakeRul = Math.max(0, Math.round((95 - newBrakeWear) / 1.8));
      components.brakes.healthIndex = Math.max(0, Math.min(100, Math.round(100 - newBrakeWear)));
      components.brakes.rulDays = brakeRul;
      components.brakes.status = brakeRul <= 2 ? 'critical' : brakeRul <= 5 ? 'warning' : 'optimal';

      // Bearings: failure threshold 6.5 mm/s
      const bearingRul = Math.max(0, Math.round(Math.max(0, (6.5 - newBearingVib) * 3.2)));
      components.bearings.healthIndex = Math.max(0, Math.min(100, Math.round(100 - (newBearingVib / 6.5) * 100)));
      components.bearings.rulDays = bearingRul;
      components.bearings.status = bearingRul <= 2 ? 'critical' : bearingRul <= 5 ? 'warning' : 'optimal';

      // Engine: failure threshold 22 psi
      const engineRul = Math.max(0, Math.round((newEngineOil - 20) * 1.4));
      components.engine.healthIndex = Math.max(0, Math.min(100, Math.round((newEngineOil / 50) * 100)));
      components.engine.rulDays = engineRul;
      components.engine.status = engineRul <= 2 ? 'critical' : engineRul <= 5 ? 'warning' : 'optimal';

      // Tyres: legal tread limit 1.6 mm or pressure < 24 psi
      const tyreRul = Math.max(0, Math.min(
        Math.round((newTread - 1.6) * 5.0),
        Math.round((newTyrePressure - 24) * 2.5)
      ));
      components.tyres.healthIndex = Math.max(0, Math.min(100, Math.round((newTread / 8.0) * 100)));
      components.tyres.rulDays = tyreRul;
      components.tyres.status = tyreRul <= 2 ? 'critical' : tyreRul <= 5 ? 'warning' : 'optimal';

      const minRul = Math.min(brakeRul, bearingRul, engineRul, tyreRul);
      let limitingComp: ComponentType = 'brakes';
      if (minRul === bearingRul) limitingComp = 'bearings';
      else if (minRul === engineRul) limitingComp = 'engine';
      else if (minRul === tyreRul) limitingComp = 'tyres';

      const overallHealth = Math.round(
        (components.brakes.healthIndex +
          components.bearings.healthIndex +
          components.engine.healthIndex +
          components.tyres.healthIndex) /
          4
      );

      const newTelemetryRecord: SensorTelemetry = {
        timestamp: `Day ${nextDay} 17:00:00`,
        brakeTempC: newBrakeTemp,
        brakePadWearPct: Math.round(newBrakeWear),
        brakeLinePressureBar: newBrakePressure,
        bearingVibrationRms: newBearingVib,
        bearingTempC: newBearingTemp,
        engineTempC: newEngineTemp,
        engineOilPressurePsi: newEngineOil,
        engineRpm: newRpm,
        tyrePressurePsi: newTyrePressure,
        tyreTreadDepthMm: newTread,
        tyreTempC: newTyreTemp,
        dailyOdometerKm: dailyKm,
        totalOdometerKm: totalKm,
        hourmeterHours: Number(hours.toFixed(1)),
        latitude: Number((asset.currentTelemetry.latitude + (Math.random() - 0.5) * 0.02).toFixed(5)),
        longitude: Number((asset.currentTelemetry.longitude + (Math.random() - 0.5) * 0.02).toFixed(5)),
      };

      const telemetryHistory = [...asset.telemetryHistory.slice(-9), newTelemetryRecord];

      // Automatic Anomaly Detection Check (Isolation Forest emulation)
      const currentActiveAnomalies = [...asset.activeAnomalies];

      // Check bearing vibration anomaly
      if (newBearingVib > 5.0 && !currentActiveAnomalies.some((a) => a.component === 'bearings')) {
        const alert: AnomalyAlert = {
          id: `ANOM-${nextDay}-${asset.id}-BRG`,
          assetId: asset.id,
          component: 'bearings',
          sensorName: 'Wheel Bearing Vibration RMS',
          detectedAtDay: nextDay,
          timestamp: newTelemetryRecord.timestamp,
          anomalyScore: -0.68,
          severity: newBearingVib > 6.5 ? 'critical' : 'high',
          description: `Vibration elevated to ${newBearingVib} mm/s (exponential degradation phase).`,
          isResolved: false,
          recommendedAction: 'Inspect wheel hub bearing assembly; replace before race defect propagates.',
        };
        currentActiveAnomalies.push(alert);
        newAnomalies.push(alert);
      }

      // Check brake temperature / wear anomaly
      if (newBrakeTemp > 180 && !currentActiveAnomalies.some((a) => a.component === 'brakes')) {
        const alert: AnomalyAlert = {
          id: `ANOM-${nextDay}-${asset.id}-BRK`,
          assetId: asset.id,
          component: 'brakes',
          sensorName: 'Brake Disc Temperature',
          detectedAtDay: nextDay,
          timestamp: newTelemetryRecord.timestamp,
          anomalyScore: -0.59,
          severity: newBrakeWear > 90 ? 'critical' : 'medium',
          description: `Brake disc temperature reached ${newBrakeTemp}°C with ${Math.round(newBrakeWear)}% pad wear.`,
          isResolved: false,
          recommendedAction: 'Schedule friction pad replacement and caliper stroke inspection.',
        };
        currentActiveAnomalies.push(alert);
        newAnomalies.push(alert);
      }

      // Check engine oil pressure anomaly
      if (newEngineOil < 24 && !currentActiveAnomalies.some((a) => a.component === 'engine')) {
        const alert: AnomalyAlert = {
          id: `ANOM-${nextDay}-${asset.id}-ENG`,
          assetId: asset.id,
          component: 'engine',
          sensorName: 'Engine Oil Pressure',
          detectedAtDay: nextDay,
          timestamp: newTelemetryRecord.timestamp,
          anomalyScore: -0.74,
          severity: newEngineOil < 18 ? 'critical' : 'high',
          description: `Engine oil pressure fell to ${newEngineOil} psi (threshold 25 psi).`,
          isResolved: false,
          recommendedAction: 'Immediate oil gallery and sump check; danger of bearing seizure.',
        };
        currentActiveAnomalies.push(alert);
        newAnomalies.push(alert);
      }

      // Check tyre pressure anomaly
      if (newTyrePressure < 25 && !currentActiveAnomalies.some((a) => a.component === 'tyres')) {
        const alert: AnomalyAlert = {
          id: `ANOM-${nextDay}-${asset.id}-TYR`,
          assetId: asset.id,
          component: 'tyres',
          sensorName: 'Tyre Pressure Sensor',
          detectedAtDay: nextDay,
          timestamp: newTelemetryRecord.timestamp,
          anomalyScore: -0.62,
          severity: newTyrePressure < 22 ? 'critical' : 'medium',
          description: `Tyre pressure dropped to ${newTyrePressure} psi (abnormal leakage pattern).`,
          isResolved: false,
          recommendedAction: 'Depot tyre pressure inflation & valve stem seal inspection.',
        };
        currentActiveAnomalies.push(alert);
        newAnomalies.push(alert);
      }

      // Asset status: if RUL === 0, grounded!
      let currentStatus: AssetStatus = 'operational';
      if (minRul <= 0) {
        currentStatus = 'grounded';
      }

      return {
        ...asset,
        totalMileageKm: totalKm,
        currentStatus,
        overallHealthIndex: overallHealth,
        minComponentRulDays: minRul,
        limitingComponent: limitingComp,
        components,
        currentTelemetry: newTelemetryRecord,
        telemetryHistory,
        activeAnomalies: currentActiveAnomalies,
      };
    });

    return { assets: updatedAssets, newAnomalies };
  }

  /**
   * Researcher manual anomaly injection
   */
  public static injectAnomaly(assets: Asset[], req: AnomalyInjectionRequest, currentDay: number): { assets: Asset[]; alert: AnomalyAlert } {
    let injectedAlert: AnomalyAlert | null = null;

    const updatedAssets = assets.map((asset) => {
      if (asset.id !== req.assetId) return asset;

      const components = { ...asset.components };
      const currentTelemetry = { ...asset.currentTelemetry };

      let desc = '';
      let sensor = '';
      let action = '';

      if (req.anomalyType === 'bearing_defect') {
        currentTelemetry.bearingVibrationRms = 6.85;
        currentTelemetry.bearingTempC = 84;
        components.bearings.healthIndex = 12;
        components.bearings.rulDays = 1;
        components.bearings.status = 'critical';
        sensor = 'Wheel Bearing Vibration RMS';
        desc = 'Injected inner race flaking fault: vibration spiked to 6.85 mm/s';
        action = 'Urgent replacement of wheel bearing hub before catastrophic seizure';
      } else if (req.anomalyType === 'brake_sticking') {
        currentTelemetry.brakeTempC = 255;
        currentTelemetry.brakePadWearPct = 94;
        components.brakes.healthIndex = 8;
        components.brakes.rulDays = 1;
        components.brakes.status = 'critical';
        sensor = 'Brake Disc Temperature';
        desc = 'Injected caliper sticking fault: thermal surge to 255°C';
        action = 'Emergency brake caliper overhaul and rotor re-facing';
      } else if (req.anomalyType === 'engine_oil_leak') {
        currentTelemetry.engineOilPressurePsi = 16;
        currentTelemetry.engineTempC = 112;
        components.engine.healthIndex = 15;
        components.engine.rulDays = 1;
        components.engine.status = 'critical';
        sensor = 'Engine Oil Pressure Sensor';
        desc = 'Injected rapid oil seal breach: pressure plummeted to 16 psi';
        action = 'Immediate vehicle shutdown and oil circuit pressure testing';
      } else if (req.anomalyType === 'tyre_puncture') {
        currentTelemetry.tyrePressurePsi = 20.2;
        components.tyres.healthIndex = 18;
        components.tyres.rulDays = 1;
        components.tyres.status = 'critical';
        sensor = 'Tyre Pressure Sensor (TPMS)';
        desc = 'Injected tread puncture: pressure dropped to 20.2 psi';
        action = 'Tyre replacement or vulcanisation patch repair';
      }

      const alert: AnomalyAlert = {
        id: `INJECT-${currentDay}-${asset.id}-${Date.now().toString().slice(-4)}`,
        assetId: asset.id,
        component: req.component,
        sensorName: sensor,
        detectedAtDay: currentDay,
        timestamp: `Day ${currentDay} (Injected)`,
        anomalyScore: -0.88,
        severity: 'critical',
        description: desc,
        isResolved: false,
        recommendedAction: action,
      };

      injectedAlert = alert;

      const minRul = Math.min(...Object.values(components).map((c) => c.rulDays));
      const limitingComp = (Object.keys(components) as ComponentType[]).find(
        (k) => components[k].rulDays === minRul
      ) || 'brakes';

      return {
        ...asset,
        components,
        currentTelemetry,
        minComponentRulDays: minRul,
        limitingComponent: limitingComp,
        overallHealthIndex: Math.round(
          (components.brakes.healthIndex +
            components.bearings.healthIndex +
            components.engine.healthIndex +
            components.tyres.healthIndex) /
            4
        ),
        activeAnomalies: [alert, ...asset.activeAnomalies],
      };
    });

    return { assets: updatedAssets, alert: injectedAlert! };
  }
}
