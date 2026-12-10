import { createSeedState } from "@/data/seed";
import {
  classifySupabaseError,
  getSupabaseClient,
  isSupabaseConfigured,
  SUPABASE_TABLES,
  SupabaseTableName,
  TableHealthStatus,
  testSupabaseConnection,
} from "@/lib/supabase";
import {
  fromDbEmergency,
  fromDbFleet,
  fromDbInventory,
  fromDbReliefOrder,
  fromDbSupplier,
  toDbEmergency,
  toDbFleet,
  toDbInventory,
  toDbReliefOrder,
  toDbSupplier,
} from "@/lib/supabaseMappers";
import {
  Incident,
  ReliefOrder,
  ResqStoreState,
  Supplier,
  SupplyItem,
  Vehicle,
} from "@/types/resq";

const STORAGE_KEY = "resq_ai_demo_state_v1";

export interface DataLoadReport {
  state: ResqStoreState;
  mode: "supabase" | "demo_local";
  tableStatuses: TableHealthStatus[];
  errors: string[];
}

export interface DbMutationResult<T = undefined> {
  ok: boolean;
  data?: T;
  error?: string;
}

class HybridResqDataService {
  private knownColumns: Partial<Record<SupabaseTableName, Set<string>>> = {};

  loadLocalState(): ResqStoreState {
    if (typeof window === "undefined") {
      return createSeedState();
    }
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const seed = createSeedState();
        this.saveLocalState(seed);
        return seed;
      }
      const parsed = JSON.parse(raw) as Partial<ResqStoreState>;
      const fallback = createSeedState();
      return {
        incidents: Array.isArray(parsed.incidents) ? parsed.incidents : fallback.incidents,
        weather: Array.isArray(parsed.weather) ? parsed.weather : fallback.weather,
        inventory: Array.isArray(parsed.inventory) ? parsed.inventory : fallback.inventory,
        suppliers: Array.isArray(parsed.suppliers) ? parsed.suppliers : fallback.suppliers,
        fleet: Array.isArray(parsed.fleet) ? parsed.fleet : fallback.fleet,
        orders: Array.isArray(parsed.orders) ? parsed.orders : fallback.orders,
        swarmHistory: Array.isArray(parsed.swarmHistory) ? parsed.swarmHistory : fallback.swarmHistory,
        notifications: Array.isArray(parsed.notifications) ? parsed.notifications : fallback.notifications,
        auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : fallback.auditLogs,
        settings: parsed.settings ? { ...fallback.settings, ...parsed.settings } : fallback.settings,
      };
    } catch {
      const seed = createSeedState();
      this.saveLocalState(seed);
      return seed;
    }
  }

  saveLocalState(state: ResqStoreState): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }

  resetLocalState(): ResqStoreState {
    const seed = createSeedState();
    this.saveLocalState(seed);
    return seed;
  }

  private recordColumns(table: SupabaseTableName, rows: Record<string, unknown>[]) {
    if (rows.length > 0) {
      this.knownColumns[table] = new Set(Object.keys(rows[0]));
    }
  }

  private filterToKnownColumns(
    table: SupabaseTableName,
    payload: Record<string, unknown>
  ): Record<string, unknown> {
    const cols = this.knownColumns[table];
    if (!cols || cols.size === 0) return payload;
    const filtered: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(payload)) {
      if (cols.has(k)) {
        filtered[k] = v;
      }
    }
    return Object.keys(filtered).length > 0 ? filtered : payload;
  }

  async loadInitialData(): Promise<DataLoadReport> {
    const local = this.loadLocalState();
    const client = getSupabaseClient();

    if (!client) {
      const diag = await testSupabaseConnection();
      return {
        state: local,
        mode: "demo_local",
        tableStatuses: diag.tables,
        errors: [],
      };
    }

    const errors: string[] = [];
    const tableStatuses: TableHealthStatus[] = [];

    const [emRes, invRes, supRes, fltRes, ordRes] = await Promise.all([
      client.from(SUPABASE_TABLES.emergencies).select("*"),
      client.from(SUPABASE_TABLES.inventory).select("*"),
      client.from(SUPABASE_TABLES.suppliers).select("*"),
      client.from(SUPABASE_TABLES.fleet).select("*"),
      client.from(SUPABASE_TABLES.reliefOrders).select("*"),
    ]);

    let incidents = local.incidents;
    if (emRes.error) {
      const c = classifySupabaseError(emRes.error, SUPABASE_TABLES.emergencies);
      tableStatuses.push({ table: SUPABASE_TABLES.emergencies, ...c, rowCount: 0 });
      errors.push(c.message);
    } else if (emRes.data && emRes.data.length > 0) {
      this.recordColumns(SUPABASE_TABLES.emergencies, emRes.data);
      incidents = emRes.data.map((r, i) => fromDbEmergency(r, i));
      tableStatuses.push({
        table: SUPABASE_TABLES.emergencies,
        status: "connected",
        rowCount: emRes.data.length,
        message: `Loaded ${emRes.data.length} emergencies from Supabase`,
      });
    } else {
      tableStatuses.push({
        table: SUPABASE_TABLES.emergencies,
        status: "empty_fallback",
        rowCount: 0,
        message: "Table emergencies returned 0 rows (using seed fallback).",
        policyHint: "Verify RLS SELECT policy or seed rows in public.emergencies.",
      });
    }

    let inventory = local.inventory;
    if (invRes.error) {
      const c = classifySupabaseError(invRes.error, SUPABASE_TABLES.inventory);
      tableStatuses.push({ table: SUPABASE_TABLES.inventory, ...c, rowCount: 0 });
      errors.push(c.message);
    } else if (invRes.data && invRes.data.length > 0) {
      this.recordColumns(SUPABASE_TABLES.inventory, invRes.data);
      inventory = invRes.data.map((r, i) => fromDbInventory(r, i));
      tableStatuses.push({
        table: SUPABASE_TABLES.inventory,
        status: "connected",
        rowCount: invRes.data.length,
        message: `Loaded ${invRes.data.length} inventory SKUs from Supabase`,
      });
    } else {
      tableStatuses.push({
        table: SUPABASE_TABLES.inventory,
        status: "empty_fallback",
        rowCount: 0,
        message: "Table inventory returned 0 rows (using seed fallback).",
        policyHint: "Verify RLS SELECT policy or seed rows in public.inventory.",
      });
    }

    let suppliers = local.suppliers;
    if (supRes.error) {
      const c = classifySupabaseError(supRes.error, SUPABASE_TABLES.suppliers);
      tableStatuses.push({ table: SUPABASE_TABLES.suppliers, ...c, rowCount: 0 });
      errors.push(c.message);
    } else if (supRes.data && supRes.data.length > 0) {
      this.recordColumns(SUPABASE_TABLES.suppliers, supRes.data);
      suppliers = supRes.data.map((r, i) => fromDbSupplier(r, i));
      tableStatuses.push({
        table: SUPABASE_TABLES.suppliers,
        status: "connected",
        rowCount: supRes.data.length,
        message: `Loaded ${supRes.data.length} suppliers from Supabase`,
      });
    } else {
      tableStatuses.push({
        table: SUPABASE_TABLES.suppliers,
        status: "empty_fallback",
        rowCount: 0,
        message: "Table suppliers returned 0 rows (using seed fallback).",
        policyHint: "Verify RLS SELECT policy or seed rows in public.suppliers.",
      });
    }

    let fleet = local.fleet;
    if (fltRes.error) {
      const c = classifySupabaseError(fltRes.error, SUPABASE_TABLES.fleet);
      tableStatuses.push({ table: SUPABASE_TABLES.fleet, ...c, rowCount: 0 });
      errors.push(c.message);
    } else if (fltRes.data && fltRes.data.length > 0) {
      this.recordColumns(SUPABASE_TABLES.fleet, fltRes.data);
      fleet = fltRes.data.map((r, i) => fromDbFleet(r, i));
      tableStatuses.push({
        table: SUPABASE_TABLES.fleet,
        status: "connected",
        rowCount: fltRes.data.length,
        message: `Loaded ${fltRes.data.length} fleet vehicles from Supabase`,
      });
    } else {
      tableStatuses.push({
        table: SUPABASE_TABLES.fleet,
        status: "empty_fallback",
        rowCount: 0,
        message: "Table fleet returned 0 rows (using seed fallback).",
        policyHint: "Verify RLS SELECT policy or seed rows in public.fleet.",
      });
    }

    let orders = local.orders;
    if (ordRes.error) {
      const c = classifySupabaseError(ordRes.error, SUPABASE_TABLES.reliefOrders);
      tableStatuses.push({ table: SUPABASE_TABLES.reliefOrders, ...c, rowCount: 0 });
      errors.push(c.message);
    } else if (ordRes.data && ordRes.data.length > 0) {
      this.recordColumns(SUPABASE_TABLES.reliefOrders, ordRes.data);
      orders = ordRes.data.map((r, i) => fromDbReliefOrder(r, i));
      tableStatuses.push({
        table: SUPABASE_TABLES.reliefOrders,
        status: "connected",
        rowCount: ordRes.data.length,
        message: `Loaded ${ordRes.data.length} relief orders from Supabase`,
      });
    } else {
      tableStatuses.push({
        table: SUPABASE_TABLES.reliefOrders,
        status: "empty_fallback",
        rowCount: 0,
        message: "Table relief_orders returned 0 rows (using seed fallback).",
        policyHint: "Verify RLS SELECT policy or seed rows in public.relief_orders.",
      });
    }

    const nextState: ResqStoreState = {
      ...local,
      incidents,
      inventory,
      suppliers,
      fleet,
      orders,
    };

    return {
      state: nextState,
      mode: "supabase",
      tableStatuses,
      errors,
    };
  }

  // Real Supabase CRUD operations (no-op success in demo_local mode since state saves to localStorage)
  async insertEmergency(inc: Incident): Promise<DbMutationResult<Incident>> {
    const client = getSupabaseClient();
    if (!client) return { ok: true, data: inc };
    const payload = this.filterToKnownColumns(SUPABASE_TABLES.emergencies, toDbEmergency(inc));
    const { data, error } = await client
      .from(SUPABASE_TABLES.emergencies)
      .insert(payload)
      .select()
      .maybeSingle();
    if (error) {
      return { ok: false, error: classifySupabaseError(error, SUPABASE_TABLES.emergencies).message };
    }
    return { ok: true, data: data ? fromDbEmergency(data) : inc };
  }

  async updateEmergency(id: string, inc: Incident): Promise<DbMutationResult> {
    const client = getSupabaseClient();
    if (!client) return { ok: true };
    const payload = this.filterToKnownColumns(SUPABASE_TABLES.emergencies, toDbEmergency(inc));
    delete payload.id;
    const { error } = await client.from(SUPABASE_TABLES.emergencies).update(payload).eq("id", id);
    if (error) {
      return { ok: false, error: classifySupabaseError(error, SUPABASE_TABLES.emergencies).message };
    }
    return { ok: true };
  }

  async deleteEmergency(id: string): Promise<DbMutationResult> {
    const client = getSupabaseClient();
    if (!client) return { ok: true };
    const { error } = await client.from(SUPABASE_TABLES.emergencies).delete().eq("id", id);
    if (error) {
      return { ok: false, error: classifySupabaseError(error, SUPABASE_TABLES.emergencies).message };
    }
    return { ok: true };
  }

  async insertInventoryItem(item: SupplyItem): Promise<DbMutationResult<SupplyItem>> {
    const client = getSupabaseClient();
    if (!client) return { ok: true, data: item };
    const payload = this.filterToKnownColumns(SUPABASE_TABLES.inventory, toDbInventory(item));
    const { data, error } = await client
      .from(SUPABASE_TABLES.inventory)
      .insert(payload)
      .select()
      .maybeSingle();
    if (error) {
      return { ok: false, error: classifySupabaseError(error, SUPABASE_TABLES.inventory).message };
    }
    return { ok: true, data: data ? fromDbInventory(data) : item };
  }

  async updateInventoryItem(id: string, item: SupplyItem): Promise<DbMutationResult> {
    const client = getSupabaseClient();
    if (!client) return { ok: true };
    const payload = this.filterToKnownColumns(SUPABASE_TABLES.inventory, toDbInventory(item));
    delete payload.id;
    const { error } = await client.from(SUPABASE_TABLES.inventory).update(payload).eq("id", id);
    if (error) {
      return { ok: false, error: classifySupabaseError(error, SUPABASE_TABLES.inventory).message };
    }
    return { ok: true };
  }

  async deleteInventoryItem(id: string): Promise<DbMutationResult> {
    const client = getSupabaseClient();
    if (!client) return { ok: true };
    const { error } = await client.from(SUPABASE_TABLES.inventory).delete().eq("id", id);
    if (error) {
      return { ok: false, error: classifySupabaseError(error, SUPABASE_TABLES.inventory).message };
    }
    return { ok: true };
  }

  async insertSupplier(sup: Supplier): Promise<DbMutationResult<Supplier>> {
    const client = getSupabaseClient();
    if (!client) return { ok: true, data: sup };
    const payload = this.filterToKnownColumns(SUPABASE_TABLES.suppliers, toDbSupplier(sup));
    const { data, error } = await client
      .from(SUPABASE_TABLES.suppliers)
      .insert(payload)
      .select()
      .maybeSingle();
    if (error) {
      return { ok: false, error: classifySupabaseError(error, SUPABASE_TABLES.suppliers).message };
    }
    return { ok: true, data: data ? fromDbSupplier(data) : sup };
  }

  async updateSupplier(id: string, sup: Supplier): Promise<DbMutationResult> {
    const client = getSupabaseClient();
    if (!client) return { ok: true };
    const payload = this.filterToKnownColumns(SUPABASE_TABLES.suppliers, toDbSupplier(sup));
    delete payload.id;
    const { error } = await client.from(SUPABASE_TABLES.suppliers).update(payload).eq("id", id);
    if (error) {
      return { ok: false, error: classifySupabaseError(error, SUPABASE_TABLES.suppliers).message };
    }
    return { ok: true };
  }

  async deleteSupplier(id: string): Promise<DbMutationResult> {
    const client = getSupabaseClient();
    if (!client) return { ok: true };
    const { error } = await client.from(SUPABASE_TABLES.suppliers).delete().eq("id", id);
    if (error) {
      return { ok: false, error: classifySupabaseError(error, SUPABASE_TABLES.suppliers).message };
    }
    return { ok: true };
  }

  async insertFleetVehicle(veh: Vehicle): Promise<DbMutationResult<Vehicle>> {
    const client = getSupabaseClient();
    if (!client) return { ok: true, data: veh };
    const payload = this.filterToKnownColumns(SUPABASE_TABLES.fleet, toDbFleet(veh));
    const { data, error } = await client
      .from(SUPABASE_TABLES.fleet)
      .insert(payload)
      .select()
      .maybeSingle();
    if (error) {
      return { ok: false, error: classifySupabaseError(error, SUPABASE_TABLES.fleet).message };
    }
    return { ok: true, data: data ? fromDbFleet(data) : veh };
  }

  async updateFleetVehicle(id: string, veh: Vehicle): Promise<DbMutationResult> {
    const client = getSupabaseClient();
    if (!client) return { ok: true };
    const payload = this.filterToKnownColumns(SUPABASE_TABLES.fleet, toDbFleet(veh));
    delete payload.id;
    const { error } = await client.from(SUPABASE_TABLES.fleet).update(payload).eq("id", id);
    if (error) {
      return { ok: false, error: classifySupabaseError(error, SUPABASE_TABLES.fleet).message };
    }
    return { ok: true };
  }

  async insertReliefOrder(order: ReliefOrder): Promise<DbMutationResult<ReliefOrder>> {
    const client = getSupabaseClient();
    if (!client) return { ok: true, data: order };
    const payload = this.filterToKnownColumns(SUPABASE_TABLES.reliefOrders, toDbReliefOrder(order));
    const { data, error } = await client
      .from(SUPABASE_TABLES.reliefOrders)
      .insert(payload)
      .select()
      .maybeSingle();
    if (error) {
      return { ok: false, error: classifySupabaseError(error, SUPABASE_TABLES.reliefOrders).message };
    }
    return { ok: true, data: data ? fromDbReliefOrder(data) : order };
  }

  async updateReliefOrder(id: string, order: ReliefOrder): Promise<DbMutationResult> {
    const client = getSupabaseClient();
    if (!client) return { ok: true };
    const payload = this.filterToKnownColumns(SUPABASE_TABLES.reliefOrders, toDbReliefOrder(order));
    delete payload.id;
    const { error } = await client.from(SUPABASE_TABLES.reliefOrders).update(payload).eq("id", id);
    if (error) {
      return { ok: false, error: classifySupabaseError(error, SUPABASE_TABLES.reliefOrders).message };
    }
    return { ok: true };
  }

  async testConnection() {
    return testSupabaseConnection();
  }

  getIntegrationStatus() {
    return {
      mode: isSupabaseConfigured() ? ("SUPABASE_CONNECTED" as const) : ("DEMO_LOCAL_STORAGE" as const),
      supabaseConfigured: isSupabaseConfigured(),
      supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
      geminiConfigured: false,
      openMeteoUrl:
        process.env.NEXT_PUBLIC_OPEN_METEO_URL || "https://api.open-meteo.com/v1/forecast",
      googleMapsConfigured: Boolean(process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY),
    };
  }
}

export const resqDataService = new HybridResqDataService();
