import { z } from "zod";

export const incidentSchema = z.object({
  title: z.string().min(4, "Title must be at least 4 characters").max(120),
  category: z.enum([
    "Flood",
    "Landslide",
    "Severe Rainfall",
    "Supply Disruption",
    "Infrastructure",
    "Medical Emergency",
  ]),
  description: z.string().min(10, "Provide at least 10 characters of situational detail"),
  location: z.string().min(2, "Location is required"),
  region: z.string().min(2, "Region is required"),
  severity: z.enum(["Critical", "High", "Medium", "Low"]),
  peopleAffected: z.coerce.number().int().min(1, "Affected people must be at least 1"),
  status: z.enum([
    "Reported",
    "Assessing",
    "Active",
    "Responding",
    "Contained",
    "Resolved",
  ]),
  weatherRisk: z.enum(["Low", "Moderate", "High", "Severe"]),
  primaryResourceCategory: z.enum([
    "Drinking Water",
    "Food Packets",
    "Medical Kits",
    "Blankets",
    "First-Aid Supplies",
    "Rescue Equipment",
    "Sanitation Kits",
  ]),
  primaryResourceQty: z.coerce.number().int().min(1, "Quantity must be positive"),
});

export const supplyItemSchema = z.object({
  name: z.string().min(3, "Item name must be at least 3 characters"),
  category: z.enum([
    "Drinking Water",
    "Food Packets",
    "Medical Kits",
    "Blankets",
    "First-Aid Supplies",
    "Rescue Equipment",
    "Sanitation Kits",
  ]),
  totalStock: z.coerce.number().int().min(0, "Total stock cannot be negative"),
  reservedStock: z.coerce.number().int().min(0, "Reserved stock cannot be negative"),
  minThreshold: z.coerce.number().int().min(1, "Threshold must be at least 1"),
  unit: z.string().min(1, "Unit is required"),
  warehouse: z.string().min(2, "Warehouse name is required"),
}).refine((val) => val.reservedStock <= val.totalStock, {
  message: "Reserved stock cannot exceed total stock",
  path: ["reservedStock"],
});

export const supplierSchema = z.object({
  name: z.string().min(3, "Supplier name must be at least 3 characters"),
  location: z.string().min(2, "Location is required"),
  contactPerson: z.string().min(2, "Contact person is required"),
  phone: z.string().min(6, "Valid phone number required"),
  email: z.string().email("Valid email required"),
  categories: z.array(
    z.enum([
      "Drinking Water",
      "Food Packets",
      "Medical Kits",
      "Blankets",
      "First-Aid Supplies",
      "Rescue Equipment",
      "Sanitation Kits",
    ])
  ).min(1, "Select at least one supply category"),
  maxCapacityPerDay: z.coerce.number().int().min(10, "Capacity must be at least 10"),
  availableCapacity: z.coerce.number().int().min(0, "Available capacity cannot be negative"),
  availabilityStatus: z.enum(["Available", "Limited", "Unavailable"]),
  reliabilityScore: z.coerce.number().int().min(1).max(100),
  responseTimeHrs: z.coerce.number().min(0.5).max(72),
});

export const vehicleSchema = z.object({
  callSign: z.string().min(3, "Call sign is required"),
  type: z.enum([
    "Relief Truck",
    "Medical Van",
    "Water Tanker",
    "Rescue Vehicle",
    "Supply Transport",
  ]),
  capacityUnits: z.coerce.number().int().min(50, "Capacity must be at least 50 units"),
  driverName: z.string().min(2, "Driver name is required"),
  driverPhone: z.string().min(6, "Driver phone is required"),
  currentLocation: z.string().min(2, "Current location is required"),
  status: z.enum(["Available", "Assigned", "In Transit", "Maintenance"]),
});

export const reliefOrderSchema = z.object({
  incidentId: z.string().min(1, "Select an incident"),
  supplyItemId: z.string().min(1, "Select a supply item"),
  quantity: z.coerce.number().int().min(1, "Quantity must be at least 1"),
  supplierId: z.string().optional(),
  destination: z.string().min(2, "Destination is required"),
  priority: z.enum(["Critical", "High", "Medium", "Low"]),
  notes: z.string().optional(),
});
