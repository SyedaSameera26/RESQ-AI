import { calculateIncidentPriorityScore, computeStockStatus } from "@/lib/engines";
import {
  Incident,
  IncidentCategory,
  IncidentStatus,
  OrderItem,
  OrderStatus,
  OrderTimelineEntry,
  ReliefOrder,
  RequiredResource,
  SeverityLevel,
  Supplier,
  SupplyCategory,
  SupplyItem,
  Vehicle,
  VehicleStatus,
  VehicleType,
  WeatherRiskLevel,
} from "@/types/resq";

type DbRow = Record<string, unknown>;

const INCIDENT_CATEGORIES: IncidentCategory[] = [
  "Flood",
  "Landslide",
  "Severe Rainfall",
  "Supply Disruption",
  "Infrastructure",
  "Medical Emergency",
];

const SEVERITIES: SeverityLevel[] = ["Critical", "High", "Medium", "Low"];
const INCIDENT_STATUSES: IncidentStatus[] = [
  "Reported",
  "Assessing",
  "Active",
  "Responding",
  "Contained",
  "Resolved",
];
const WX_RISKS: WeatherRiskLevel[] = ["Low", "Moderate", "High", "Severe"];
const SUPPLY_CATEGORIES: SupplyCategory[] = [
  "Drinking Water",
  "Food Packets",
  "Medical Kits",
  "Blankets",
  "First-Aid Supplies",
  "Rescue Equipment",
  "Sanitation Kits",
];
const VEHICLE_TYPES: VehicleType[] = [
  "Relief Truck",
  "Medical Van",
  "Water Tanker",
  "Rescue Vehicle",
  "Supply Transport",
];
const VEHICLE_STATUSES: VehicleStatus[] = ["Available", "Assigned", "In Transit", "Maintenance"];
const ORDER_STATUSES: OrderStatus[] = [
  "Pending",
  "Analysing",
  "Awaiting Approval",
  "Approved",
  "Dispatched",
  "In Transit",
  "Delivered",
  "Rejected",
  "Cancelled",
];

function matchEnum<T extends string>(val: unknown, list: readonly T[], fallback: T): T {
  if (typeof val !== "string") return fallback;
  const found = list.find((item) => item.toLowerCase() === val.trim().toLowerCase());
  return found ?? fallback;
}

function parseJsonArray<T>(val: unknown): T[] | null {
  if (Array.isArray(val)) return val as T[];
  if (typeof val === "string") {
    try {
      const parsed = JSON.parse(val);
      return Array.isArray(parsed) ? (parsed as T[]) : null;
    } catch {
      return null;
    }
  }
  return null;
}

export function fromDbEmergency(row: DbRow, idx = 0): Incident {
  const severity = matchEnum(row.severity, SEVERITIES, "High");
  const weatherRisk = matchEnum(row.weather_risk ?? row.weatherRisk, WX_RISKS, "High");
  const peopleAffected = Number(row.people_affected ?? row.peopleAffected ?? row.affected_people ?? 0);
  const parsedResources = parseJsonArray<RequiredResource>(
    row.required_resources ?? row.requiredResources
  );
  const fallbackCategory = matchEnum(
    row.resource_category ?? row.primary_resource,
    SUPPLY_CATEGORIES,
    "Drinking Water"
  );

  return {
    id: String(row.id ?? `INC-DB-${idx + 1}`),
    title: String(row.title ?? row.name ?? "Untitled Emergency"),
    category: matchEnum(row.category ?? row.type, INCIDENT_CATEGORIES, "Flood"),
    description: String(row.description ?? row.details ?? ""),
    location: String(row.location ?? row.city ?? "Unknown Location"),
    region: String(row.region ?? row.district ?? "Regional Sector"),
    severity,
    peopleAffected: Number.isFinite(peopleAffected) ? peopleAffected : 0,
    requiredResources:
      parsedResources && parsedResources.length > 0
        ? parsedResources
        : [
            {
              category: fallbackCategory,
              quantity: Number(row.required_quantity ?? 100) || 100,
            },
          ],
    reportedAt: String(
      row.reported_at ?? row.reportedAt ?? row.created_at ?? new Date().toISOString()
    ),
    priorityScore:
      Number(row.priority_score ?? row.priorityScore) ||
      calculateIncidentPriorityScore(severity, peopleAffected || 100, weatherRisk),
    status: matchEnum(row.status, INCIDENT_STATUSES, "Active"),
    weatherRisk,
    mapX: Number(row.map_x ?? row.mapX ?? 45 + (idx * 7) % 40),
    mapY: Number(row.map_y ?? row.mapY ?? 25 + (idx * 9) % 45),
  };
}

