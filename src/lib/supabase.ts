import { createClient, PostgrestError, SupabaseClient } from "@supabase/supabase-js";

export const SUPABASE_TABLES = {
  emergencies: "emergencies",
  inventory: "inventory",
  reliefOrders: "relief_orders",
  suppliers: "suppliers",
  fleet: "fleet",
} as const;

export type SupabaseTableKey = keyof typeof SUPABASE_TABLES;
export type SupabaseTableName = (typeof SUPABASE_TABLES)[SupabaseTableKey];

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

export function isSupabaseConfigured(): boolean {
  return Boolean(supabaseUrl && supabaseAnonKey);
}

export function getSupabaseUrlDisplay(): string {
  return supabaseUrl || "Not configured (NEXT_PUBLIC_SUPABASE_URL)";
}

let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured()) return null;
  if (!cachedClient) {
    cachedClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
    });
  }
  return cachedClient;
}

export const supabase = getSupabaseClient();

export interface TableHealthStatus {
  table: SupabaseTableName;
  status: "connected" | "empty_fallback" | "rls_blocked" | "missing_table" | "schema_error" | "not_configured" | "error";
  rowCount: number;
  message: string;
  policyHint?: string;
}

export function classifySupabaseError(
  error: PostgrestError | { message: string; code?: string; status?: number } | null | undefined,
  table: string
): {
  status: TableHealthStatus["status"];
  message: string;
  policyHint?: string;
} {
  if (!error) {
    return { status: "connected", message: "Connected" };
  }

  const code = error.code ?? "";
  const msg = error.message ?? "Unknown Supabase error";
  const lower = msg.toLowerCase();

  if (
    code === "42501" ||
    code === "PGRST301" ||
    lower.includes("row-level security") ||
    lower.includes("permission denied") ||
    lower.includes("jwt")
  ) {
    return {
      status: "rls_blocked",
      message: `RLS policy blocked access to "${table}": ${msg}`,
      policyHint: `Add an authenticated/scoped RLS SELECT/INSERT/UPDATE policy on public.${table} for the active role.`,
    };
  }

  if (code === "42P01" || code === "PGRST205" || lower.includes("does not exist")) {
    return {
      status: "missing_table",
      message: `Table "${table}" not found in Supabase schema: ${msg}`,
      policyHint: `Verify table name "public.${table}" exists and is exposed to the API schema.`,
    };
  }

  if (code === "PGRST204" || lower.includes("column")) {
    return {
      status: "schema_error",
      message: `Schema column mismatch on "${table}": ${msg}`,
      policyHint: `Verify column names in "public.${table}" match expected snake_case or camelCase fields.`,
    };
  }

  return {
    status: "error",
    message: `Supabase error on "${table}": ${msg}`,
  };
}

export async function testSupabaseConnection(): Promise<{
  configured: boolean;
  reachable: boolean;
  tables: TableHealthStatus[];
  checkedAt: string;
}> {
  const checkedAt = new Date().toISOString();
  const client = getSupabaseClient();
  const tableList = Object.values(SUPABASE_TABLES);

  if (!client) {
    return {
      configured: false,
      reachable: false,
      checkedAt,
      tables: tableList.map((table) => ({
        table,
        status: "not_configured",
        rowCount: 0,
        message: "NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY is not set in this environment.",
      })),
    };
  }

  const results = await Promise.all(
    tableList.map(async (table): Promise<TableHealthStatus> => {
      try {
        const { count, error } = await client
          .from(table)
          .select("*", { count: "exact", head: true });

        if (error) {
          const classified = classifySupabaseError(error, table);
          return {
            table,
            status: classified.status,
            rowCount: 0,
            message: classified.message,
            policyHint: classified.policyHint,
          };
        }

        const total = count ?? 0;
        if (total === 0) {
          return {
            table,
            status: "empty_fallback",
            rowCount: 0,
            message: `Table "${table}" is reachable (0 rows visible — check RLS SELECT policy or table seed; using seed fallback).`,
            policyHint: `If rows exist in Supabase Studio, ensure an RLS SELECT policy permits reading "${table}".`,
          };
        }

        return {
          table,
          status: "connected",
          rowCount: total,
          message: `Connected (${total} rows)`,
        };
      } catch (err) {
        return {
          table,
          status: "error",
          rowCount: 0,
          message: err instanceof Error ? err.message : "Network request failed",
        };
      }
    })
  );

  const reachable = results.some(
    (r) => r.status === "connected" || r.status === "empty_fallback" || r.status === "rls_blocked"
  );

  return {
    configured: true,
    reachable,
    tables: results,
    checkedAt,
  };
}
