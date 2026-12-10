export type SeverityLevel = "Critical" | "High" | "Medium" | "Low";

export type IncidentStatus =
  | "Reported"
  | "Assessing"
  | "Active"
  | "Responding"
  | "Contained"
  | "Resolved";

export type IncidentCategory =
  | "Flood"
  | "Landslide"
  | "Severe Rainfall"
  | "Supply Disruption"
  | "Infrastructure"
  | "Medical Emergency";

export type SupplyCategory =
  | "Drinking Water"
  | "Food Packets"
  | "Medical Kits"
  | "Blankets"
  | "First-Aid Supplies"
  | "Rescue Equipment"
  | "Sanitation Kits";

export type WeatherRiskLevel = "Low" | "Moderate" | "High" | "Severe";

export type VehicleType =
  | "Relief Truck"
  | "Medical Van"
  | "Water Tanker"
  | "Rescue Vehicle"
  | "Supply Transport";

export type VehicleStatus = "Available" | "Assigned" | "In Transit" | "Maintenance";

export type OrderStatus =
  | "Pending"
  | "Analysing"
  | "Awaiting Approval"
  | "Approved"
  | "Dispatched"
  | "In Transit"
  | "Delivered"
  | "Rejected"
  | "Cancelled";

export interface RequiredResource {
  category: SupplyCategory;
  quantity: number;
}

export interface Incident {
  id: string;
  title: string;
  category: IncidentCategory;
  description: string;
  location: string;
  region: string;
  severity: SeverityLevel;
  peopleAffected: number;
  requiredResources: RequiredResource[];
  reportedAt: string;
  priorityScore: number;
  status: IncidentStatus;
  weatherRisk: WeatherRiskLevel;
  mapX: number;
  mapY: number;
}

export interface WeatherObservation {
  id: string;
  location: string;
  region: string;
  temperatureC: number;
  rainfallMmHr: number;
  humidityPct: number;
  windSpeedKmh: number;
  condition: string;
  riskLevel: WeatherRiskLevel;
  forecast24h: string;
  operationalImpact: string;
  lastUpdated: string;
}

export type StockStatus = "Optimal" | "Adequate" | "Low" | "Critical";

export interface SupplyItem {
  id: string;
  name: string;
  category: SupplyCategory;
  totalStock: number;
  availableStock: number;
  reservedStock: number;
  minThreshold: number;
  unit: string;
  warehouse: string;
  stockStatus: StockStatus;
}

export interface Supplier {
  id: string;
  name: string;
  location: string;
  contactPerson: string;
  phone: string;
  email: string;
  categories: SupplyCategory[];
  maxCapacityPerDay: number;
  availableCapacity: number;
  availabilityStatus: "Available" | "Limited" | "Unavailable";
  reliabilityScore: number;
  responseTimeHrs: number;
  mapX: number;
  mapY: number;
}

export interface Vehicle {
  id: string;
  callSign: string;
  type: VehicleType;
  capacityUnits: number;
  driverName: string;
  driverPhone: string;
  currentLocation: string;
  assignedOrderId: string | null;
  status: VehicleStatus;
  mapX: number;
  mapY: number;
}

export interface RouteAlternative {
  id: string;
  name: string;
  origin: string;
  destination: string;
  distanceKm: number;
  estimatedMinutes: number;
  riskLevel: "Low" | "Moderate" | "High";
  restrictions: string[];
  status: "Passable" | "Restricted" | "Flooded";
  recommended: boolean;
  waypoints: { x: number; y: number }[];
}

export interface OrderItem {
  supplyItemId: string;
  itemName: string;
  category: SupplyCategory;
  quantity: number;
}

export interface OrderTimelineEntry {
  status: OrderStatus | "Note";
  timestamp: string;
  actor: string;
  note: string;
}

export interface ReliefOrder {
  id: string;
  incidentId: string;
  incidentTitle: string;
  items: OrderItem[];
  supplierId: string | null;
  supplierName: string | null;
  vehicleId: string | null;
  vehicleCallSign: string | null;
  destination: string;
  priority: SeverityLevel;
  status: OrderStatus;
  approvedBy: string | null;
  approvedAt: string | null;
  createdAt: string;
  updatedAt: string;
  notes: string;
  routeSummary: string;
  timeline: OrderTimelineEntry[];
}

export type AgentId =
  | "disaster-intel"
  | "weather-intel"
  | "supply-mgmt"
  | "vehicle-intel"
  | "route-intel"
  | "resource-opt"
  | "logistics-coord"
  | "resq-copilot";

export interface AgentStepOutput {
  agentId: AgentId;
  agentName: string;
  role: string;
  status: "Idle" | "Running" | "Completed" | "Warning";
  input: string;
  output: string;
  recommendation: string;
  durationMs: number;
}

export interface SwarmRunRecord {
  id: string;
  incidentId: string;
  incidentTitle: string;
  timestamp: string;
  priorityScore: number;
  priorityCategory: SeverityLevel;
  recommendedSupplies: {
    supplyItemId: string;
    itemName: string;
    category: SupplyCategory;
    quantity: number;
    shortage: number;
  }[];
  recommendedSupplierId: string | null;
  recommendedSupplierName: string | null;
  recommendedVehicleId: string | null;
  recommendedVehicleCallSign: string | null;
  recommendedRouteName: string;
  estimatedEtaMinutes: number;
  explanation: string;
  consolidatedPlan: string;
  proposedOrderId: string | null;
  agentOutputs: AgentStepOutput[];
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  type: "critical" | "warning" | "info" | "success";
  read: boolean;
  timestamp: string;
  linkPath: string;
  relatedId?: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor: string;
  category: "Incident" | "Inventory" | "Order" | "Fleet" | "Supplier" | "Swarm" | "System";
  action: string;
  details: string;
}

export interface CopilotMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: string;
  citations?: { label: string; href: string }[];
}

export interface AppSettings {
  operatorName: string;
  operatorRole: string;
  organization: string;
  lowStockAlertsEnabled: boolean;
  compactTables: boolean;
  simulatedRegion: string;
}

export interface ResqStoreState {
  incidents: Incident[];
  weather: WeatherObservation[];
  inventory: SupplyItem[];
  suppliers: Supplier[];
  fleet: Vehicle[];
  orders: ReliefOrder[];
  swarmHistory: SwarmRunRecord[];
  notifications: AppNotification[];
  auditLogs: AuditLogEntry[];
  settings: AppSettings;
}
