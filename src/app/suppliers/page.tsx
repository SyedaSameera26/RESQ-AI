"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { Edit3, Factory, Mail, Phone, Plus, Search, Trash2 } from "lucide-react";
import { useResq } from "@/context/ResqContext";
import { supplierSchema } from "@/lib/validation";
import { Supplier, SupplyCategory } from "@/types/resq";
import {
  Card,
  ConfirmDialog,
  Drawer,
  EmptyState,
  Modal,
  PageHeader,
  StatusBadge,
} from "@/components/ui/Primitives";

const SUPPLY_CATS: SupplyCategory[] = [
  "Drinking Water",
  "Food Packets",
  "Medical Kits",
  "Blankets",
  "First-Aid Supplies",
  "Rescue Equipment",
  "Sanitation Kits",
];

export default function SuppliersPage() {
  const { state, createSupplier, updateSupplier, deleteSupplier } = useResq();
  const [search, setSearch] = useState("");
  const [availFilter, setAvailFilter] = useState("All");
  const [selected, setSelected] = useState<Supplier | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Supplier | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Supplier | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: "",
    location: "",
    contactPerson: "",
    phone: "",
    email: "",
    categories: ["Drinking Water"] as SupplyCategory[],
    maxCapacityPerDay: 1000,
    availableCapacity: 800,
    availabilityStatus: "Available" as Supplier["availabilityStatus"],
    reliabilityScore: 92,
    responseTimeHrs: 2,
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.suppliers.filter((s) => {
      if (availFilter !== "All" && s.availabilityStatus !== availFilter) return false;
      if (
        q &&
        !s.name.toLowerCase().includes(q) &&
        !s.location.toLowerCase().includes(q) &&
        !s.categories.some((c) => c.toLowerCase().includes(q))
      ) {
        return false;
      }
      return true;
    });
  }, [availFilter, search, state.suppliers]);

  const openCreate = () => {
    setEditing(null);
    setFormError(null);
    setForm({
      name: "",
      location: "",
      contactPerson: "",
      phone: "+91 866-000-0000",
      email: "ops@supplier-sim.org",
      categories: ["Drinking Water"],
      maxCapacityPerDay: 1000,
      availableCapacity: 800,
      availabilityStatus: "Available",
      reliabilityScore: 92,
      responseTimeHrs: 2,
    });
    setModalOpen(true);
  };

  const openEdit = (s: Supplier) => {
    setEditing(s);
    setFormError(null);
    setForm({
      name: s.name,
      location: s.location,
      contactPerson: s.contactPerson,
      phone: s.phone,
      email: s.email,
      categories: s.categories,
      maxCapacityPerDay: s.maxCapacityPerDay,
      availableCapacity: s.availableCapacity,
      availabilityStatus: s.availabilityStatus,
      reliabilityScore: s.reliabilityScore,
      responseTimeHrs: s.responseTimeHrs,
    });
    setModalOpen(true);
  };

  const toggleCat = (cat: SupplyCategory) => {
    setForm((prev) => ({
      ...prev,
      categories: prev.categories.includes(cat)
        ? prev.categories.filter((c) => c !== cat)
        : [...prev.categories, cat],
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = supplierSchema.safeParse(form);
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Invalid supplier data.");
      return;
    }
    setSaving(true);
    try {
      const res = editing
        ? await updateSupplier(editing.id, parsed.data)
        : await createSupplier(parsed.data);
      if (!res.ok) {
        setFormError(res.error ?? "Failed to save supplier.");
        return;
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Suppliers"
        subtitle="Verified relief vendors, capacity profiles, and supplier-to-order associations. All availability figures are simulated."
        badge="Simulated Supplier Availability"
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" />
            Add Supplier
          </button>
        }
      />

      <Card className="p-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search supplier name, city, or supply category..."
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100"
            />
          </div>
          <select
            aria-label="Filter supplier availability"
            value={availFilter}
            onChange={(e) => setAvailFilter(e.target.value)}
            className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200"
          >
            <option value="All">All Availability</option>
            <option value="Available">Available</option>
            <option value="Limited">Limited</option>
            <option value="Unavailable">Unavailable</option>
          </select>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Factory}
          title="No matching suppliers"
          description="Try clearing search filters or add a new partner supplier."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((s) => {
            const linkedOrders = state.orders.filter((o) => o.supplierId === s.id);
            return (
              <Card key={s.id} className="p-4 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <button
                        type="button"
                        onClick={() => setSelected(s)}
                        className="text-sm font-semibold text-white hover:text-cyan-300 text-left"
                      >
                        {s.name}
                      </button>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {s.id} • {s.location}
                      </p>
                    </div>
                    <StatusBadge value={s.availabilityStatus} />
                  </div>

                  <div className="flex flex-wrap gap-1.5 mt-3">
                    {s.categories.map((cat) => (
                      <span
                        key={cat}
                        className="px-2 py-0.5 rounded bg-slate-800/90 border border-slate-700 text-[10px] text-cyan-300"
                      >
                        {cat}
                      </span>
                    ))}
                  </div>

                  <div className="grid grid-cols-3 gap-2 mt-3 text-xs">
                    <div className="p-2 rounded-lg bg-slate-900/80 border border-slate-800">
                      <div className="text-[10px] text-slate-500">Avail Cap</div>
                      <div className="font-semibold text-slate-100">{s.availableCapacity}</div>
                    </div>
                    <div className="p-2 rounded-lg bg-slate-900/80 border border-slate-800">
                      <div className="text-[10px] text-slate-500">Reliability</div>
                      <div className="font-semibold text-emerald-300">{s.reliabilityScore}%</div>
                    </div>
                    <div className="p-2 rounded-lg bg-slate-900/80 border border-slate-800">
                      <div className="text-[10px] text-slate-500">Orders</div>
                      <div className="font-semibold text-cyan-300">{linkedOrders.length}</div>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => setSelected(s)}
                    className="text-cyan-400 hover:text-cyan-300 font-medium"
                  >
                    View Profile →
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(s)}
                      aria-label={`Edit ${s.name}`}
                      className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(s)}
                      aria-label={`Delete ${s.name}`}
                      className="p-1.5 rounded bg-slate-800 hover:bg-rose-950/60 text-slate-400 hover:text-rose-300"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.name ?? ""}
        subtitle={selected ? `${selected.id} • ${selected.location}` : undefined}
      >
        {selected && (
          <div className="space-y-4 text-xs">
            <StatusBadge value={selected.availabilityStatus} />
            <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 space-y-1.5">
              <div className="font-semibold text-slate-200">Primary Contact: {selected.contactPerson}</div>
              <div className="flex items-center gap-2 text-slate-400">
                <Phone className="w-3.5 h-3.5" /> {selected.phone}
              </div>
              <div className="flex items-center gap-2 text-slate-400">
                <Mail className="w-3.5 h-3.5" /> {selected.email}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
                <div className="text-slate-400">Daily Capacity</div>
                <div className="text-base font-bold text-white mt-0.5">
                  {selected.availableCapacity} / {selected.maxCapacityPerDay}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
                <div className="text-slate-400">Response Lead Time</div>
                <div className="text-base font-bold text-cyan-300 mt-0.5">
                  ~{selected.responseTimeHrs} hrs (sim)
                </div>
              </div>
            </div>
            <div>
              <h4 className="font-semibold text-slate-200 mb-2">Associated Relief Orders</h4>
              <div className="space-y-2 max-h-56 overflow-y-auto">
                {state.orders
                  .filter((o) => o.supplierId === selected.id)
                  .slice(0, 8)
                  .map((o) => (
                    <div
                      key={o.id}
                      className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between"
                    >
                      <div>
                        <div className="font-mono font-semibold text-slate-100">{o.id}</div>
                        <div className="text-[11px] text-slate-400">{o.destination}</div>
                      </div>
                      <StatusBadge value={o.status} />
                    </div>
                  ))}
              </div>
              <Link
                href="/orders?new=1"
                className="mt-4 inline-flex items-center px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold"
              >
                Create Order with Supplier
              </Link>
            </div>
          </div>
        )}
      </Drawer>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Supplier ${editing.id}` : "Add Relief Supplier"}
      >
        <form onSubmit={handleSave} className="space-y-4 text-xs">
          {formError && (
            <div className="p-2.5 rounded-lg bg-rose-950/60 border border-rose-500/40 text-rose-200">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 mb-1">Supplier Name</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Location</label>
              <input
                type="text"
                required
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-slate-300 mb-1">Contact Person</label>
              <input
                type="text"
                required
                value={form.contactPerson}
                onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Phone</label>
              <input
                type="text"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Email</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
              />
            </div>
          </div>
          <div>
            <label className="block text-slate-300 mb-1.5">Supply Categories</label>
            <div className="flex flex-wrap gap-1.5">
              {SUPPLY_CATS.map((cat) => {
                const active = form.categories.includes(cat);
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => toggleCat(cat)}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] ${
                      active
                        ? "bg-cyan-500/20 border-cyan-500/50 text-cyan-200"
                        : "bg-slate-900 border-slate-700 text-slate-400"
                    }`}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-slate-300 mb-1">Max/Day</label>
              <input
                type="number"
                min={10}
                value={form.maxCapacityPerDay}
                onChange={(e) => setForm({ ...form, maxCapacityPerDay: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Avail Cap</label>
              <input
                type="number"
                min={0}
                value={form.availableCapacity}
                onChange={(e) => setForm({ ...form, availableCapacity: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Reliability %</label>
              <input
                type="number"
                min={1}
                max={100}
                value={form.reliabilityScore}
                onChange={(e) => setForm({ ...form, reliabilityScore: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Status</label>
              <select
                value={form.availabilityStatus}
                onChange={(e) =>
                  setForm({
                    ...form,
                    availabilityStatus: e.target.value as Supplier["availabilityStatus"],
                  })
                }
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
              >
                <option value="Available">Available</option>
                <option value="Limited">Limited</option>
                <option value="Unavailable">Unavailable</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-3.5 py-2 rounded-lg bg-slate-800 text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white font-semibold"
            >
              {saving ? "Saving..." : editing ? "Save Supplier" : "Add Supplier"}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteSupplier(deleteTarget.id)}
        title="Delete Supplier"
        message={`Remove ${deleteTarget?.name} from the demo supplier directory?`}
        confirmLabel="Delete"
        danger
      />
    </div>
  );
}
