"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { createSeedState } from "@/data/seed";
import {
  calculateIncidentPriorityScore,
  computeStockStatus,
  executeSwarmOrchestration,
} from "@/lib/engines";
import { resqDataService } from "@/services/dataService";
import {
  AppNotification,
  AppSettings,
  AuditLogEntry,
  Incident,
  OrderStatus,
  ReliefOrder,
  ResqStoreState,
  SeverityLevel,
  Supplier,
  SupplyItem,
  SwarmRunRecord,
  Vehicle,
  VehicleStatus,
} from "@/types/resq";

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  variant: "success" | "error" | "info" | "warning";
}

export interface ActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

interface ResqContextValue {
  state: ResqStoreState;
  hydrated: boolean;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  pushToast: (toast: Omit<ToastMessage, "id">) => void;

  // Incidents
  createIncident: (
    input: Omit<Incident, "id" | "reportedAt" | "priorityScore" | "mapX" | "mapY">
  ) => ActionResult<Incident>;
  updateIncident: (id: string, patch: Partial<Incident>) => ActionResult;
  deleteIncident: (id: string) => ActionResult;

  // Weather
  refreshSimulatedWeather: () => void;

  // Inventory
  createSupplyItem: (
    input: Omit<SupplyItem, "id" | "availableStock" | "stockStatus">
  ) => ActionResult<SupplyItem>;
  updateSupplyItem: (id: string, patch: Partial<SupplyItem>) => ActionResult;
  deleteSupplyItem: (id: string) => ActionResult;
  adjustStock: (id: string, deltaTotal: number) => ActionResult;
  reserveStock: (id: string, qty: number, referenceNote?: string) => ActionResult;
  releaseReservation: (id: string, qty: number, referenceNote?: string) => ActionResult;

  // Suppliers
  createSupplier: (input: Omit<Supplier, "id" | "mapX" | "mapY">) => ActionResult<Supplier>;
  updateSupplier: (id: string, patch: Partial<Supplier>) => ActionResult;
  deleteSupplier: (id: string) => ActionResult;

  // Fleet
  registerVehicle: (
    input: Omit<Vehicle, "id" | "assignedOrderId" | "mapX" | "mapY">
  ) => ActionResult<Vehicle>;
  updateVehicle: (id: string, patch: Partial<Vehicle>) => ActionResult;
  updateVehicleStatus: (id: string, status: VehicleStatus) => ActionResult;

  // Relief Orders
  createReliefOrder: (input: {
    incidentId: string;
    supplyItemId: string;
    quantity: number;
    supplierId?: string | null;
    vehicleId?: string | null;
    destination: string;
    priority: SeverityLevel;
    notes?: string;
    routeSummary?: string;
    initialStatus?: OrderStatus;
  }) => ActionResult<ReliefOrder>;
  updatePendingOrder: (
    orderId: string,
    patch: { quantity?: number; supplierId?: string | null; destination?: string; priority?: SeverityLevel; notes?: string }
  ) => ActionResult;
  approveOrder: (orderId: string) => ActionResult;
  rejectOrder: (orderId: string, reason?: string) => ActionResult;
  assignVehicleToOrder: (orderId: string, vehicleId: string) => ActionResult;
  dispatchOrder: (orderId: string, vehicleId?: string) => ActionResult;
  updateOrderDeliveryStatus: (orderId: string, nextStatus: "In Transit" | "Delivered") => ActionResult;
  cancelOrder: (orderId: string, reason?: string) => ActionResult;

  // AI Swarm
  runAiSwarm: (incidentId: string) => ActionResult<SwarmRunRecord>;
  submitSwarmPlanAsOrder: (swarmId: string) => ActionResult<ReliefOrder>;

  // Notifications & Settings
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  resetDemoData: () => void;
}

const ResqContext = createContext<ResqContextValue | null>(null);

