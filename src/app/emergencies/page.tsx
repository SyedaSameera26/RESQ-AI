"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertOctagon,
  ArrowUpDown,
  Cpu,
  Edit3,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { useResq } from "@/context/ResqContext";
import { incidentSchema } from "@/lib/validation";
import {
  Incident,
  IncidentCategory,
  IncidentStatus,
  SeverityLevel,
  SupplyCategory,
  WeatherRiskLevel,
} from "@/types/resq";
import {
  Card,
  ConfirmDialog,
  Drawer,
  EmptyState,
  Modal,
  PageHeader,
  StatusBadge,
} from "@/components/ui/Primitives";

const CATEGORIES: IncidentCategory[] = [
  "Flood",
  "Landslide",
  "Severe Rainfall",
  "Supply Disruption",
  "Infrastructure",
  "Medical Emergency",
];

const SEVERITIES: SeverityLevel[] = ["Critical", "High", "Medium", "Low"];
const STATUSES: IncidentStatus[] = [
  "Reported",
  "Assessing",
  "Active",
  "Responding",
  "Contained",
  "Resolved",
];
const SUPPLY_CATS: SupplyCategory[] = [
  "Drinking Water",
  "Food Packets",
  "Medical Kits",
  "Blankets",
  "First-Aid Supplies",
  "Rescue Equipment",
  "Sanitation Kits",
];
const WX_RISKS: WeatherRiskLevel[] = ["Low", "Moderate", "High", "Severe"];