export function toDbEmergency(inc: Incident): DbRow {
  return {
    id: inc.id,
    title: inc.title,
    category: inc.category,
    description: inc.description,
    location: inc.location,
    region: inc.region,
    severity: inc.severity,
    people_affected: inc.peopleAffected,
    required_resources: inc.requiredResources,
    reported_at: inc.reportedAt,
    priority_score: inc.priorityScore,
    status: inc.status,
    weather_risk: inc.weatherRisk,
    map_x: inc.mapX,
    map_y: inc.mapY,
  };
}

export function fromDbInventory(row: DbRow, idx = 0): SupplyItem {
  const totalStock = Number(row.total_stock ?? row.totalStock ?? row.quantity ?? 0);
  const reservedStock = Number(row.reserved_stock ?? row.reservedStock ?? 0);
  const rawAvail = row.available_stock ?? row.availableStock;
  const availableStock =
    rawAvail !== undefined && rawAvail !== null
      ? Number(rawAvail)
      : Math.max(0, totalStock - reservedStock);
  const minThreshold = Number(row.min_threshold ?? row.minThreshold ?? row.threshold ?? 100);

  return {
    id: String(row.id ?? `SUP-DB-${idx + 1}`),
    name: String(row.name ?? row.item_name ?? "Relief Supply"),
    category: matchEnum(row.category, SUPPLY_CATEGORIES, "Drinking Water"),
    totalStock,
    availableStock,
    reservedStock,
    minThreshold,
    unit: String(row.unit ?? "units"),
    warehouse: String(row.warehouse ?? row.depot ?? row.location ?? "Central Hub"),
    stockStatus: computeStockStatus(availableStock, minThreshold),
  };
}

export function toDbInventory(item: SupplyItem): DbRow {
  return {
    id: item.id,
    name: item.name,
    category: item.category,
    total_stock: item.totalStock,
    available_stock: item.availableStock,
    reserved_stock: item.reservedStock,
    min_threshold: item.minThreshold,
    unit: item.unit,
    warehouse: item.warehouse,
    stock_status: item.stockStatus,
  };
}

export function fromDbSupplier(row: DbRow, idx = 0): Supplier {
  const rawCats = row.categories ?? row.supply_categories;
  let categories: SupplyCategory[] = ["Drinking Water"];
  const arr = parseJsonArray<string>(rawCats);
  if (arr && arr.length > 0) {
    categories = arr.map((c) => matchEnum(c, SUPPLY_CATEGORIES, "Drinking Water"));
  } else if (typeof rawCats === "string" && rawCats.trim()) {
    categories = rawCats
      .split(",")
      .map((c) => matchEnum(c, SUPPLY_CATEGORIES, "Drinking Water"));
  }

  const availStatusRaw = String(
    row.availability_status ?? row.availabilityStatus ?? row.availability ?? "Available"
  );
  const availabilityStatus: Supplier["availabilityStatus"] =
    availStatusRaw.toLowerCase() === "limited"
      ? "Limited"
      : availStatusRaw.toLowerCase() === "unavailable"
        ? "Unavailable"
        : "Available";

  return {
    id: String(row.id ?? `SPL-DB-${idx + 1}`),
    name: String(row.name ?? "Partner Supplier"),
    location: String(row.location ?? "Regional Zone"),
    contactPerson: String(row.contact_person ?? row.contactPerson ?? row.contact ?? "Coordinator"),
    phone: String(row.phone ?? "+91 866-000-0000"),
    email: String(row.email ?? "ops@supplier.org"),
    categories,
    maxCapacityPerDay: Number(row.max_capacity_per_day ?? row.maxCapacityPerDay ?? row.capacity ?? 1000),
    availableCapacity: Number(row.available_capacity ?? row.availableCapacity ?? 500),
    availabilityStatus,
    reliabilityScore: Number(row.reliability_score ?? row.reliabilityScore ?? row.reliability ?? 90),
    responseTimeHrs: Number(row.response_time_hrs ?? row.responseTimeHrs ?? 2.5),
    mapX: Number(row.map_x ?? row.mapX ?? 42 + (idx * 8) % 42),
    mapY: Number(row.map_y ?? row.mapY ?? 30 + (idx * 7) % 42),
  };
}

export function toDbSupplier(sup: Supplier): DbRow {
  return {
    id: sup.id,
    name: sup.name,
    location: sup.location,
    contact_person: sup.contactPerson,
    phone: sup.phone,
    email: sup.email,
    categories: sup.categories,
    max_capacity_per_day: sup.maxCapacityPerDay,
    available_capacity: sup.availableCapacity,
    availability_status: sup.availabilityStatus,
    reliability_score: sup.reliabilityScore,
    response_time_hrs: sup.responseTimeHrs,
    map_x: sup.mapX,
    map_y: sup.mapY,
  };
}

