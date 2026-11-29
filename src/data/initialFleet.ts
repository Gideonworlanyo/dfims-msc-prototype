/**
 * Initial 20 Light Passenger Vehicles fleet dataset
 * Represents realistic fleet assets with varied operational age, degradation, and mileage.
 */
import { Asset, ComponentHealth, SensorTelemetry } from '../types/fleet';

const FLEET_MODELS = [
  { make: 'Toyota', model: 'Corolla Hybrid', year: 2022 },
  { make: 'Ford', model: 'Focus Fleet', year: 2021 },
  { make: 'Volkswagen', model: 'Golf 1.5 TSI', year: 2023 },
  { make: 'Hyundai', model: 'Elantra Active', year: 2022 },
  { make: 'Honda', model: 'Civic Tourer', year: 2021 },
  { make: 'Nissan', model: 'Sentra SV', year: 2023 },
  { make: 'Skoda', model: 'Octavia Combi', year: 2022 },
  { make: 'Kia', model: 'Forte LXS', year: 2024 },
  { make: 'Toyota', model: 'Prius Prime', year: 2023 },
  { make: 'Mazda', model: '3 SkyActiv', year: 2022 }
];

function generateInitialTelemetry(
  dayOffset: number,
  bWear: number,
  bVib: number,
  eOil: number,
  tTread: number,
  tPress: number
): SensorTelemetry {
  const noise = (Math.random() - 0.5) * 0.08;
  return {
    timestamp: `Day ${dayOffset} 16:00:00`,
    brakeTempC: Math.round(75 + bWear * 0.8 + (Math.random() - 0.5) * 8),
    brakePadWearPct: Math.min(100, Math.round(bWear)),
    brakeLinePressureBar: Math.round(85 + (Math.random() - 0.5) * 6),
    bearingVibrationRms: Number((bVib * (1 + noise)).toFixed(2)),
    bearingTempC: Math.round(58 + bVib * 3.2 + (Math.random() - 0.5) * 4),
    engineTempC: Math.round(91 + (Math.random() - 0.5) * 4),
    engineOilPressurePsi: Math.round(eOil + (Math.random() - 0.5) * 3),
    engineRpm: Math.round(1950 + (Math.random() - 0.5) * 200),
    tyrePressurePsi: Number((tPress + (Math.random() - 0.5) * 0.4).toFixed(1)),
    tyreTreadDepthMm: Number(Math.max(1.2, tTread).toFixed(2)),
    tyreTempC: Math.round(38 + (Math.random() - 0.5) * 5),
    dailyOdometerKm: Math.round(140 + (Math.random() - 0.5) * 40),
    totalOdometerKm: 45000 + dayOffset * 150,
    hourmeterHours: Math.round(1800 + dayOffset * 4.5),
    latitude: 51.5074 + (Math.random() - 0.5) * 0.15,
    longitude: -0.1278 + (Math.random() - 0.5) * 0.15,
  };
}