function makeId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 6).toUpperCase()}${Date.now()
    .toString()
    .slice(-3)}`;
}

function appendAudit(
  logs: AuditLogEntry[],
  actor: string,
  category: AuditLogEntry["category"],
  action: string,
  details: string
): AuditLogEntry[] {
  const entry: AuditLogEntry = {
    id: makeId("AUD"),
    timestamp: new Date().toISOString(),
    actor,
    category,
    action,
    details,
  };
  return [entry, ...logs].slice(0, 150);
}

function appendNotification(
  list: AppNotification[],
  title: string,
  message: string,
  type: AppNotification["type"],
  linkPath: string,
  relatedId?: string
): AppNotification[] {
  const n: AppNotification = {
    id: makeId("NTF"),
    title,
    message,
    type,
    read: false,
    timestamp: new Date().toISOString(),
    linkPath,
    relatedId,
  };
  return [n, ...list].slice(0, 50);
}

export function ResqProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<ResqStoreState>(() => createSeedState());
  const [hydrated, setHydrated] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    const loaded = resqDataService.loadState();
    setState(loaded);
    setHydrated(true);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((toast: Omit<ToastMessage, "id">) => {
    const id = makeId("TST");
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const commit = useCallback((updater: (prev: ResqStoreState) => ResqStoreState) => {
    setState((prev) => {
      const next = updater(prev);
      resqDataService.saveState(next);
      return next;
    });
  }, []);

  // INCIDENTS
  const createIncident = useCallback(
    (input: Omit<Incident, "id" | "reportedAt" | "priorityScore" | "mapX" | "mapY">) => {
      const priorityScore = calculateIncidentPriorityScore(
        input.severity,
        input.peopleAffected,
        input.weatherRisk
      );
      const newIncident: Incident = {
        ...input,
        id: `INC-${Math.floor(200 + Math.random() * 799)}`,
        reportedAt: new Date().toISOString(),
        priorityScore,
        mapX: 40 + Math.floor(Math.random() * 45),
        mapY: 20 + Math.floor(Math.random() * 55),
      };
      commit((prev) => ({
        ...prev,
        incidents: [newIncident, ...prev.incidents],
        notifications:
          input.severity === "Critical" || input.severity === "High"
            ? appendNotification(
                prev.notifications,
                `${input.severity} Emergency Registered — ${input.location}`,
                `${newIncident.id}: ${input.title} (${input.peopleAffected.toLocaleString()} affected).`,
                input.severity === "Critical" ? "critical" : "warning",
                "/emergencies",
                newIncident.id
              )
            : prev.notifications,
        auditLogs: appendAudit(
          prev.auditLogs,
          prev.settings.operatorName,
          "Incident",
          `Created Incident ${newIncident.id}`,
          `${newIncident.title} (${newIncident.severity}) in ${newIncident.location}`
        ),
      }));
      pushToast({
        title: `Incident ${newIncident.id} created`,
        description: `${newIncident.title} (Priority ${priorityScore})`,
        variant: "success",
      });
      return { ok: true, data: newIncident };
    },
    [commit, pushToast]
  );

  const updateIncident = useCallback(
    (id: string, patch: Partial<Incident>): ActionResult => {
      commit((prev) => ({
        ...prev,
        incidents: prev.incidents.map((inc) => {
          if (inc.id !== id) return inc;
          const merged = { ...inc, ...patch };
          merged.priorityScore = calculateIncidentPriorityScore(
            merged.severity,
            merged.peopleAffected,
            merged.weatherRisk
          );
          return merged;
        }),
        auditLogs: appendAudit(
          prev.auditLogs,
          prev.settings.operatorName,
          "Incident",
          `Updated Incident ${id}`,
          `Updated fields: ${Object.keys(patch).join(", ")}`
        ),
      }));
      pushToast({ title: `Incident ${id} updated`, variant: "success" });
      return { ok: true };
    },
    [commit, pushToast]
  );

  const deleteIncident = useCallback(
    (id: string): ActionResult => {
      commit((prev) => ({
        ...prev,
        incidents: prev.incidents.filter((inc) => inc.id !== id),
        auditLogs: appendAudit(
          prev.auditLogs,
          prev.settings.operatorName,
          "Incident",
          `Deleted Incident ${id}`,
          `Removed incident record ${id} from demo workspace`
        ),
      }));
      pushToast({ title: `Incident ${id} deleted`, variant: "info" });
      return { ok: true };
    },
    [commit, pushToast]
  );

  // WEATHER
  const refreshSimulatedWeather = useCallback(() => {
    const now = new Date().toISOString();
    commit((prev) => ({
      ...prev,
      weather: prev.weather.map((w) => {
        const rainJitter = Number((w.rainfallMmHr + (Math.random() * 3 - 1.2)).toFixed(1));
        const clampedRain = Math.max(0.5, rainJitter);
        const windJitter = Math.max(10, Math.round(w.windSpeedKmh + (Math.random() * 6 - 3)));
        const riskLevel =
          clampedRain >= 28 ? "Severe" : clampedRain >= 16 ? "High" : clampedRain >= 8 ? "Moderate" : "Low";
        return {
          ...w,
          rainfallMmHr: clampedRain,
          windSpeedKmh: windJitter,
          riskLevel,
          lastUpdated: now,
        };
      }),
      auditLogs: appendAudit(
        prev.auditLogs,
        prev.settings.operatorName,
        "System",
        "Refreshed Simulated Weather Observations",
        "Updated simulated meteorological telemetry across 8 monitoring stations"
      ),
    }));
    pushToast({
      title: "Simulated weather refreshed",
      description: "Timestamps and rainfall readings updated (Demo Data).",
      variant: "info",
    });
  }, [commit, pushToast]);

  // INVENTORY
  const createSupplyItem = useCallback(
    (input: Omit<SupplyItem, "id" | "availableStock" | "stockStatus">): ActionResult<SupplyItem> => {
      if (input.totalStock < 0 || input.reservedStock < 0) {
        return { ok: false, error: "Stock values cannot be negative." };
      }
      if (input.reservedStock > input.totalStock) {
        return { ok: false, error: "Reserved stock cannot exceed total stock." };
      }
      const available = input.totalStock - input.reservedStock;
      const newItem: SupplyItem = {
        ...input,
        id: `SUP-${Math.floor(11 + Math.random() * 88)}`,
        availableStock: available,
        stockStatus: computeStockStatus(available, input.minThreshold),
      };
      commit((prev) => ({
        ...prev,
        inventory: [newItem, ...prev.inventory],
        auditLogs: appendAudit(
          prev.auditLogs,
          prev.settings.operatorName,
          "Inventory",
          `Added Supply Item ${newItem.id}`,
          `${newItem.name} (${newItem.availableStock} ${newItem.unit} available)`
        ),
      }));
      pushToast({
        title: `Added ${newItem.name}`,
        description: `${newItem.availableStock} ${newItem.unit} available`,
        variant: "success",
      });
      return { ok: true, data: newItem };
    },
    [commit, pushToast]
  );

  const updateSupplyItem = useCallback(
    (id: string, patch: Partial<SupplyItem>): ActionResult => {
      const target = state.inventory.find((i) => i.id === id);
      if (!target) return { ok: false, error: "Supply item not found." };
      const total = patch.totalStock ?? target.totalStock;
      const reserved = patch.reservedStock ?? target.reservedStock;
      const threshold = patch.minThreshold ?? target.minThreshold;
      if (total < 0 || reserved < 0) {
        return { ok: false, error: "Stock values cannot be negative." };
      }
      if (reserved > total) {
        return { ok: false, error: "Reserved stock cannot exceed total stock." };
      }
      const available = total - reserved;
      commit((prev) => ({
        ...prev,
        inventory: prev.inventory.map((item) =>
          item.id === id
            ? {
                ...item,
                ...patch,
                totalStock: total,
                reservedStock: reserved,
                availableStock: available,
                stockStatus: computeStockStatus(available, threshold),
              }
            : item
        ),
        auditLogs: appendAudit(
          prev.auditLogs,
          prev.settings.operatorName,
          "Inventory",
          `Updated Supply ${id}`,
          `Total: ${total}, Reserved: ${reserved}, Available: ${available}`
        ),
      }));
      pushToast({ title: `Supply ${id} updated`, variant: "success" });
      return { ok: true };
    },
    [commit, pushToast, state.inventory]
  );

  const deleteSupplyItem = useCallback(
    (id: string): ActionResult => {
      commit((prev) => ({
        ...prev,
        inventory: prev.inventory.filter((i) => i.id !== id),
        auditLogs: appendAudit(
          prev.auditLogs,
          prev.settings.operatorName,
          "Inventory",
          `Deleted Supply Item ${id}`,
          `Removed ${id} from inventory`
        ),
      }));
      pushToast({ title: `Supply item ${id} deleted`, variant: "info" });
      return { ok: true };
    },
    [commit, pushToast]
  );

  const adjustStock = useCallback(
    (id: string, deltaTotal: number): ActionResult => {
      const target = state.inventory.find((i) => i.id === id);
      if (!target) return { ok: false, error: "Supply item not found." };
      const nextTotal = target.totalStock + deltaTotal;
      if (nextTotal < target.reservedStock) {
        return { ok: false, error: "Total stock cannot drop below currently reserved stock." };
      }
      const nextAvail = nextTotal - target.reservedStock;
      commit((prev) => ({
        ...prev,
        inventory: prev.inventory.map((i) =>
          i.id === id
            ? {
                ...i,
                totalStock: nextTotal,
                availableStock: nextAvail,
                stockStatus: computeStockStatus(nextAvail, i.minThreshold),
              }
            : i
        ),
        auditLogs: appendAudit(
          prev.auditLogs,
          prev.settings.operatorName,
          "Inventory",
          `${deltaTotal >= 0 ? "Increased" : "Adjusted"} Stock for ${id}`,
          `${target.name}: ${deltaTotal >= 0 ? "+" : ""}${deltaTotal} ${target.unit} (Now ${nextAvail} available)`
        ),
      }));
      pushToast({
        title: `Stock updated for ${target.name}`,
        description: `Available: ${nextAvail} ${target.unit}`,
        variant: "success",
      });
      return { ok: true };
    },
    [commit, pushToast, state.inventory]
  );

  const reserveStock = useCallback(
    (id: string, qty: number, referenceNote?: string): ActionResult => {
      if (qty <= 0) return { ok: false, error: "Reservation quantity must be positive." };
      const target = state.inventory.find((i) => i.id === id);
      if (!target) return { ok: false, error: "Supply item not found." };
      if (qty > target.availableStock) {
        pushToast({
          title: "Reservation rejected",
          description: `Requested ${qty} ${target.unit}, but only ${target.availableStock} available.`,
          variant: "error",
        });
        return {
          ok: false,
          error: `Insufficient stock: requested ${qty} ${target.unit}, only ${target.availableStock} available.`,
        };
      }
      const nextReserved = target.reservedStock + qty;
      const nextAvail = target.totalStock - nextReserved;
      const nextStatus = computeStockStatus(nextAvail, target.minThreshold);
      commit((prev) => ({
        ...prev,
        inventory: prev.inventory.map((i) =>
          i.id === id
            ? { ...i, reservedStock: nextReserved, availableStock: nextAvail, stockStatus: nextStatus }
            : i
        ),
        notifications:
          nextAvail < target.minThreshold
            ? appendNotification(
                prev.notifications,
                `Low Stock Alert — ${target.name}`,
                `${nextAvail} ${target.unit} remaining (threshold ${target.minThreshold}).`,
                "warning",
                "/inventory",
                target.id
              )
            : prev.notifications,
        auditLogs: appendAudit(
          prev.auditLogs,
          prev.settings.operatorName,
          "Inventory",
          `Reserved ${qty} ${target.unit} of ${id}`,
          referenceNote || `${target.name}: ${nextAvail} available remaining`
        ),
      }));
      pushToast({
        title: `Reserved ${qty} ${target.unit}`,
        description: target.name,
        variant: "success",
      });
      return { ok: true };
    },
    [commit, pushToast, state.inventory]
  );

  const releaseReservation = useCallback(
    (id: string, qty: number, referenceNote?: string): ActionResult => {
      if (qty <= 0) return { ok: false, error: "Release quantity must be positive." };
      const target = state.inventory.find((i) => i.id === id);
      if (!target) return { ok: false, error: "Supply item not found." };
      if (qty > target.reservedStock) {
        return {
          ok: false,
          error: `Cannot release ${qty} ${target.unit}; only ${target.reservedStock} currently reserved.`,
        };
      }
      const nextReserved = target.reservedStock - qty;
      const nextAvail = target.totalStock - nextReserved;
      commit((prev) => ({
        ...prev,
        inventory: prev.inventory.map((i) =>
          i.id === id
            ? {
                ...i,
                reservedStock: nextReserved,
                availableStock: nextAvail,
                stockStatus: computeStockStatus(nextAvail, i.minThreshold),
              }
            : i
        ),
        auditLogs: appendAudit(
          prev.auditLogs,
          prev.settings.operatorName,
          "Inventory",
          `Released ${qty} ${target.unit} of ${id}`,
          referenceNote || `${target.name}: ${nextAvail} available`
        ),
      }));
      pushToast({
        title: `Released ${qty} ${target.unit} reservation`,
        description: target.name,
        variant: "info",
      });
      return { ok: true };
    },
    [commit, pushToast, state.inventory]
  );

  // SUPPLIERS
  const createSupplier = useCallback(
    (input: Omit<Supplier, "id" | "mapX" | "mapY">): ActionResult<Supplier> => {
      const sup: Supplier = {
        ...input,
        id: `SPL-${Math.floor(10 + Math.random() * 89)}`,
        mapX: 35 + Math.floor(Math.random() * 50),
        mapY: 22 + Math.floor(Math.random() * 52),
      };
      commit((prev) => ({
        ...prev,
        suppliers: [sup, ...prev.suppliers],
        auditLogs: appendAudit(
          prev.auditLogs,
          prev.settings.operatorName,
          "Supplier",
          `Added Supplier ${sup.id}`,
          `${sup.name} (${sup.location})`
        ),
      }));
      pushToast({ title: `Supplier ${sup.name} added`, variant: "success" });
      return { ok: true, data: sup };
    },
    [commit, pushToast]
  );

  const updateSupplier = useCallback(
    (id: string, patch: Partial<Supplier>): ActionResult => {
      commit((prev) => ({
        ...prev,
        suppliers: prev.suppliers.map((s) => (s.id === id ? { ...s, ...patch } : s)),
        auditLogs: appendAudit(
          prev.auditLogs,
          prev.settings.operatorName,
          "Supplier",
          `Updated Supplier ${id}`,
          `Updated fields: ${Object.keys(patch).join(", ")}`
        ),
      }));
      pushToast({ title: `Supplier ${id} updated`, variant: "success" });
      return { ok: true };
    },
    [commit, pushToast]
  );

  const deleteSupplier = useCallback(
    (id: string): ActionResult => {
      commit((prev) => ({
        ...prev,
        suppliers: prev.suppliers.filter((s) => s.id !== id),
        auditLogs: appendAudit(
          prev.auditLogs,
          prev.settings.operatorName,
          "Supplier",
          `Removed Supplier ${id}`,
          `Deleted supplier ${id}`
        ),
      }));
      pushToast({ title: `Supplier ${id} deleted`, variant: "info" });
      return { ok: true };
    },
    [commit, pushToast]
  );

  // FLEET
  const registerVehicle = useCallback(
    (input: Omit<Vehicle, "id" | "assignedOrderId" | "mapX" | "mapY">): ActionResult<Vehicle> => {
      const veh: Vehicle = {
        ...input,
        id: `VEH-${Math.floor(31 + Math.random() * 68)}`,
        assignedOrderId: null,
        mapX: 40 + Math.floor(Math.random() * 44),
        mapY: 24 + Math.floor(Math.random() * 50),
      };
      commit((prev) => ({
        ...prev,
        fleet: [veh, ...prev.fleet],
        auditLogs: appendAudit(
          prev.auditLogs,
          prev.settings.operatorName,
          "Fleet",
          `Registered Vehicle ${veh.callSign}`,
          `${veh.type} (${veh.capacityUnits} unit cap) at ${veh.currentLocation}`
        ),
      }));
      pushToast({ title: `Vehicle ${veh.callSign} registered`, variant: "success" });
      return { ok: true, data: veh };
    },
    [commit, pushToast]
  );

  const updateVehicle = useCallback(
    (id: string, patch: Partial<Vehicle>): ActionResult => {
      commit((prev) => ({
        ...prev,
        fleet: prev.fleet.map((v) => (v.id === id ? { ...v, ...patch } : v)),
        auditLogs: appendAudit(
          prev.auditLogs,
          prev.settings.operatorName,
          "Fleet",
          `Updated Vehicle ${id}`,
          `Updated fields: ${Object.keys(patch).join(", ")}`
        ),
      }));
      pushToast({ title: `Vehicle ${id} updated`, variant: "success" });
      return { ok: true };
    },
    [commit, pushToast]
  );

  const updateVehicleStatus = useCallback(
    (id: string, status: VehicleStatus): ActionResult => {
      commit((prev) => ({
        ...prev,
        fleet: prev.fleet.map((v) =>
          v.id === id
            ? {
                ...v,
                status,
                assignedOrderId: status === "Available" || status === "Maintenance" ? null : v.assignedOrderId,
              }
            : v
        ),
        auditLogs: appendAudit(
          prev.auditLogs,
          prev.settings.operatorName,
          "Fleet",
          `Vehicle ${id} status → ${status}`,
          `Operational status changed to ${status}`
        ),
      }));
      pushToast({ title: `Vehicle status updated to ${status}`, variant: "info" });
      return { ok: true };
    },
    [commit, pushToast]
  );

  // RELIEF ORDERS
  const createReliefOrder = useCallback(
    (input: {
      incidentId: string;
      supplyItemId: string;
      quantity: number;
      supplierId?: string | null;
      vehicleId?: string | null;
      destination: string;
      priority: SeverityLevel;
      notes?: string;
      routeSummary?: string;
      initialStatus?: OrderStatus;
    }): ActionResult<ReliefOrder> => {
      const incident = state.incidents.find((i) => i.id === input.incidentId);
      if (!incident) return { ok: false, error: "Selected incident not found." };
      const supply = state.inventory.find((s) => s.id === input.supplyItemId);
      if (!supply) return { ok: false, error: "Selected supply item not found." };
      if (input.quantity <= 0) return { ok: false, error: "Quantity must be positive." };
      if (input.quantity > supply.availableStock) {
        const err = `Insufficient available stock for ${supply.name}: requested ${input.quantity}, available ${supply.availableStock}.`;
        pushToast({ title: "Order rejected — Insufficient stock", description: err, variant: "error" });
        return { ok: false, error: err };
      }

      const supplier = input.supplierId
        ? state.suppliers.find((s) => s.id === input.supplierId) ?? null
        : null;
      const vehicle = input.vehicleId
        ? state.fleet.find((v) => v.id === input.vehicleId) ?? null
        : null;

      const now = new Date().toISOString();
      const orderId = `ORD-2026-${Math.floor(110 + Math.random() * 889)}`;
      const status: OrderStatus = input.initialStatus ?? "Awaiting Approval";

      const newOrder: ReliefOrder = {
        id: orderId,
        incidentId: incident.id,
        incidentTitle: incident.title,
        items: [
          {
            supplyItemId: supply.id,
            itemName: supply.name,
            category: supply.category,
            quantity: input.quantity,
          },
        ],
        supplierId: supplier?.id ?? null,
        supplierName: supplier?.name ?? null,
        vehicleId: vehicle?.id ?? null,
        vehicleCallSign: vehicle?.callSign ?? null,
        destination: input.destination || incident.location,
        priority: input.priority,
        status,
        approvedBy: null,
        approvedAt: null,
        createdAt: now,
        updatedAt: now,
        notes: input.notes ?? "",
        routeSummary: input.routeSummary ?? `Regional Corridor → ${input.destination || incident.location}`,
        timeline: [
          {
            status,
            timestamp: now,
            actor: state.settings.operatorName,
            note: `Created order reserving ${input.quantity} ${supply.unit} of ${supply.name}`,
          },
        ],
      };

      commit((prev) => {
        const nextInventory = prev.inventory.map((item) => {
          if (item.id !== supply.id) return item;
          const nextReserved = item.reservedStock + input.quantity;
          const nextAvail = item.totalStock - nextReserved;
          return {
            ...item,
            reservedStock: nextReserved,
            availableStock: nextAvail,
            stockStatus: computeStockStatus(nextAvail, item.minThreshold),
          };
        });
        const nextFleet = vehicle
          ? prev.fleet.map((v) =>
              v.id === vehicle.id ? { ...v, status: "Assigned" as const, assignedOrderId: orderId } : v
            )
          : prev.fleet;
        return {
          ...prev,
          inventory: nextInventory,
          fleet: nextFleet,
          orders: [newOrder, ...prev.orders],
          notifications: appendNotification(
            prev.notifications,
            `Relief Order ${orderId} Awaiting Approval`,
            `${input.quantity} ${supply.unit} of ${supply.name} reserved for ${newOrder.destination}.`,
            "info",
            "/orders",
            orderId
          ),
          auditLogs: appendAudit(
            prev.auditLogs,
            prev.settings.operatorName,
            "Order",
            `Created Relief Order ${orderId}`,
            `Reserved ${input.quantity} ${supply.unit} (${supply.name}) for ${incident.id}`
          ),
        };
      });

      pushToast({
        title: `Relief Order ${orderId} created`,
        description: `Reserved ${input.quantity} ${supply.unit}. Awaiting human approval.`,
        variant: "success",
      });
      return { ok: true, data: newOrder };
    },
    [commit, pushToast, state.fleet, state.incidents, state.inventory, state.settings.operatorName, state.suppliers]
  );

  const updatePendingOrder = useCallback(
    (
      orderId: string,
      patch: { quantity?: number; supplierId?: string | null; destination?: string; priority?: SeverityLevel; notes?: string }
    ): ActionResult => {
      const order = state.orders.find((o) => o.id === orderId);
      if (!order) return { ok: false, error: "Order not found." };
      if (!["Pending", "Analysing", "Awaiting Approval"].includes(order.status)) {
        return { ok: false, error: "Only pending or unapproved orders can be edited." };
      }

      const primary = order.items[0];
      if (!primary) return { ok: false, error: "Order has no supply line item." };
      const supply = state.inventory.find((s) => s.id === primary.supplyItemId);
      const nextQty = patch.quantity ?? primary.quantity;
      const qtyDelta = nextQty - primary.quantity;

      if (nextQty <= 0) return { ok: false, error: "Quantity must be positive." };
      if (supply && qtyDelta > supply.availableStock) {
        return {
          ok: false,
          error: `Cannot increase quantity by ${qtyDelta}; only ${supply.availableStock} available.`,
        };
      }

      const nextSupplier =
        patch.supplierId !== undefined
          ? state.suppliers.find((s) => s.id === patch.supplierId) ?? null
          : undefined;
      const now = new Date().toISOString();

      commit((prev) => ({
        ...prev,
        inventory:
          supply && qtyDelta !== 0
            ? prev.inventory.map((i) => {
                if (i.id !== supply.id) return i;
                const nextReserved = i.reservedStock + qtyDelta;
                const nextAvail = i.totalStock - nextReserved;
                return {
                  ...i,
                  reservedStock: nextReserved,
                  availableStock: nextAvail,
                  stockStatus: computeStockStatus(nextAvail, i.minThreshold),
                };
              })
            : prev.inventory,
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                destination: patch.destination ?? o.destination,
                priority: patch.priority ?? o.priority,
                notes: patch.notes ?? o.notes,
                supplierId: nextSupplier === undefined ? o.supplierId : nextSupplier?.id ?? null,
                supplierName: nextSupplier === undefined ? o.supplierName : nextSupplier?.name ?? null,
                items: o.items.map((it, idx) => (idx === 0 ? { ...it, quantity: nextQty } : it)),
                updatedAt: now,
                timeline: [
                  ...o.timeline,
                  {
                    status: "Note",
                    timestamp: now,
                    actor: prev.settings.operatorName,
                    note: `Edited order details (qty: ${nextQty})`,
                  },
                ],
              }
            : o
        ),
        auditLogs: appendAudit(
          prev.auditLogs,
          prev.settings.operatorName,
          "Order",
          `Edited Pending Order ${orderId}`,
          `Updated order parameters (quantity ${nextQty})`
        ),
      }));

      pushToast({ title: `Order ${orderId} updated`, variant: "success" });
      return { ok: true };
    },
    [commit, pushToast, state.inventory, state.orders, state.suppliers]
  );

  const approveOrder = useCallback(
    (orderId: string): ActionResult => {
      const order = state.orders.find((o) => o.id === orderId);
      if (!order) return { ok: false, error: "Order not found." };
      if (!["Pending", "Analysing", "Awaiting Approval"].includes(order.status)) {
        return { ok: false, error: `Order in status "${order.status}" cannot be approved.` };
      }
      const now = new Date().toISOString();
      commit((prev) => ({
        ...prev,
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: "Approved",
                approvedBy: prev.settings.operatorName,
                approvedAt: now,
                updatedAt: now,
                timeline: [
                  ...o.timeline,
                  {
                    status: "Approved",
                    timestamp: now,
                    actor: prev.settings.operatorName,
                    note: "Human Duty Officer approval granted",
                  },
                ],
              }
            : o
        ),
        auditLogs: appendAudit(
          prev.auditLogs,
          prev.settings.operatorName,
          "Order",
          `Approved Relief Order ${orderId}`,
          `Authorized dispatch for ${order.destination}`
        ),
      }));
      pushToast({
        title: `Order ${orderId} approved`,
        description: "Ready for vehicle assignment & dispatch.",
        variant: "success",
      });
      return { ok: true };
    },
    [commit, pushToast, state.orders]
  );

  const rejectOrder = useCallback(
    (orderId: string, reason = "Rejected by Duty Officer"): ActionResult => {
      const order = state.orders.find((o) => o.id === orderId);
      if (!order) return { ok: false, error: "Order not found." };
      if (["Delivered", "Rejected", "Cancelled"].includes(order.status)) {
        return { ok: false, error: `Cannot reject order in status "${order.status}".` };
      }
      const now = new Date().toISOString();
      commit((prev) => ({
        ...prev,
        inventory: prev.inventory.map((item) => {
          const match = order.items.find((it) => it.supplyItemId === item.id);
          if (!match) return item;
          const nextReserved = Math.max(0, item.reservedStock - match.quantity);
          const nextAvail = item.totalStock - nextReserved;
          return {
            ...item,
            reservedStock: nextReserved,
            availableStock: nextAvail,
            stockStatus: computeStockStatus(nextAvail, item.minThreshold),
          };
        }),
        fleet: order.vehicleId
          ? prev.fleet.map((v) =>
              v.id === order.vehicleId ? { ...v, status: "Available", assignedOrderId: null } : v
            )
          : prev.fleet,
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: "Rejected",
                updatedAt: now,
                timeline: [
                  ...o.timeline,
                  { status: "Rejected", timestamp: now, actor: prev.settings.operatorName, note: reason },
                ],
              }
            : o
        ),
        auditLogs: appendAudit(
          prev.auditLogs,
          prev.settings.operatorName,
          "Order",
          `Rejected Relief Order ${orderId}`,
          `${reason}; reserved inventory released.`
        ),
      }));
      pushToast({ title: `Order ${orderId} rejected`, description: "Inventory reservation released.", variant: "warning" });
      return { ok: true };
    },
    [commit, pushToast, state.orders]
  );

  const assignVehicleToOrder = useCallback(
    (orderId: string, vehicleId: string): ActionResult => {
      const order = state.orders.find((o) => o.id === orderId);
      if (!order) return { ok: false, error: "Order not found." };
      const vehicle = state.fleet.find((v) => v.id === vehicleId);
      if (!vehicle) return { ok: false, error: "Vehicle not found." };
      if (vehicle.status !== "Available" && vehicle.assignedOrderId !== orderId) {
        return { ok: false, error: `Vehicle ${vehicle.callSign} is currently ${vehicle.status}.` };
      }
      const now = new Date().toISOString();
      commit((prev) => ({
        ...prev,
        fleet: prev.fleet.map((v) => {
          if (order.vehicleId && v.id === order.vehicleId && v.id !== vehicleId) {
            return { ...v, status: "Available", assignedOrderId: null };
          }
          if (v.id === vehicleId) {
            return { ...v, status: "Assigned", assignedOrderId: orderId };
          }
          return v;
        }),
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                vehicleId: vehicle.id,
                vehicleCallSign: vehicle.callSign,
                updatedAt: now,
                timeline: [
                  ...o.timeline,
                  {
                    status: "Note",
                    timestamp: now,
                    actor: prev.settings.operatorName,
                    note: `Assigned vehicle ${vehicle.callSign} (${vehicle.type})`,
                  },
                ],
              }
            : o
        ),
        notifications: appendNotification(
          prev.notifications,
          `Vehicle Assigned — ${vehicle.callSign}`,
          `Assigned to relief order ${orderId} (${order.destination}).`,
          "info",
          "/fleet",
          vehicle.id
        ),
        auditLogs: appendAudit(
          prev.auditLogs,
          prev.settings.operatorName,
          "Fleet",
          `Assigned ${vehicle.callSign} to ${orderId}`,
          `Destination: ${order.destination}`
        ),
      }));
      pushToast({ title: `Assigned ${vehicle.callSign} to ${orderId}`, variant: "success" });
      return { ok: true };
    },
    [commit, pushToast, state.fleet, state.orders]
  );

  const dispatchOrder = useCallback(
    (orderId: string, vehicleId?: string): ActionResult => {
      const order = state.orders.find((o) => o.id === orderId);
      if (!order) return { ok: false, error: "Order not found." };
      if (order.status !== "Approved") {
        const msg = "Human approval is required before dispatching an order.";
        pushToast({ title: "Dispatch blocked", description: msg, variant: "error" });
        return { ok: false, error: msg };
      }
      const chosenVehicleId = vehicleId ?? order.vehicleId;
      if (!chosenVehicleId) {
        return { ok: false, error: "Assign an available vehicle before dispatching." };
      }
      const vehicle = state.fleet.find((v) => v.id === chosenVehicleId);
      if (!vehicle) return { ok: false, error: "Assigned vehicle not found." };
      if (vehicle.status === "Maintenance") {
        return { ok: false, error: `Vehicle ${vehicle.callSign} is in Maintenance.` };
      }

      const now = new Date().toISOString();
      commit((prev) => ({
        ...prev,
        fleet: prev.fleet.map((v) =>
          v.id === vehicle.id ? { ...v, status: "Assigned", assignedOrderId: orderId } : v
        ),
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: "Dispatched",
                vehicleId: vehicle.id,
                vehicleCallSign: vehicle.callSign,
                updatedAt: now,
                timeline: [
                  ...o.timeline,
                  {
                    status: "Dispatched",
                    timestamp: now,
                    actor: prev.settings.operatorName,
                    note: `Dispatched with ${vehicle.callSign}`,
                  },
                ],
              }
            : o
        ),
        auditLogs: appendAudit(
          prev.auditLogs,
          prev.settings.operatorName,
          "Order",
          `Dispatched Order ${orderId}`,
          `Vehicle ${vehicle.callSign} dispatched to ${order.destination}`
        ),
      }));
      pushToast({
        title: `Order ${orderId} dispatched`,
        description: `Vehicle ${vehicle.callSign} assigned`,
        variant: "success",
      });
      return { ok: true };
    },
    [commit, pushToast, state.fleet, state.orders]
  );

  const updateOrderDeliveryStatus = useCallback(
    (orderId: string, nextStatus: "In Transit" | "Delivered"): ActionResult => {
      const order = state.orders.find((o) => o.id === orderId);
      if (!order) return { ok: false, error: "Order not found." };

      if (nextStatus === "In Transit" && order.status !== "Dispatched") {
        return { ok: false, error: "Order must be Dispatched before marking In Transit." };
      }
      if (nextStatus === "Delivered" && !["Dispatched", "In Transit"].includes(order.status)) {
        return { ok: false, error: "Order must be Dispatched or In Transit before marking Delivered." };
      }

      const now = new Date().toISOString();
      commit((prev) => {
        const nextInventory =
          nextStatus === "Delivered"
            ? prev.inventory.map((item) => {
                const match = order.items.find((it) => it.supplyItemId === item.id);
                if (!match) return item;
                const nextTotal = Math.max(0, item.totalStock - match.quantity);
                const nextReserved = Math.max(0, item.reservedStock - match.quantity);
                const nextAvail = Math.max(0, nextTotal - nextReserved);
                return {
                  ...item,
                  totalStock: nextTotal,
                  reservedStock: nextReserved,
                  availableStock: nextAvail,
                  stockStatus: computeStockStatus(nextAvail, item.minThreshold),
                };
              })
            : prev.inventory;

        const nextFleet = order.vehicleId
          ? prev.fleet.map((v) => {
              if (v.id !== order.vehicleId) return v;
              if (nextStatus === "In Transit") {
                return { ...v, status: "In Transit" as const };
              }
              return {
                ...v,
                status: "Available" as const,
                assignedOrderId: null,
                currentLocation: order.destination,
              };
            })
          : prev.fleet;

        return {
          ...prev,
          inventory: nextInventory,
          fleet: nextFleet,
          orders: prev.orders.map((o) =>
            o.id === orderId
              ? {
                  ...o,
                  status: nextStatus,
                  updatedAt: now,
                  timeline: [
                    ...o.timeline,
                    {
                      status: nextStatus,
                      timestamp: now,
                      actor: prev.settings.operatorName,
                      note:
                        nextStatus === "In Transit"
                          ? `${o.vehicleCallSign ?? "Convoy"} en route to ${o.destination}`
                          : `Delivery confirmed at ${o.destination}`,
                    },
                  ],
                }
              : o
          ),
          notifications:
            nextStatus === "Delivered"
              ? appendNotification(
                  prev.notifications,
                  `Delivery Completed — ${orderId}`,
                  `Relief supplies delivered to ${order.destination}.`,
                  "success",
                  "/orders",
                  orderId
                )
              : prev.notifications,
          auditLogs: appendAudit(
            prev.auditLogs,
            prev.settings.operatorName,
            "Order",
            `Order ${orderId} marked ${nextStatus}`,
            `Destination: ${order.destination}`
          ),
        };
      });

      pushToast({
        title: `Order ${orderId} marked ${nextStatus}`,
        description: nextStatus === "Delivered" ? "Analytics & fleet availability updated." : undefined,
        variant: "success",
      });
      return { ok: true };
    },
    [commit, pushToast, state.orders]
  );

  const cancelOrder = useCallback(
    (orderId: string, reason = "Cancelled by operator"): ActionResult => {
      const order = state.orders.find((o) => o.id === orderId);
      if (!order) return { ok: false, error: "Order not found." };
      if (["Delivered", "Cancelled", "Rejected"].includes(order.status)) {
        return { ok: false, error: `Order in status "${order.status}" cannot be cancelled.` };
      }

      const now = new Date().toISOString();
      commit((prev) => ({
        ...prev,
        inventory: prev.inventory.map((item) => {
          const match = order.items.find((it) => it.supplyItemId === item.id);
          if (!match) return item;
          const nextReserved = Math.max(0, item.reservedStock - match.quantity);
          const nextAvail = item.totalStock - nextReserved;
          return {
            ...item,
            reservedStock: nextReserved,
            availableStock: nextAvail,
            stockStatus: computeStockStatus(nextAvail, item.minThreshold),
          };
        }),
        fleet: order.vehicleId
          ? prev.fleet.map((v) =>
              v.id === order.vehicleId ? { ...v, status: "Available", assignedOrderId: null } : v
            )
          : prev.fleet,
        orders: prev.orders.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: "Cancelled",
                updatedAt: now,
                timeline: [
                  ...o.timeline,
                  { status: "Cancelled", timestamp: now, actor: prev.settings.operatorName, note: reason },
                ],
              }
            : o
        ),
        auditLogs: appendAudit(
          prev.auditLogs,
          prev.settings.operatorName,
          "Order",
          `Cancelled Order ${orderId}`,
          `${reason}; reserved stock released.`
        ),
      }));

      pushToast({
        title: `Order ${orderId} cancelled`,
        description: "Reserved inventory & vehicle released.",
        variant: "info",
      });
      return { ok: true };
    },
    [commit, pushToast, state.orders]
  );

  // AI SWARM
  const runAiSwarm = useCallback(
    (incidentId: string): ActionResult<SwarmRunRecord> => {
      const incident = state.incidents.find((i) => i.id === incidentId);
      if (!incident) return { ok: false, error: "Select a valid incident first." };
      const record = executeSwarmOrchestration(incident, state);
      commit((prev) => ({
        ...prev,
        swarmHistory: [record, ...prev.swarmHistory].slice(0, 20),
        notifications: appendNotification(
          prev.notifications,
          `AI Swarm Analysis Complete — ${incident.id}`,
          `Priority ${record.priorityScore}/100 (${record.priorityCategory}). Proposed plan ready for human approval.`,
          "info",
          "/swarm",
          record.id
        ),
        auditLogs: appendAudit(
          prev.auditLogs,
          "RESQ AI Swarm (Rules-Based)",
          "Swarm",
          `Executed 8-Agent Swarm for ${incident.id}`,
          `Score ${record.priorityScore}/100; suggested ${record.recommendedVehicleCallSign ?? "TBD"} via ${record.recommendedRouteName}`
        ),
      }));
      pushToast({
        title: `RESQ AI Swarm completed for ${incident.id}`,
        description: "8 specialist agents produced a consolidated relief plan.",
        variant: "success",
      });
      return { ok: true, data: record };
    },
    [commit, pushToast, state]
  );

  const submitSwarmPlanAsOrder = useCallback(
    (swarmId: string): ActionResult<ReliefOrder> => {
      const run = state.swarmHistory.find((s) => s.id === swarmId);
      if (!run) return { ok: false, error: "Swarm run record not found." };
      if (run.proposedOrderId) {
        return { ok: false, error: `Relief order ${run.proposedOrderId} was already submitted from this plan.` };
      }
      const primary = run.recommendedSupplies.find((s) => s.supplyItemId);
      if (!primary) {
        return { ok: false, error: "No matching inventory SKU found in this plan." };
      }
      const incident = state.incidents.find((i) => i.id === run.incidentId);
      const supply = state.inventory.find((i) => i.id === primary.supplyItemId);
      if (!supply) return { ok: false, error: "Supply SKU no longer exists." };

      const qty = Math.min(primary.quantity, supply.availableStock);
      if (qty <= 0) {
        return { ok: false, error: `Insufficient available stock for ${supply.name}.` };
      }

      const res = createReliefOrder({
        incidentId: run.incidentId,
        supplyItemId: supply.id,
        quantity: qty,
        supplierId: run.recommendedSupplierId,
        vehicleId: run.recommendedVehicleId,
        destination: incident?.location ?? "Disaster Zone",
        priority: run.priorityCategory,
        notes: `Generated from AI Swarm Run ${run.id} (Rules-Based Demo).`,
        routeSummary: `${run.recommendedRouteName} (~${run.estimatedEtaMinutes} min simulated)`,
        initialStatus: "Awaiting Approval",
      });

      if (res.ok && res.data) {
        commit((prev) => ({
          ...prev,
          swarmHistory: prev.swarmHistory.map((s) =>
            s.id === swarmId ? { ...s, proposedOrderId: res.data!.id } : s
          ),
        }));
      }
      return res;
    },
    [commit, createReliefOrder, state.incidents, state.inventory, state.swarmHistory]
  );

  // NOTIFICATIONS & SETTINGS
  const markNotificationRead = useCallback(
    (id: string) => {
      commit((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
      }));
    },
    [commit]
  );

  const markAllNotificationsRead = useCallback(() => {
    commit((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
    pushToast({ title: "All notifications marked read", variant: "info" });
  }, [commit, pushToast]);

  const updateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      commit((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
        auditLogs: appendAudit(
          prev.auditLogs,
          prev.settings.operatorName,
          "System",
          "Updated Application Settings",
          `Updated: ${Object.keys(patch).join(", ")}`
        ),
      }));
      pushToast({ title: "Settings saved", variant: "success" });
    },
    [commit, pushToast]
  );

  const resetDemoData = useCallback(() => {
    const fresh = resqDataService.resetState();
    setState(fresh);
    pushToast({
      title: "Demo data reset",
      description: "Restored original seeded dataset (12 emergencies, 8,450 units, 28 vehicles).",
      variant: "info",
    });
  }, [pushToast]);

  return (
    <ResqContext.Provider
      value={{
        state,
        hydrated,
        toasts,
        dismissToast,
        pushToast,
        createIncident,
        updateIncident,
        deleteIncident,
        refreshSimulatedWeather,
        createSupplyItem,
        updateSupplyItem,
        deleteSupplyItem,
        adjustStock,
        reserveStock,
        releaseReservation,
        createSupplier,
        updateSupplier,
        deleteSupplier,
        registerVehicle,
        updateVehicle,
        updateVehicleStatus,
        createReliefOrder,
        updatePendingOrder,
        approveOrder,
        rejectOrder,
        assignVehicleToOrder,
        dispatchOrder,
        updateOrderDeliveryStatus,
        cancelOrder,
        runAiSwarm,
        submitSwarmPlanAsOrder,
        markNotificationRead,
        markAllNotificationsRead,
        updateSettings,
        resetDemoData,
      }}
    >
      {children}
    </ResqContext.Provider>
  );
}

export function useResq() {
  const ctx = useContext(ResqContext);
  if (!ctx) throw new Error("useResq must be used inside ResqProvider");
  return ctx;
}