export function fromDbFleet(row: DbRow, idx = 0): Vehicle {
  return {
    id: String(row.id ?? `VEH-DB-${idx + 1}`),
    callSign: String(row.call_sign ?? row.callSign ?? row.vehicle_number ?? row.name ?? `RESQ-${idx + 1}`),
    type: matchEnum(row.type ?? row.vehicle_type, VEHICLE_TYPES, "Relief Truck"),
    capacityUnits: Number(row.capacity_units ?? row.capacityUnits ?? row.capacity ?? 500),
    driverName: String(row.driver_name ?? row.driverName ?? row.driver ?? "Assigned Driver"),
    driverPhone: String(row.driver_phone ?? row.driverPhone ?? "+91 98480-00000"),
    currentLocation: String(row.current_location ?? row.currentLocation ?? row.location ?? "Central Depot"),
    assignedOrderId: (row.assigned_order_id ?? row.assignedOrderId ?? null) as string | null,
    status: matchEnum(row.status, VEHICLE_STATUSES, "Available"),
    mapX: Number(row.map_x ?? row.mapX ?? 48 + (idx * 5) % 36),
    mapY: Number(row.map_y ?? row.mapY ?? 32 + (idx * 6) % 38),
  };
}

export function toDbFleet(veh: Vehicle): DbRow {
  return {
    id: veh.id,
    call_sign: veh.callSign,
    type: veh.type,
    capacity_units: veh.capacityUnits,
    driver_name: veh.driverName,
    driver_phone: veh.driverPhone,
    current_location: veh.currentLocation,
    assigned_order_id: veh.assignedOrderId,
    status: veh.status,
    map_x: veh.mapX,
    map_y: veh.mapY,
  };
}

export function fromDbReliefOrder(row: DbRow, idx = 0): ReliefOrder {
  const parsedItems = parseJsonArray<OrderItem>(row.items);
  const parsedTimeline = parseJsonArray<OrderTimelineEntry>(row.timeline);
  const status = matchEnum(row.status, ORDER_STATUSES, "Pending");
  const createdAt = String(row.created_at ?? row.createdAt ?? new Date().toISOString());
  const updatedAt = String(row.updated_at ?? row.updatedAt ?? createdAt);

  const fallbackItem: OrderItem = {
    supplyItemId: String(row.supply_item_id ?? row.supplyItemId ?? ""),
    itemName: String(row.item_name ?? row.itemName ?? "Relief Supplies"),
    category: matchEnum(row.category, SUPPLY_CATEGORIES, "Drinking Water"),
    quantity: Number(row.quantity ?? 100),
  };

  return {
    id: String(row.id ?? `ORD-DB-${idx + 1}`),
    incidentId: String(row.incident_id ?? row.incidentId ?? row.emergency_id ?? ""),
    incidentTitle: String(row.incident_title ?? row.incidentTitle ?? "Emergency Relief Dispatch"),
    items: parsedItems && parsedItems.length > 0 ? parsedItems : [fallbackItem],
    supplierId: (row.supplier_id ?? row.supplierId ?? null) as string | null,
    supplierName: (row.supplier_name ?? row.supplierName ?? null) as string | null,
    vehicleId: (row.vehicle_id ?? row.vehicleId ?? null) as string | null,
    vehicleCallSign: (row.vehicle_call_sign ?? row.vehicleCallSign ?? null) as string | null,
    destination: String(row.destination ?? "Disaster Zone"),
    priority: matchEnum(row.priority, SEVERITIES, "High"),
    status,
    approvedBy: (row.approved_by ?? row.approvedBy ?? null) as string | null,
    approvedAt: (row.approved_at ?? row.approvedAt ?? null) as string | null,
    createdAt,
    updatedAt,
    notes: String(row.notes ?? ""),
    routeSummary: String(row.route_summary ?? row.routeSummary ?? `Regional Corridor → ${row.destination ?? "Target"}`),
    timeline:
      parsedTimeline && parsedTimeline.length > 0
        ? parsedTimeline
        : [
            {
              status,
              timestamp: updatedAt,
              actor: "Supabase Record",
              note: `Loaded order in ${status} state`,
            },
          ],
  };
}

export function toDbReliefOrder(order: ReliefOrder): DbRow {
  return {
    id: order.id,
    incident_id: order.incidentId,
    incident_title: order.incidentTitle,
    items: order.items,
    supplier_id: order.supplierId,
    supplier_name: order.supplierName,
    vehicle_id: order.vehicleId,
    vehicle_call_sign: order.vehicleCallSign,
    destination: order.destination,
    priority: order.priority,
    status: order.status,
    approved_by: order.approvedBy,
    approved_at: order.approvedAt,
    created_at: order.createdAt,
    updated_at: order.updatedAt,
    notes: order.notes,
    route_summary: order.routeSummary,
    timeline: order.timeline,
  };
}