export function createInitialFleet(): Asset[] {
  const assets: Asset[] = [];

  for (let i = 1; i <= 20; i++) {
    const id = `VH-${String(i).padStart(3, '0')}`;
    const modelInfo = FLEET_MODELS[(i - 1) % FLEET_MODELS.length];
    const baseMileage = 32000 + i * 3800;

    // Distribute component initial conditions with varied wear so that some need maintenance soon
    // Specific test scenarios:
    // VH-003: Bearing vibration high (needs repair around day 3)
    // VH-007: Brake pads almost worn out (needs repair around day 4)
    // VH-012: Tyres near legal limit (needs service around day 5)
    // VH-018: Engine oil pressure drop (needs service around day 2)
    // Other assets have normal degradation spread across the 14-day horizon

    let initBrakeWear = 20 + ((i * 7) % 65);
    let initBearingVib = 1.1 + ((i * 11) % 40) / 20; // 1.1 to ~3.1 mm/s
    let initEngineOil = 48 - ((i * 3) % 18); // 30 to 48 psi
    let initTyreTread = 7.5 - ((i * 9) % 55) / 10; // 2.0 to 7.5 mm
    let initTyrePressure = 33.5 - ((i * 2) % 6) / 2; // 30.5 to 33.5 psi

    // Pre-program specific research scenarios
    if (i === 3) {
      initBearingVib = 5.2; // High vibration!
    } else if (i === 7) {
      initBrakeWear = 88; // Severely worn pads!
    } else if (i === 12) {
      initTyreTread = 2.1; // Close to 1.6mm limit!
      initTyrePressure = 28.0;
    } else if (i === 18) {
      initEngineOil = 24; // Critical oil pressure!
    }

    // Calculate approximate RULs based on degradation formulas
    // Brakes: wear limit 95% -> RUL = (95 - wear) / wearRatePerDay
    const brakeRul = Math.max(1, Math.round((95 - initBrakeWear) / 1.8));
    // Bearings: exponential threshold 6.5 mm/s -> RUL based on log(threshold / current)
    const bearingRul = Math.max(1, Math.round(Math.max(1, (6.5 - initBearingVib) * 3.5)));
    // Engine: oil pressure threshold 22 psi
    const engineRul = Math.max(1, Math.round((initEngineOil - 20) * 1.5));
    // Tyres: tread limit 1.6mm
    const tyreRul = Math.max(1, Math.round((initTyreTread - 1.6) * 5.2));

    const components: Record<'brakes' | 'bearings' | 'engine' | 'tyres', ComponentHealth> = {
      brakes: {
        component: 'brakes',
        name: 'Disc & Pad Assembly',
        healthIndex: Math.max(5, Math.min(100, Math.round(100 - initBrakeWear))),
        rulDays: brakeRul,
        confidence: 0.92,
        degradationModel: 'linear_wear',
        status: brakeRul <= 2 ? 'critical' : brakeRul <= 5 ? 'warning' : 'optimal',
        lastReplacedDaysAgo: 45 + (i * 4),
      },
      bearings: {
        component: 'bearings',
        name: 'Wheel Hub Bearings',
        healthIndex: Math.max(5, Math.min(100, Math.round(100 - (initBearingVib / 6.5) * 100))),
        rulDays: bearingRul,
        confidence: 0.89,
        degradationModel: 'exponential',
        status: bearingRul <= 2 ? 'critical' : bearingRul <= 5 ? 'warning' : 'optimal',
        lastReplacedDaysAgo: 70 + (i * 6),
      },
      engine: {
        component: 'engine',
        name: 'Engine Lubrication & Cam',
        healthIndex: Math.max(5, Math.min(100, Math.round((initEngineOil / 50) * 100))),
        rulDays: engineRul,
        confidence: 0.94,
        degradationModel: 'random_walk',
        status: engineRul <= 2 ? 'critical' : engineRul <= 5 ? 'warning' : 'optimal',
        lastReplacedDaysAgo: 30 + (i * 3),
      },
      tyres: {
        component: 'tyres',
        name: 'Tyre Set (Tread & Valves)',
        healthIndex: Math.max(5, Math.min(100, Math.round((initTyreTread / 8.0) * 100))),
        rulDays: tyreRul,
        confidence: 0.96,
        degradationModel: 'linear_pressure_loss',
        status: tyreRul <= 2 ? 'critical' : tyreRul <= 5 ? 'warning' : 'optimal',
        lastReplacedDaysAgo: 60 + (i * 5),
      },
    };

    const minRul = Math.min(brakeRul, bearingRul, engineRul, tyreRul);
    let limitingComp: 'brakes' | 'bearings' | 'engine' | 'tyres' = 'brakes';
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

    // Initial telemetry history (last 5 days)
    const telemetryHistory: SensorTelemetry[] = [];
    for (let d = -4; d <= 0; d++) {
      const pastBrakeWear = Math.max(0, initBrakeWear + d * 1.5);
      const pastBearingVib = Math.max(0.8, initBearingVib + d * 0.12);
      const pastEngineOil = Math.min(52, initEngineOil - d * 0.4);
      const pastTyreTread = Math.min(8.0, initTyreTread - d * 0.08);
      const pastTyrePress = Math.min(34.0, initTyrePressure - d * 0.1);
      telemetryHistory.push(
        generateInitialTelemetry(d, pastBrakeWear, pastBearingVib, pastEngineOil, pastTyreTread, pastTyrePress)
      );
    }

    const currentTelemetry = telemetryHistory[telemetryHistory.length - 1];

    // Weekly inspection: last inspected between -6 and 0 days ago
    const lastInspectionDay = -((i * 3) % 7);
    const nextInspectionDueDay = lastInspectionDay + 7;

    assets.push({
      id,
      plateNumber: `FL-${24 + (i % 30)}-${String.fromCharCode(65 + (i % 26))}${String.fromCharCode(65 + ((i + 3) % 26))}`,
      make: modelInfo.make,
      model: modelInfo.model,
      year: modelInfo.year,
      type: 'Light Passenger Vehicle',
      totalMileageKm: baseMileage,
      currentStatus: 'operational',
      overallHealthIndex: overallHealth,
      minComponentRulDays: minRul,
      limitingComponent: limitingComp,
      components,
      telemetryHistory,
      currentTelemetry,
      lastInspectionDay,
      nextInspectionDueDay,
      activeAnomalies: [],
    });
  }

  return assets;
}
