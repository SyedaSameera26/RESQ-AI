"use client";

import React, { useState } from "react";
import { Database, RefreshCw, RotateCcw, Save, ShieldAlert } from "lucide-react";
import { useResq } from "@/context/ResqContext";
import { TableHealthStatus } from "@/lib/supabase";
import { resqDataService } from "@/services/dataService";
import { Card, ConfirmDialog, PageHeader, StatusBadge } from "@/components/ui/Primitives";

export default function SettingsPage() {
  const {
    state,
    dataMode,
    tableStatuses,
    loading,
    refreshFromSupabase,
    updateSettings,
    resetDemoData,
    pushToast,
  } = useResq();
  const [form, setForm] = useState(state.settings);
  const [confirmReset, setConfirmReset] = useState(false);
  const [testingDb, setTestingDb] = useState(false);
  const [diagResults, setDiagResults] = useState<TableHealthStatus[]>(tableStatuses);
  const [diagCheckedAt, setDiagCheckedAt] = useState<string | null>(null);

  const integrationStatus = resqDataService.getIntegrationStatus();

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings(form);
  };

  const handleTestConnection = async () => {
    setTestingDb(true);
    try {
      const report = await resqDataService.testConnection();
      setDiagResults(report.tables);
      setDiagCheckedAt(report.checkedAt);
      pushToast({
        title: report.configured
          ? report.reachable
            ? "Supabase connection probe completed"
            : "Supabase unreachable"
          : "Supabase env vars not configured locally",
        description: report.configured
          ? "Review per-table status and RLS diagnostics below."
          : "Using localStorage + seed fallback until NEXT_PUBLIC_SUPABASE_URL & ANON_KEY are set.",
        variant: report.configured && report.reachable ? "info" : "warning",
      });
    } finally {
      setTestingDb(false);
    }
  };

  const shownTables = diagResults.length > 0 ? diagResults : tableStatuses;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        subtitle="Manage operator profile, Supabase database diagnostics, persistence fallback, and platform metadata."
        badge={dataMode === "supabase" ? "Supabase Mode" : "Demo Fallback Mode"}
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Operator Profile & Preferences */}
        <Card className="p-5">
          <h2 className="text-sm font-semibold text-white mb-4">Operator Profile & Preferences</h2>
          <form onSubmit={handleSave} className="space-y-4 text-xs">
            <div>
              <label className="block text-slate-300 mb-1">Operator Name</label>
              <input
                type="text"
                required
                value={form.operatorName}
                onChange={(e) => setForm({ ...form, operatorName: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Role / Call Sign</label>
              <input
                type="text"
                required
                value={form.operatorRole}
                onChange={(e) => setForm({ ...form, operatorRole: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Organization</label>
              <input
                type="text"
                required
                value={form.organization}
                onChange={(e) => setForm({ ...form, organization: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
              />
            </div>
            <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={form.lowStockAlertsEnabled}
                onChange={(e) => setForm({ ...form, lowStockAlertsEnabled: e.target.checked })}
                className="accent-cyan-400"
              />
              Enable low-stock inventory alerts
            </label>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold"
            >
              <Save className="w-3.5 h-3.5" />
              Save Preferences
            </button>
          </form>
        </Card>

        {/* Supabase Diagnostics & Integration Overview */}
        <div className="space-y-5">
          <Card className="p-5 border-cyan-500/30">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-cyan-400" />
                <h2 className="text-sm font-semibold text-white">
                  Supabase Database Diagnostics
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={testingDb}
                  onClick={handleTestConnection}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/40 text-cyan-200 text-xs font-medium disabled:opacity-60"
                >
                  <Database className="w-3.5 h-3.5" />
                  {testingDb ? "Testing..." : "Test Connection"}
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => void refreshFromSupabase()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
                  Sync Now
                </button>
              </div>
            </div>

            <div className="text-xs text-slate-400 mb-3">
              Project URL:{" "}
              <code className="text-cyan-300">
                {integrationStatus.supabaseUrl || "Not set in local environment"}
              </code>
              {diagCheckedAt && (
                <span className="ml-2 text-[11px] text-slate-500">
                  (Checked {new Date(diagCheckedAt).toLocaleTimeString()})
                </span>
              )}
            </div>

            <div className="space-y-2 text-xs">
              {shownTables.map((t) => (
                <div
                  key={t.table}
                  className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-slate-100">{t.table}</span>
                    <StatusBadge
                      value={
                        t.status === "connected"
                          ? "Optimal"
                          : t.status === "rls_blocked" || t.status === "missing_table"
                            ? "Warning"
                            : "Pending"
                      }
                    />
                  </div>
                  <div className="text-[11px] text-slate-400">{t.message}</div>
                  {t.policyHint && (
                    <div className="text-[11px] text-amber-300">{t.policyHint}</div>
                  )}
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5 border-rose-500/30">
            <h2 className="text-sm font-semibold text-white">Local Cache & Demo Reset</h2>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              When Supabase is unavailable or tables are empty, RESQ AI safely falls back to{" "}
              <code className="text-cyan-300">localStorage</code> seeded data. Resetting restores the
              original seeded fallback cache and re-syncs if Supabase is connected.
            </p>
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Demo Fallback Data
            </button>
          </Card>

          <Card className="p-5">
            <h2 className="text-sm font-semibold text-white mb-3">
              Integration Architecture Overview
            </h2>
            <div className="space-y-2 text-xs">
              <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 flex justify-between">
                <span className="text-slate-300">Supabase Postgres (5 tables)</span>
                <span className="text-cyan-300 font-mono">
                  {integrationStatus.supabaseConfigured ? "Env Configured" : "Fallback to LocalStorage"}
                </span>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 flex justify-between">
                <span className="text-slate-300">Gemini API (Swarm & Copilot)</span>
                <span className="text-amber-300 font-mono">Rules-Based Demo Mode</span>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 flex justify-between">
                <span className="text-slate-300">Open-Meteo Weather Adapter</span>
                <span className="text-amber-300 font-mono">Simulated Telemetry</span>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 flex justify-between">
                <span className="text-slate-300">Google Maps Platform</span>
                <span className="text-amber-300 font-mono">
                  {integrationStatus.googleMapsConfigured ? "Key Configured" : "Schematic SVG Map"}
                </span>
              </div>
            </div>
          </Card>

          <Card className="p-5">
            <div className="flex items-center gap-2.5">
              <ShieldAlert className="w-5 h-5 text-cyan-400" />
              <div>
                <h2 className="text-sm font-semibold text-white">About RESQ AI</h2>
                <p className="text-xs text-cyan-300">
                  Intelligent Coordination. Faster Relief. Better Outcomes.
                </p>
              </div>
            </div>
            <p className="text-xs text-slate-400 mt-2 leading-relaxed">
              Built as an end-to-end disaster relief & supply chain coordination swarm keeping human
              Duty Officers in command of every dispatch decision.
            </p>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={resetDemoData}
        title="Reset Local Demo Cache"
        message="This will restore the original seeded fallback dataset in localStorage and re-sync with Supabase if configured. Continue?"
        confirmLabel="Restore Fallback Data"
        danger
      />
    </div>
  );
}
