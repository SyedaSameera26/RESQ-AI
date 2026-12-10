"use client";

import React, { useState } from "react";
import { RotateCcw, Save, ShieldAlert } from "lucide-react";
import { useResq } from "@/context/ResqContext";
import { resqDataService } from "@/services/dataService";
import { Card, ConfirmDialog, PageHeader } from "@/components/ui/Primitives";

export default function SettingsPage() {
  const { state, updateSettings, resetDemoData } = useResq();
  const [form, setForm] = useState(state.settings);
  const [confirmReset, setConfirmReset] = useState(false);

  const integrationStatus = resqDataService.getIntegrationStatus();

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings(form);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        subtitle="Manage operator profile, demo persistence, integration status, and platform metadata."
        badge="Demo Configuration"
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

        {/* Demo Data Reset & Integration Overview */}
        <div className="space-y-5">
          <Card className="p-5 border-rose-500/30">
            <h2 className="text-sm font-semibold text-white">Demo Environment & Reset</h2>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              Changes made during your demonstration are persisted locally in{" "}
              <code className="text-cyan-300">localStorage</code>. Resetting restores the original
              seeded dataset (12 Active Emergencies, 3 Critical, 8,450 Available Units, 28 Active Vehicles,
              9 Pending Orders, 46 Completed Deliveries).
            </p>
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Demo Data
            </button>
          </Card>

          <Card className="p-5">
            <h2 className="text-sm font-semibold text-white mb-3">
              Integration Architecture Overview
            </h2>
            <div className="space-y-2 text-xs">
              <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 flex justify-between">
                <span className="text-slate-300">Data Persistence Service</span>
                <span className="text-cyan-300 font-mono">LocalStorage Demo Mode</span>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 flex justify-between">
                <span className="text-slate-300">Firebase / Firestore</span>
                <span className="text-amber-300 font-mono">
                  {integrationStatus.firebaseConfigured ? "Env Configured" : "Simulated Demo Fallback"}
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
              Built as an end-to-end disaster relief & supply chain coordination swarm demonstration
              keeping human Duty Officers in command of every dispatch decision.
            </p>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        onConfirm={resetDemoData}
        title="Reset Demo Data"
        message="This will clear all local changes and restore the original seeded RESQ AI operational dataset. Continue?"
        confirmLabel="Restore Seed Data"
        danger
      />
    </div>
  );
}