export default function EmergenciesPage() {
  const { state, createIncident, updateIncident, deleteIncident } = useResq();
  const [search, setSearch] = useState("");
  const [severityFilter, setSeverityFilter] = useState<string>("All");
  const [statusFilter, setStatusFilter] = useState<string>("All");
  const [sortDesc, setSortDesc] = useState(true);

  const [selectedIncident, setSelectedIncident] = useState<Incident | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingIncident, setEditingIncident] = useState<Incident | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Incident | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("new") === "1") {
      setModalOpen(true);
    }
  }, []);

  const [form, setForm] = useState({
    title: "",
    category: "Flood" as IncidentCategory,
    description: "",
    location: "",
    region: "",
    severity: "High" as SeverityLevel,
    peopleAffected: 1200,
    status: "Active" as IncidentStatus,
    weatherRisk: "High" as WeatherRiskLevel,
    primaryResourceCategory: "Drinking Water" as SupplyCategory,
    primaryResourceQty: 250,
  });

  const openCreateModal = () => {
    setEditingIncident(null);
    setFormError(null);
    setForm({
      title: "",
      category: "Flood",
      description: "",
      location: "",
      region: "",
      severity: "High",
      peopleAffected: 1200,
      status: "Active",
      weatherRisk: "High",
      primaryResourceCategory: "Drinking Water",
      primaryResourceQty: 250,
    });
    setModalOpen(true);
  };

  const openEditModal = (inc: Incident) => {
    setEditingIncident(inc);
    setFormError(null);
    setForm({
      title: inc.title,
      category: inc.category,
      description: inc.description,
      location: inc.location,
      region: inc.region,
      severity: inc.severity,
      peopleAffected: inc.peopleAffected,
      status: inc.status,
      weatherRisk: inc.weatherRisk,
      primaryResourceCategory: inc.requiredResources[0]?.category ?? "Drinking Water",
      primaryResourceQty: inc.requiredResources[0]?.quantity ?? 100,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = incidentSchema.safeParse(form);
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Invalid incident fields.");
      return;
    }
    const payload = {
      title: parsed.data.title,
      category: parsed.data.category,
      description: parsed.data.description,
      location: parsed.data.location,
      region: parsed.data.region,
      severity: parsed.data.severity,
      peopleAffected: parsed.data.peopleAffected,
      status: parsed.data.status,
      weatherRisk: parsed.data.weatherRisk,
      requiredResources: [
        {
          category: parsed.data.primaryResourceCategory,
          quantity: parsed.data.primaryResourceQty,
        },
      ],
    };

    setSaving(true);
    try {
      const res = editingIncident
        ? await updateIncident(editingIncident.id, payload)
        : await createIncident(payload);
      if (!res.ok) {
        setFormError(res.error ?? "Failed to save incident.");
        return;
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const filteredIncidents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.incidents
      .filter((inc) => {
        if (severityFilter !== "All" && inc.severity !== severityFilter) return false;
        if (statusFilter !== "All" && inc.status !== statusFilter) return false;
        if (
          q &&
          !inc.id.toLowerCase().includes(q) &&
          !inc.title.toLowerCase().includes(q) &&
          !inc.location.toLowerCase().includes(q) &&
          !inc.category.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => (sortDesc ? b.priorityScore - a.priorityScore : a.priorityScore - b.priorityScore));
  }, [search, severityFilter, sortDesc, state.incidents, statusFilter]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Emergency Intelligence"
        subtitle="Track active disasters, assess affected populations, and triage operational priority."
        badge={`${state.incidents.filter((i) => i.status !== "Resolved").length} Active`}
        actions={
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors"
          >
            <Plus className="w-4 h-4" />
            Report Emergency
          </button>
        }
      />

      {/* Filter & Search Bar */}
      <Card className="p-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by ID, title, location, or category..."
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              aria-label="Filter by severity"
              value={severityFilter}
              onChange={(e) => setSeverityFilter(e.target.value)}
              className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200"
            >
              <option value="All">All Severities</option>
              {SEVERITIES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200"
            >
              <option value="All">All Statuses</option>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setSortDesc((s) => !s)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 border border-slate-700 text-xs text-slate-200 hover:bg-slate-700"
            >
              <ArrowUpDown className="w-3.5 h-3.5 text-cyan-400" />
              Priority {sortDesc ? "(High → Low)" : "(Low → High)"}
            </button>
          </div>
        </div>
      </Card>

      {/* Incidents Table */}
      {filteredIncidents.length === 0 ? (
        <EmptyState
          icon={AlertOctagon}
          title="No matching incidents"
          description="Try clearing your filters or register a new emergency incident."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-900/60 text-slate-400">
                  <th className="py-3 px-4 font-medium">Incident</th>
                  <th className="py-3 px-4 font-medium">Category</th>
                  <th className="py-3 px-4 font-medium">Location</th>
                  <th className="py-3 px-4 font-medium">Severity</th>
                  <th className="py-3 px-4 font-medium">Affected</th>
                  <th className="py-3 px-4 font-medium">Priority</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredIncidents.map((inc) => (
                  <tr key={inc.id} className="hover:bg-slate-800/35 transition-colors">
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => setSelectedIncident(inc)}
                        className="text-left group"
                      >
                        <div className="font-semibold text-slate-100 group-hover:text-cyan-300 transition-colors">
                          {inc.title}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500">{inc.id}</div>
                      </button>
                    </td>
                    <td className="py-3 px-4 text-slate-300">{inc.category}</td>
                    <td className="py-3 px-4">
                      <div className="text-slate-200">{inc.location}</div>
                      <div className="text-[11px] text-slate-500">{inc.region}</div>
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge value={inc.severity} variant="low-sev" />
                    </td>
                    <td className="py-3 px-4 text-slate-200 font-medium">
                      {inc.peopleAffected.toLocaleString()}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-mono font-bold text-cyan-300">
                        {inc.priorityScore}
                      </span>
                      <span className="text-slate-500">/100</span>
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge value={inc.status} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSelectedIncident(inc)}
                          className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px]"
                        >
                          Details
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(inc)}
                          aria-label={`Edit ${inc.id}`}
                          className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(inc)}
                          aria-label={`Delete ${inc.id}`}
                          className="p-1.5 rounded bg-slate-800 hover:bg-rose-950/60 text-slate-400 hover:text-rose-300"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Incident Detail Drawer */}
      <Drawer
        open={Boolean(selectedIncident)}
        onClose={() => setSelectedIncident(null)}
        title={selectedIncident?.title ?? ""}
        subtitle={
          selectedIncident
            ? `${selectedIncident.id} • ${selectedIncident.location}, ${selectedIncident.region}`
            : undefined
        }
      >
        {selectedIncident && (
          <div className="space-y-5 text-xs">
            <div className="flex flex-wrap gap-2">
              <StatusBadge value={selectedIncident.severity} variant="low-sev" />
              <StatusBadge value={selectedIncident.status} />
              <StatusBadge value={`Weather: ${selectedIncident.weatherRisk}`} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
                <div className="text-slate-400">Priority Score</div>
                <div className="text-lg font-bold text-cyan-300 mt-0.5">
                  {selectedIncident.priorityScore} / 100
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
                <div className="text-slate-400">People Affected</div>
                <div className="text-lg font-bold text-white mt-0.5">
                  {selectedIncident.peopleAffected.toLocaleString()}
                </div>
              </div>
            </div>

            <div>
              <h4 className="font-semibold text-slate-200 mb-1.5">Situation Report</h4>
              <p className="text-slate-300 leading-relaxed bg-slate-900/70 p-3 rounded-lg border border-slate-800">
                {selectedIncident.description}
              </p>
            </div>

            <div>
              <h4 className="font-semibold text-slate-200 mb-1.5">Required Relief Resources</h4>
              <div className="space-y-2">
                {selectedIncident.requiredResources.map((r, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-900 border border-slate-800"
                  >
                    <span className="text-slate-200">{r.category}</span>
                    <span className="font-mono font-semibold text-cyan-300">{r.quantity} units</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="text-slate-400">
              Reported: {new Date(selectedIncident.reportedAt).toLocaleString()}
            </div>

            <div className="pt-3 border-t border-slate-800 flex flex-wrap gap-2">
              <Link
                href={`/swarm?incident=${selectedIncident.id}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-gradient-to-r from-blue-600 to-cyan-500 text-slate-950 font-semibold"
              >
                <Cpu className="w-4 h-4" />
                Analyse with RESQ AI Swarm
              </Link>
              <Link
                href={`/orders?incident=${selectedIncident.id}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 font-medium"
              >
                Create Relief Order
              </Link>
            </div>
          </div>
        )}
      </Drawer>

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingIncident ? `Edit Incident ${editingIncident.id}` : "Report New Emergency"}
        subtitle="Validated with Zod schema; priority score is computed deterministically."
      >
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {formError && (
            <div className="p-2.5 rounded-lg bg-rose-950/60 border border-rose-500/40 text-rose-200">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-slate-300 mb-1">Incident Title</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g., Flash Flood Alert — Tenali Lowlands"
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 mb-1">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as IncidentCategory })}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Severity</label>
              <select
                value={form.severity}
                onChange={(e) => setForm({ ...form, severity: e.target.value as SeverityLevel })}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
              >
                {SEVERITIES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 mb-1">Location</label>
              <input
                type="text"
                required
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="e.g., Vijayawada"
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Region / District</label>
              <input
                type="text"
                required
                value={form.region}
                onChange={(e) => setForm({ ...form, region: e.target.value })}
                placeholder="e.g., NTR District"
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-slate-300 mb-1">People Affected</label>
              <input
                type="number"
                min={1}
                required
                value={form.peopleAffected}
                onChange={(e) => setForm({ ...form, peopleAffected: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as IncidentStatus })}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Weather Risk</label>
              <select
                value={form.weatherRisk}
                onChange={(e) => setForm({ ...form, weatherRisk: e.target.value as WeatherRiskLevel })}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
              >
                {WX_RISKS.map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 mb-1">Primary Required Supply</label>
              <select
                value={form.primaryResourceCategory}
                onChange={(e) =>
                  setForm({ ...form, primaryResourceCategory: e.target.value as SupplyCategory })
                }
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
              >
                {SUPPLY_CATS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Estimated Quantity Needed</label>
              <input
                type="number"
                min={1}
                required
                value={form.primaryResourceQty}
                onChange={(e) => setForm({ ...form, primaryResourceQty: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-300 mb-1">Situational Description</label>
            <textarea
              rows={3}
              required
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Describe infrastructure damage, access blockages, and urgent needs..."
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-3.5 py-2 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white font-semibold"
            >
              {saving ? "Saving..." : editingIncident ? "Save Changes" : "Register Incident"}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteIncident(deleteTarget.id)}
        title="Delete Incident Record"
        message={`Are you sure you want to delete ${deleteTarget?.id} (${deleteTarget?.title}) from the demo workspace?`}
        confirmLabel="Delete Incident"
        danger
      />
    </div>
  );
}
