"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { createSeedState } from "@/data/seed";
import {
  calculateIncidentPriorityScore,
  computeStockStatus,
  executeSwarmOrchestration,
} from "@/lib/engines";
import { isSupabaseConfigured, TableHealthStatus } from "@/lib/supabase";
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
  loading: boolean;
  syncError: string | null;
  dataMode: "supabase" | "demo_local";
  tableStatuses: TableHealthStatus[];
  clearSyncError: () => void;
  refreshFromSupabase: () => Promise<void>;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  pushToast: (toast: Omit<ToastMessage, "id">) => void;

  // Incidents
  createIncident: (
    input: Omit<Incident, "id" | "reportedAt" | "priorityScore" | "mapX" | "mapY">
  ) => Promise<ActionResult<Incident>>;
  updateIncident: (id: string, patch: Partial<Incident>) => Promise<ActionResult>;
  deleteIncident: (id: string) => Promise<ActionResult>;

  // Weather
  refreshSimulatedWeather: () => void;

  // Inventory
  createSupplyItem: (
    input: Omit<SupplyItem, "id" | "availableStock" | "stockStatus">
  ) => Promise<ActionResult<SupplyItem>>;
  updateSupplyItem: (id: string, patch: Partial<SupplyItem>) => Promise<ActionResult>;
  deleteSupplyItem: (id: string) => Promise<ActionResult>;
  adjustStock: (id: string, deltaTotal: number) => Promise<ActionResult>;
  reserveStock: (id: string, qty: number, referenceNote?: string) => Promise<ActionResult>;
  releaseReservation: (id: string, qty: number, referenceNote?: string) => Promise<ActionResult>;

  // Suppliers
  createSupplier: (input: Omit<Supplier, "id" | "mapX" | "mapY">) => Promise<ActionResult<Supplier>>;
  updateSupplier: (id: string, patch: Partial<Supplier>) => Promise<ActionResult>;
  deleteSupplier: (id: string) => Promise<ActionResult>;

  // Fleet
  registerVehicle: (
    input: Omit<Vehicle, "id" | "assignedOrderId" | "mapX" | "mapY">
  ) => Promise<ActionResult<Vehicle>>;
  updateVehicle: (id: string, patch: Partial<Vehicle>) => Promise<ActionResult>;
  updateVehicleStatus: (id: string, status: VehicleStatus) => Promise<ActionResult>;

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
  }) => Promise<ActionResult<ReliefOrder>>;
  updatePendingOrder: (
    orderId: string,
    patch: { quantity?: number; supplierId?: string | null; destination?: string; priority?: SeverityLevel; notes?: string }
  ) => Promise<ActionResult>;
  approveOrder: (orderId: string) => Promise<ActionResult>;
  rejectOrder: (orderId: string, reason?: string) => Promise<ActionResult>;
  assignVehicleToOrder: (orderId: string, vehicleId: string) => Promise<ActionResult>;
  dispatchOrder: (orderId: string, vehicleId?: string) => Promise<ActionResult>;
  updateOrderDeliveryStatus: (orderId: string, nextStatus: "In Transit" | "Delivered") => Promise<ActionResult>;
  cancelOrder: (orderId: string, reason?: string) => Promise<ActionResult>;

  // AI Swarm
  runAiSwarm: (incidentId: string) => ActionResult<SwarmRunRecord>;
  submitSwarmPlanAsOrder: (swarmId: string) => Promise<ActionResult<ReliefOrder>>;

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
  const [loading, setLoading] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [dataMode, setDataMode] = useState<"supabase" | "demo_local">(
    isSupabaseConfigured() ? "supabase" : "demo_local"
  );
  const [tableStatuses, setTableStatuses] = useState<TableHealthStatus[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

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

  const refreshFromSupabase = useCallback(async () => {
    setLoading(true);
    setSyncError(null);
    try {
      const report = await resqDataService.loadInitialData();
      setState(report.state);
      setDataMode(report.mode);
      setTableStatuses(report.tableStatuses);
      if (report.errors.length > 0) {
        setSyncError(report.errors.join(" | "));
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load operational data.";
      setSyncError(msg);
    } finally {
      setLoading(false);
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    void refreshFromSupabase();
  }, [refreshFromSupabase]);

  const clearSyncError = useCallback(() => setSyncError(null), []);

  const commit = useCallback((updater: (prev: ResqStoreState) => ResqStoreState) => {
    setState((prev) => {
      const next = updater(prev);
      resqDataService.saveLocalState(next);
      return next;
    });
  }, []);

  const failDb = useCallback(
    <T = undefined,>(title: string, error: string): ActionResult<T> => {
      setSyncError(error);
      pushToast({ title, description: error, variant: "error" });
      return { ok: false, error };
    },
    [pushToast]
  );

  // INCIDENTS
  const createIncident = useCallback(
    async (
      input: Omit<Incident, "id" | "reportedAt" | "priorityScore" | "mapX" | "mapY">
    ): Promise<ActionResult<Incident>> => {
      const priorityScore = calculateIncidentPriorityScore(
        input.severity,
        input.peopleAffected,
        input.weatherRisk
      );
      const draft: Incident = {
        ...input,
        id: `INC-${Math.floor(200 + Math.random() * 799)}`,
        reportedAt: new Date().toISOString(),
        priorityScore,
        mapX: 40 + Math.floor(Math.random() * 45),
        mapY: 20 + Math.floor(Math.random() * 55),
      };

      const dbRes = await resqDataService.insertEmergency(draft);
      if (!dbRes.ok) {
        return failDb("Failed to save incident", dbRes.error ?? "Database write rejected.");
      }
      const saved = dbRes.data ?? draft;

      commit((prev) => ({
        ...prev,
        incidents: [saved, ...prev.incidents],
        notifications:
          saved.severity === "Critical" || saved.severity === "High"
            ? appendNotification(
                prev.notifications,
                `${saved.severity} Emergency Registered — ${saved.location}`,
                `${saved.id}: ${saved.title} (${saved.peopleAffected.toLocaleString()} affected).`,
                saved.severity === "Critical" ? "critical" : "warning",
                "/emergencies",
                saved.id
              )
            : prev.notifications,
        auditLogs: appendAudit(
          prev.auditLogs,
          prev.settings.operatorName,
          "Incident",
          `Created Incident ${saved.id}`,
          `${saved.title} (${saved.severity}) in ${saved.location}`
        ),
      }));
      pushToast({
        title: `Incident ${saved.id} created`,
        description: `${saved.title} (Priority ${saved.priorityScore})`,
        variant: "success",
      });
      return { ok: true, data: saved };
    },
    [commit, failDb, pushToast]
  );

  const updateIncident = useCallback(
    async (id: string, patch: Partial<Incident>): Promise<ActionResult> => {
      const existing = state.incidents.find((i) => i.id === id);
      if (!existing) return { ok: false, error: "Incident not found." };
      const merged: Incident = { ...existing, ...patch };
      merged.priorityScore = calculateIncidentPriorityScore(
        merged.severity,
        merged.peopleAffected,
        merged.weatherRisk
      );

      const dbRes = await resqDataService.updateEmergency(id, merged);
      if (!dbRes.ok) {
        return failDb(`Failed to update ${id}`, dbRes.error ?? "Database update rejected.");
      }

      commit((prev) => ({
        ...prev,
        incidents: prev.incidents.map((inc) => (inc.id === id ? merged : inc)),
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
    [commit, failDb, pushToast, state.incidents]
  );

  const deleteIncident = useCallback(
    async (id: string): Promise<ActionResult> => {
      const dbRes = await resqDataService.deleteEmergency(id);
      if (!dbRes.ok) {
        return failDb(`Failed to delete ${id}`, dbRes.error ?? "Database delete rejected.");
      }

      commit((prev) => ({
        ...prev,
        incidents: prev.incidents.filter((inc) => inc.id !== id),
        auditLogs: appendAudit(
          prev.auditLogs,
          prev.settings.operatorName,
          "Incident",
          `Deleted Incident ${id}`,
          `Removed incident record ${id}`
        ),
      }));
      pushToast({ title: `Incident ${id} deleted`, variant: "info" });
      return { ok: true };
    },
    [commit, failDb, pushToast]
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
    async (
      input: Omit<SupplyItem, "id" | "availableStock" | "stockStatus">
    ): Promise<ActionResult<SupplyItem>> => {
      if (input.totalStock < 0 || input.reservedStock < 0) {
        return { ok: false, error: "Stock values cannot be negative." };
      }
      if (input.reservedStock > input.totalStock) {
        return { ok: false, error: "Reserved stock cannot exceed total stock." };
      }
      const available = input.totalStock - input.reservedStock;
      const draft: SupplyItem = {
        ...input,
        id: `SUP-${Math.floor(11 + Math.random() * 88)}`,
        availableStock: available,
        stockStatus: computeStockStatus(available, input.minThreshold),
      };

      const dbRes = await resqDataService.insertInventoryItem(draft);
      if (!dbRes.ok) {
        return failDb("Failed to add inventory item", dbRes.error ?? "Database write rejected.");
      }
      const saved = dbRes.data ?? draft;

      commit((prev) => ({
        ...prev,
        inventory: [saved, ...prev.inventory],
        auditLogs: appendAudit(
          prev.auditLogs,
          prev.settings.operatorName,
          "Inventory",
          `Added Supply Item ${saved.id}`,
          `${saved.name} (${saved.availableStock} ${saved.unit} available)`
        ),
      }));
      pushToast({
        title: `Added ${saved.name}`,
        description: `${saved.availableStock} ${saved.unit} available`,
        variant: "success",
      });
      return { ok: true, data: saved };
    },
    [commit, failDb, pushToast]
  );

  const updateSupplyItem = useCallback(
    async (id: string, patch: Partial<SupplyItem>): Promise<ActionResult> => {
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
      const updated: SupplyItem = {
        ...target,
        ...patch,
        totalStock: total,
        reservedStock: reserved,
        availableStock: available,
        stockStatus: computeStockStatus(available, threshold),
      };

      const dbRes = await resqDataService.updateInventoryItem(id, updated);
      if (!dbRes.ok) {
        return failDb(`Failed to update ${id}`, dbRes.error ?? "Database update rejected.");
      }

      commit((prev) => ({
        ...prev,
        inventory: prev.inventory.map((item) => (item.id === id ? updated : item)),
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
    [commit, failDb, pushToast, state.inventory]
  );

  const deleteSupplyItem = useCallback(
    async (id: string): Promise<ActionResult> => {
      const dbRes = await resqDataService.deleteInventoryItem(id);
      if (!dbRes.ok) {
        return failDb(`Failed to delete ${id}`, dbRes.error ?? "Database delete rejected.");
      }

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
    [commit, failDb, pushToast]
  );

  const adjustStock = useCallback(
    async (id: string, deltaTotal: number): Promise<ActionResult> => {
      const target = state.inventory.find((i) => i.id === id);
      if (!target) return { ok: false, error: "Supply item not found." };
      const nextTotal = target.totalStock + deltaTotal;
      if (nextTotal < target.reservedStock) {
        return { ok: false, error: "Total stock cannot drop below currently reserved stock." };
      }
      const nextAvail = nextTotal - target.reservedStock;
      const updated: SupplyItem = {
        ...target,
        totalStock: nextTotal,
        availableStock: nextAvail,
        stockStatus: computeStockStatus(nextAvail, target.minThreshold),
      };

      const dbRes = await resqDataService.updateInventoryItem(id, updated);
      if (!dbRes.ok) {
        return failDb("Stock adjustment failed", dbRes.error ?? "Database update rejected.");
      }

      commit((prev) => ({
        ...prev,
        inventory: prev.inventory.map((i) => (i.id === id ? updated : i)),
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
    [commit, failDb, pushToast, state.inventory]
  );

  const reserveStock = useCallback(
    async (id: string, qty: number, referenceNote?: string): Promise<ActionResult> => {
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
      const updated: SupplyItem = {
        ...target,
        reservedStock: nextReserved,
        availableStock: nextAvail,
        stockStatus: computeStockStatus(nextAvail, target.minThreshold),
      };

      const dbRes = await resqDataService.updateInventoryItem(id, updated);
      if (!dbRes.ok) {
        return failDb("Reservation failed", dbRes.error ?? "Database update rejected.");
      }

      commit((prev) => ({
        ...prev,
        inventory: prev.inventory.map((i) => (i.id === id ? updated : i)),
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
    [commit, failDb, pushToast, state.inventory]
  );

  const releaseReservation = useCallback(
    async (id: string, qty: number, referenceNote?: string): Promise<ActionResult> => {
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
      const updated: SupplyItem = {
        ...target,
        reservedStock: nextReserved,
        availableStock: nextAvail,
        stockStatus: computeStockStatus(nextAvail, target.minThreshold),
      };

      const dbRes = await resqDataService.updateInventoryItem(id, updated);
      if (!dbRes.ok) {
        return failDb("Release failed", dbRes.error ?? "Database update rejected.");
      }

      commit((prev) => ({
        ...prev,
        inventory: prev.inventory.map((i) => (i.id === id ? updated : i)),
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
    [commit, failDb, pushToast, state.inventory]
  );

  // SUPPLIERS
  const createSupplier = useCallback(
    async (input: Omit<Supplier, "id" | "mapX" | "mapY">): Promise<ActionResult<Supplier>> => {
      const draft: Supplier = {
        ...input,
        id: `SPL-${Math.floor(10 + Math.random() * 89)}`,
        mapX: 35 + Math.floor(Math.random() * 50),
        mapY: 22 + Math.floor(Math.random() * 52),
      };

      const dbRes = await resqDataService.insertSupplier(draft);
      if (!dbRes.ok) {
        return failDb("Failed to add supplier", dbRes.error ?? "Database write rejected.");
      }
      const saved = dbRes.data ?? draft;

      commit((prev) => ({
        ...prev,
        suppliers: [saved, ...prev.suppliers],
        auditLogs: appendAudit(
          prev.auditLogs,
          prev.settings.operatorName,
          "Supplier",
          `Added Supplier ${saved.id}`,
          `${saved.name} (${saved.location})`
        ),
      }));
      pushToast({ title: `Supplier ${saved.name} added`, variant: "success" });
      return { ok: true, data: saved };
    },
    [commit, failDb, pushToast]
  );

  const updateSupplier = useCallback(
    async (id: string, patch: Partial<Supplier>): Promise<ActionResult> => {
      const existing = state.suppliers.find((s) => s.id === id);
      if (!existing) return { ok: false, error: "Supplier not found." };
      const updated = { ...existing, ...patch };

      const dbRes = await resqDataService.updateSupplier(id, updated);
      if (!dbRes.ok) {
        return failDb(`Failed to update ${id}`, dbRes.error ?? "Database update rejected.");
      }

      commit((prev) => ({
        ...prev,
        suppliers: prev.suppliers.map((s) => (s.id === id ? updated : s)),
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
    [commit, failDb, pushToast, state.suppliers]
  );

  const deleteSupplier = useCallback(
    async (id: string): Promise<ActionResult> => {
      const dbRes = await resqDataService.deleteSupplier(id);
      if (!dbRes.ok) {
        return failDb(`Failed to delete ${id}`, dbRes.error ?? "Database delete rejected.");
      }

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
    [commit, failDb, pushToast]
  );

  // FLEET
  const registerVehicle = useCallback(
    async (
      input: Omit<Vehicle, "id" | "assignedOrderId" | "mapX" | "mapY">
    ): Promise<ActionResult<Vehicle>> => {
      const draft: Vehicle = {
        ...input,
        id: `VEH-${Math.floor(31 + Math.random() * 68)}`,
        assignedOrderId: null,
        mapX: 40 + Math.floor(Math.random() * 44),
        mapY: 24 + Math.floor(Math.random() * 50),
      };

      const dbRes = await resqDataService.insertFleetVehicle(draft);
      if (!dbRes.ok) {
        return failDb("Failed to register vehicle", dbRes.error ?? "Database write rejected.");
      }
      const saved = dbRes.data ?? draft;

      commit((prev) => ({
        ...prev,
        fleet: [saved, ...prev.fleet],
        auditLogs: appendAudit(
          prev.auditLogs,
          prev.settings.operatorName,
          "Fleet",
          `Registered Vehicle ${saved.callSign}`,
          `${saved.type} (${saved.capacityUnits} unit cap) at ${saved.currentLocation}`
        ),
      }));
      pushToast({ title: `Vehicle ${saved.callSign} registered`, variant: "success" });
      return { ok: true, data: saved };
    },
    [commit, failDb, pushToast]
  );

  const updateVehicle = useCallback(
    async (id: string, patch: Partial<Vehicle>): Promise<ActionResult> => {
      const existing = state.fleet.find((v) => v.id === id);
      if (!existing) return { ok: false, error: "Vehicle not found." };
      const updated = { ...existing, ...patch };

      const dbRes = await resqDataService.updateFleetVehicle(id, updated);
      if (!dbRes.ok) {
        return failDb(`Failed to update ${id}`, dbRes.error ?? "Database update rejected.");
      }

      commit((prev) => ({
        ...prev,
        fleet: prev.fleet.map((v) => (v.id === id ? updated : v)),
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
    [commit, failDb, pushToast, state.fleet]
  );

  const updateVehicleStatus = useCallback(
    async (id: string, status: VehicleStatus): Promise<ActionResult> => {
      const existing = state.fleet.find((v) => v.id === id);
      if (!existing) return { ok: false, error: "Vehicle not found." };
      const updated: Vehicle = {
        ...existing,
        status,
        assignedOrderId:
          status === "Available" || status === "Maintenance" ? null : existing.assignedOrderId,
      };

      const dbRes = await resqDataService.updateFleetVehicle(id, updated);
      if (!dbRes.ok) {
        return failDb(`Failed to update ${id}`, dbRes.error ?? "Database update rejected.");
      }

      commit((prev) => ({
        ...prev,
        fleet: prev.fleet.map((v) => (v.id === id ? updated : v)),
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
    [commit, failDb, pushToast, state.fleet]
  );

  // RELIEF ORDERS
  const createReliefOrder = useCallback(
    async (input: {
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
    }): Promise<ActionResult<ReliefOrder>> => {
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

      const draftOrder: ReliefOrder = {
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

      const orderDbRes = await resqDataService.insertReliefOrder(draftOrder);
      if (!orderDbRes.ok) {
        return failDb("Failed to create relief order", orderDbRes.error ?? "Database write rejected.");
      }
      const savedOrder = orderDbRes.data ?? draftOrder;

      const nextReserved = supply.reservedStock + input.quantity;
      const nextAvail = supply.totalStock - nextReserved;
      const updatedSupply: SupplyItem = {
        ...supply,
        reservedStock: nextReserved,
        availableStock: nextAvail,
        stockStatus: computeStockStatus(nextAvail, supply.minThreshold),
      };
      const invDbRes = await resqDataService.updateInventoryItem(supply.id, updatedSupply);
      if (!invDbRes.ok && invDbRes.error) {
        setSyncError(invDbRes.error);
      }

      if (vehicle) {
        const updatedVeh: Vehicle = {
          ...vehicle,
          status: "Assigned",
          assignedOrderId: savedOrder.id,
        };
        const vehDbRes = await resqDataService.updateFleetVehicle(vehicle.id, updatedVeh);
        if (!vehDbRes.ok && vehDbRes.error) {
          setSyncError(vehDbRes.error);
        }
      }

      commit((prev) => ({
        ...prev,
        inventory: prev.inventory.map((item) => (item.id === supply.id ? updatedSupply : item)),
        fleet: vehicle
          ? prev.fleet.map((v) =>
              v.id === vehicle.id ? { ...v, status: "Assigned" as const, assignedOrderId: savedOrder.id } : v
            )
          : prev.fleet,
        orders: [savedOrder, ...prev.orders],
        notifications: appendNotification(
          prev.notifications,
          `Relief Order ${savedOrder.id} Awaiting Approval`,
          `${input.quantity} ${supply.unit} of ${supply.name} reserved for ${savedOrder.destination}.`,
          "info",
          "/orders",
          savedOrder.id
        ),
        auditLogs: appendAudit(
          prev.auditLogs,
          prev.settings.operatorName,
          "Order",
          `Created Relief Order ${savedOrder.id}`,
          `Reserved ${input.quantity} ${supply.unit} (${supply.name}) for ${incident.id}`
        ),
      }));

      pushToast({
        title: `Relief Order ${savedOrder.id} created`,
        description: `Reserved ${input.quantity} ${supply.unit}. Awaiting human approval.`,
        variant: "success",
      });
      return { ok: true, data: savedOrder };
    },
    [
      commit,
      failDb,
      pushToast,
      state.fleet,
      state.incidents,
      state.inventory,
      state.settings.operatorName,
      state.suppliers,
    ]
  );

  const updatePendingOrder = useCallback(
    async (
      orderId: string,
      patch: { quantity?: number; supplierId?: string | null; destination?: string; priority?: SeverityLevel; notes?: string }
    ): Promise<ActionResult> => {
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

      const updatedOrder: ReliefOrder = {
        ...order,
        destination: patch.destination ?? order.destination,
        priority: patch.priority ?? order.priority,
        notes: patch.notes ?? order.notes,
        supplierId: nextSupplier === undefined ? order.supplierId : nextSupplier?.id ?? null,
        supplierName: nextSupplier === undefined ? order.supplierName : nextSupplier?.name ?? null,
        items: order.items.map((it, idx) => (idx === 0 ? { ...it, quantity: nextQty } : it)),
        updatedAt: now,
        timeline: [
          ...order.timeline,
          {
            status: "Note",
            timestamp: now,
            actor: state.settings.operatorName,
            note: `Edited order details (qty: ${nextQty})`,
          },
        ],
      };

      const orderDbRes = await resqDataService.updateReliefOrder(orderId, updatedOrder);
      if (!orderDbRes.ok) {
        return failDb(`Failed to update ${orderId}`, orderDbRes.error ?? "Database update rejected.");
      }

      if (supply && qtyDelta !== 0) {
        const nextReserved = supply.reservedStock + qtyDelta;
        const nextAvail = supply.totalStock - nextReserved;
        const updatedSupply: SupplyItem = {
          ...supply,
          reservedStock: nextReserved,
          availableStock: nextAvail,
          stockStatus: computeStockStatus(nextAvail, supply.minThreshold),
        };
        await resqDataService.updateInventoryItem(supply.id, updatedSupply);
      }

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
        orders: prev.orders.map((o) => (o.id === orderId ? updatedOrder : o)),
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
    [commit, failDb, pushToast, state.inventory, state.orders, state.settings.operatorName, state.suppliers]
  );

  const approveOrder = useCallback(
    async (orderId: string): Promise<ActionResult> => {
      const order = state.orders.find((o) => o.id === orderId);
      if (!order) return { ok: false, error: "Order not found." };
      if (!["Pending", "Analysing", "Awaiting Approval"].includes(order.status)) {
        return { ok: false, error: `Order in status "${order.status}" cannot be approved.` };
      }
      const now = new Date().toISOString();
      const updatedOrder: ReliefOrder = {
        ...order,
        status: "Approved",
        approvedBy: state.settings.operatorName,
        approvedAt: now,
        updatedAt: now,
        timeline: [
          ...order.timeline,
          {
            status: "Approved",
            timestamp: now,
            actor: state.settings.operatorName,
            note: "Human Duty Officer approval granted",
          },
        ],
      };

      const dbRes = await resqDataService.updateReliefOrder(orderId, updatedOrder);
      if (!dbRes.ok) {
        return failDb(`Failed to approve ${orderId}`, dbRes.error ?? "Database update rejected.");
      }

      commit((prev) => ({
        ...prev,
        orders: prev.orders.map((o) => (o.id === orderId ? updatedOrder : o)),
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
    [commit, failDb, pushToast, state.orders, state.settings.operatorName]
  );

  const rejectOrder = useCallback(
    async (orderId: string, reason = "Rejected by Duty Officer"): Promise<ActionResult> => {
      const order = state.orders.find((o) => o.id === orderId);
      if (!order) return { ok: false, error: "Order not found." };
      if (["Delivered", "Rejected", "Cancelled"].includes(order.status)) {
        return { ok: false, error: `Cannot reject order in status "${order.status}".` };
      }
      const now = new Date().toISOString();
      const updatedOrder: ReliefOrder = {
        ...order,
        status: "Rejected",
        updatedAt: now,
        timeline: [
          ...order.timeline,
          { status: "Rejected", timestamp: now, actor: state.settings.operatorName, note: reason },
        ],
      };

      const dbRes = await resqDataService.updateReliefOrder(orderId, updatedOrder);
      if (!dbRes.ok) {
        return failDb(`Failed to reject ${orderId}`, dbRes.error ?? "Database update rejected.");
      }

      for (const item of state.inventory) {
        const match = order.items.find((it) => it.supplyItemId === item.id);
        if (match) {
          const nextReserved = Math.max(0, item.reservedStock - match.quantity);
          const nextAvail = item.totalStock - nextReserved;
          await resqDataService.updateInventoryItem(item.id, {
            ...item,
            reservedStock: nextReserved,
            availableStock: nextAvail,
            stockStatus: computeStockStatus(nextAvail, item.minThreshold),
          });
        }
      }
      if (order.vehicleId) {
        const veh = state.fleet.find((v) => v.id === order.vehicleId);
        if (veh) {
          await resqDataService.updateFleetVehicle(veh.id, {
            ...veh,
            status: "Available",
            assignedOrderId: null,
          });
        }
      }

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
        orders: prev.orders.map((o) => (o.id === orderId ? updatedOrder : o)),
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
    [commit, failDb, pushToast, state.fleet, state.inventory, state.orders, state.settings.operatorName]
  );

  const assignVehicleToOrder = useCallback(
    async (orderId: string, vehicleId: string): Promise<ActionResult> => {
      const order = state.orders.find((o) => o.id === orderId);
      if (!order) return { ok: false, error: "Order not found." };
      const vehicle = state.fleet.find((v) => v.id === vehicleId);
      if (!vehicle) return { ok: false, error: "Vehicle not found." };
      if (vehicle.status !== "Available" && vehicle.assignedOrderId !== orderId) {
        return { ok: false, error: `Vehicle ${vehicle.callSign} is currently ${vehicle.status}.` };
      }
      const now = new Date().toISOString();
      const updatedOrder: ReliefOrder = {
        ...order,
        vehicleId: vehicle.id,
        vehicleCallSign: vehicle.callSign,
        updatedAt: now,
        timeline: [
          ...order.timeline,
          {
            status: "Note",
            timestamp: now,
            actor: state.settings.operatorName,
            note: `Assigned vehicle ${vehicle.callSign} (${vehicle.type})`,
          },
        ],
      };

      const dbRes = await resqDataService.updateReliefOrder(orderId, updatedOrder);
      if (!dbRes.ok) {
        return failDb("Vehicle assignment failed", dbRes.error ?? "Database update rejected.");
      }

      if (order.vehicleId && order.vehicleId !== vehicleId) {
        const prevVeh = state.fleet.find((v) => v.id === order.vehicleId);
        if (prevVeh) {
          await resqDataService.updateFleetVehicle(prevVeh.id, {
            ...prevVeh,
            status: "Available",
            assignedOrderId: null,
          });
        }
      }
      await resqDataService.updateFleetVehicle(vehicle.id, {
        ...vehicle,
        status: "Assigned",
        assignedOrderId: orderId,
      });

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
        orders: prev.orders.map((o) => (o.id === orderId ? updatedOrder : o)),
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
    [commit, failDb, pushToast, state.fleet, state.orders, state.settings.operatorName]
  );

  const dispatchOrder = useCallback(
    async (orderId: string, vehicleId?: string): Promise<ActionResult> => {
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
      const updatedOrder: ReliefOrder = {
        ...order,
        status: "Dispatched",
        vehicleId: vehicle.id,
        vehicleCallSign: vehicle.callSign,
        updatedAt: now,
        timeline: [
          ...order.timeline,
          {
            status: "Dispatched",
            timestamp: now,
            actor: state.settings.operatorName,
            note: `Dispatched with ${vehicle.callSign}`,
          },
        ],
      };

      const dbRes = await resqDataService.updateReliefOrder(orderId, updatedOrder);
      if (!dbRes.ok) {
        return failDb(`Dispatch failed for ${orderId}`, dbRes.error ?? "Database update rejected.");
      }

      await resqDataService.updateFleetVehicle(vehicle.id, {
        ...vehicle,
        status: "Assigned",
        assignedOrderId: orderId,
      });

      commit((prev) => ({
        ...prev,
        fleet: prev.fleet.map((v) =>
          v.id === vehicle.id ? { ...v, status: "Assigned", assignedOrderId: orderId } : v
        ),
        orders: prev.orders.map((o) => (o.id === orderId ? updatedOrder : o)),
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
    [commit, failDb, pushToast, state.fleet, state.orders, state.settings.operatorName]
  );

  const updateOrderDeliveryStatus = useCallback(
    async (orderId: string, nextStatus: "In Transit" | "Delivered"): Promise<ActionResult> => {
      const order = state.orders.find((o) => o.id === orderId);
      if (!order) return { ok: false, error: "Order not found." };

      if (nextStatus === "In Transit" && order.status !== "Dispatched") {
        return { ok: false, error: "Order must be Dispatched before marking In Transit." };
      }
      if (nextStatus === "Delivered" && !["Dispatched", "In Transit"].includes(order.status)) {
        return { ok: false, error: "Order must be Dispatched or In Transit before marking Delivered." };
      }

      const now = new Date().toISOString();
      const updatedOrder: ReliefOrder = {
        ...order,
        status: nextStatus,
        updatedAt: now,
        timeline: [
          ...order.timeline,
          {
            status: nextStatus,
            timestamp: now,
            actor: state.settings.operatorName,
            note:
              nextStatus === "In Transit"
                ? `${order.vehicleCallSign ?? "Convoy"} en route to ${order.destination}`
                : `Delivery confirmed at ${order.destination}`,
          },
        ],
      };

      const dbRes = await resqDataService.updateReliefOrder(orderId, updatedOrder);
      if (!dbRes.ok) {
        return failDb(`Status update failed for ${orderId}`, dbRes.error ?? "Database update rejected.");
      }

      if (nextStatus === "Delivered") {
        for (const item of state.inventory) {
          const match = order.items.find((it) => it.supplyItemId === item.id);
          if (match) {
            const nextTotal = Math.max(0, item.totalStock - match.quantity);
            const nextReserved = Math.max(0, item.reservedStock - match.quantity);
            const nextAvail = Math.max(0, nextTotal - nextReserved);
            await resqDataService.updateInventoryItem(item.id, {
              ...item,
              totalStock: nextTotal,
              reservedStock: nextReserved,
              availableStock: nextAvail,
              stockStatus: computeStockStatus(nextAvail, item.minThreshold),
            });
          }
        }
      }

      if (order.vehicleId) {
        const veh = state.fleet.find((v) => v.id === order.vehicleId);
        if (veh) {
          await resqDataService.updateFleetVehicle(
            veh.id,
            nextStatus === "In Transit"
              ? { ...veh, status: "In Transit" }
              : { ...veh, status: "Available", assignedOrderId: null, currentLocation: order.destination }
          );
        }
      }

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
          orders: prev.orders.map((o) => (o.id === orderId ? updatedOrder : o)),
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
    [commit, failDb, pushToast, state.fleet, state.inventory, state.orders, state.settings.operatorName]
  );

  const cancelOrder = useCallback(
    async (orderId: string, reason = "Cancelled by operator"): Promise<ActionResult> => {
      const order = state.orders.find((o) => o.id === orderId);
      if (!order) return { ok: false, error: "Order not found." };
      if (["Delivered", "Cancelled", "Rejected"].includes(order.status)) {
        return { ok: false, error: `Order in status "${order.status}" cannot be cancelled.` };
      }

      const now = new Date().toISOString();
      const updatedOrder: ReliefOrder = {
        ...order,
        status: "Cancelled",
        updatedAt: now,
        timeline: [
          ...order.timeline,
          { status: "Cancelled", timestamp: now, actor: state.settings.operatorName, note: reason },
        ],
      };

      const dbRes = await resqDataService.updateReliefOrder(orderId, updatedOrder);
      if (!dbRes.ok) {
        return failDb(`Failed to cancel ${orderId}`, dbRes.error ?? "Database update rejected.");
      }

      for (const item of state.inventory) {
        const match = order.items.find((it) => it.supplyItemId === item.id);
        if (match) {
          const nextReserved = Math.max(0, item.reservedStock - match.quantity);
          const nextAvail = item.totalStock - nextReserved;
          await resqDataService.updateInventoryItem(item.id, {
            ...item,
            reservedStock: nextReserved,
            availableStock: nextAvail,
            stockStatus: computeStockStatus(nextAvail, item.minThreshold),
          });
        }
      }
      if (order.vehicleId) {
        const veh = state.fleet.find((v) => v.id === order.vehicleId);
        if (veh) {
          await resqDataService.updateFleetVehicle(veh.id, {
            ...veh,
            status: "Available",
            assignedOrderId: null,
          });
        }
      }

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
        orders: prev.orders.map((o) => (o.id === orderId ? updatedOrder : o)),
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
    [commit, failDb, pushToast, state.fleet, state.inventory, state.orders, state.settings.operatorName]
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
    async (swarmId: string): Promise<ActionResult<ReliefOrder>> => {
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

      const res = await createReliefOrder({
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
    const fresh = resqDataService.resetLocalState();
    setState(fresh);
    if (dataMode === "supabase") {
      void refreshFromSupabase();
    } else {
      pushToast({
        title: "Demo data reset",
        description: "Restored original seeded dataset (12 emergencies, 8,450 units, 28 vehicles).",
        variant: "info",
      });
    }
  }, [dataMode, pushToast, refreshFromSupabase]);

  return (
    <ResqContext.Provider
      value={{
        state,
        hydrated,
        loading,
        syncError,
        dataMode,
        tableStatuses,
        clearSyncError,
        refreshFromSupabase,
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
