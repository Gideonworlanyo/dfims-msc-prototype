/**
 * DFIMS - Digital Fleet Inspection & Maintenance Monitoring System
 * Core Data Models & Type Definitions for Masters Thesis Prototype
 */

export type ComponentType = 'brakes' | 'bearings' | 'engine' | 'tyres';

export type UserRole = 'fleet_manager' | 'maintenance_engineer' | 'depot_supervisor' | 'researcher';

export type AssetStatus = 'operational' | 'in_maintenance' | 'inspection' | 'standby' | 'grounded';

export interface ComponentHealth {
  component: ComponentType;
  name: string;
  healthIndex: number; // 0 to 100%
  rulDays: number; // Remaining Useful Life in days
  confidence: number; // 0 to 1.0 (prediction confidence)
  degradationModel: 'linear_wear' | 'exponential' | 'random_walk' | 'linear_pressure_loss';
  status: 'optimal' | 'warning' | 'critical' | 'failed';
  lastReplacedDaysAgo: number;
}

export interface SensorTelemetry {
  timestamp: string; // ISO string or day-relative
  // Brakes
  brakeTempC: number; // Normal: 45 - 120°C, Danger > 220°C
  brakePadWearPct: number; // 0% (new) to 100% (worn)
  brakeLinePressureBar: number; // 60 - 110 bar
  // Bearings
  bearingVibrationRms: number; // Normal: 0.8 - 2.5 mm/s, High: > 4.5 mm/s, Critical: > 7.0 mm/s
  bearingTempC: number; // Normal: 50 - 75°C
  // Engine
  engineTempC: number; // Normal: 88 - 98°C
  engineOilPressurePsi: number; // Normal: 35 - 55 psi, Warning < 25 psi
  engineRpm: number; // Normal: 800 - 3200 rpm
  // Tyres
  tyrePressurePsi: number; // Normal: 32 - 34 psi, Warning < 28 psi
  tyreTreadDepthMm: number; // New: 8.0 mm, Legal min: 1.6 mm
  tyreTempC: number; // Normal: 30 - 55°C
  // Global Asset telemetry
  dailyOdometerKm: number;
  totalOdometerKm: number;
  hourmeterHours: number;
  latitude: number;
  longitude: number;
}

export interface Asset {
  id: string; // e.g. "VH-001"
  plateNumber: string;
  make: string;
  model: string;
  year: number;
  type: string; // Light passenger vehicle
  totalMileageKm: number;
  currentStatus: AssetStatus;
  overallHealthIndex: number; // 0 - 100
  minComponentRulDays: number;
  limitingComponent: ComponentType;
  components: Record<ComponentType, ComponentHealth>;
  telemetryHistory: SensorTelemetry[];
  currentTelemetry: SensorTelemetry;
  lastInspectionDay: number; // Day index when last inspected
  nextInspectionDueDay: number;
  assignedDepotBay?: number;
  assignedMechanicId?: string;
  activeAnomalies: AnomalyAlert[];
}

export interface AnomalyAlert {
  id: string;
  assetId: string;
  component: ComponentType;
  sensorName: string;
  detectedAtDay: number;
  timestamp: string;
  anomalyScore: number; // Isolation Forest anomaly score (-1 to 1 or 0 to 1)
  severity: 'low' | 'medium' | 'high' | 'critical';
  description: string;
  isResolved: boolean;
  recommendedAction: string;
}

export interface MaintenanceTask {
  id: string;
  assetId: string;
  taskType: 'preventive_inspection' | 'component_replacement' | 'emergency_repair';
  targetComponent?: ComponentType;
  scheduledDay: number; // 1 to 14
  durationDays: number; // Usually 1 day
  mechanicsRequired: number; // 1 for inspection, 2 for major component repair
  depotBay: number; // 1, 2, or 3
  status: 'scheduled' | 'in_progress' | 'completed' | 'deferred';
  reason: string;
  estimatedCost: number;
  policySource: 'proposed_milp' | 'baseline_fixed' | 'baseline_predictive';
}

export interface DailyScheduleState {
  day: number;
  operationalAssetIds: string[];
  maintenanceTasks: MaintenanceTask[];
  availableCount: number; // Must be >= 15
  mechanicsUsed: number; // Must be <= 5
  depotBaysUsed: number; // Must be <= 3
  isDemandMet: boolean;
  isCapacityMet: boolean;
  isLaborMet: boolean;
}

export interface EvaluationMetrics {
  policyName: string;
  description: string;
  totalLostRulDays: number; // RUL remaining when asset was serviced early
  avgFleetAvailability: number; // Average assets available per day (target >= 15)
  minFleetAvailability: number;
  totalInterventions: number;
  preventiveCount: number;
  correctiveCount: number;
  unplannedFailures: number; // If RUL reached 0 during operation!
  depotCapacityViolations: number;
  mechanicLaborViolations: number;
  schedulingEfficiencyPct: number;
  estimatedTotalCost: number; // Inspection ($150) + Repair ($450) + Failure penalty ($2000)
}

export interface SimulationConfig {
  currentDay: number; // 1 to 14
  isPlaying: boolean;
  speedMs: number; // 1000ms per tick
  planningHorizonDays: 14;
  depotMaxBays: 3;
  maxMechanics: 5;
  minFleetDemand: 15;
  totalAssets: 20;
}
