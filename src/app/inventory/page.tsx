"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Edit3,
  Lock,
  Package,
  Plus,
  Search,
  Trash2,
  Unlock,
} from "lucide-react";
import { useResq } from "@/context/ResqContext";
import { supplyItemSchema } from "@/lib/validation";
import { SupplyCategory, SupplyItem } from "@/types/resq";
import {
  Card,
  ConfirmDialog,
  EmptyState,
  Modal,
  PageHeader,
  StatusBadge,
} from "@/components/ui/Primitives";

const SUPPLY_CATEGORIES: SupplyCategory[] = [
  "Drinking Water",
  "Food Packets",
  "Medical Kits",
  "Blankets",
  "First-Aid Supplies",
  "Rescue Equipment",
  "Sanitation Kits",
];

export default function InventoryPage() {
  const {
    state,
    createSupplyItem,
    updateSupplyItem,
    deleteSupplyItem,
    adjustStock,
    reserveStock,
    releaseReservation,
  } = useResq();

  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("All");
  const [lowOnly, setLowOnly] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SupplyItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SupplyItem | null>(null);
  const [actionModal, setActionModal] = useState<{
    item: SupplyItem;
    mode: "increase" | "reserve" | "release";
  } | null>(null);
  const [actionQty, setActionQty] = useState(50);
  const [actionError, setActionError] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: "",
    category: "Drinking Water" as SupplyCategory,
    totalStock: 500,
    reservedStock: 0,
    minThreshold: 150,
    unit: "cases",
    warehouse: "Central Hub — Vijayawada",
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("new") === "1") {
      setModalOpen(true);
    }
  }, []);

  const lowStockItems = useMemo(
    () => state.inventory.filter((i) => i.availableStock < i.minThreshold),
    [state.inventory]
  );

  const totalAvailable = useMemo(
    () => state.inventory.reduce((s, i) => s + i.availableStock, 0),
    [state.inventory]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.inventory.filter((item) => {
      if (catFilter !== "All" && item.category !== catFilter) return false;
      if (lowOnly && item.availableStock >= item.minThreshold) return false;
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !item.id.toLowerCase().includes(q) &&
        !item.warehouse.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [catFilter, lowOnly, search, state.inventory]);

  const openCreate = () => {
    setEditing(null);
    setFormError(null);
    setForm({
      name: "",
      category: "Drinking Water",
      totalStock: 500,
      reservedStock: 0,
      minThreshold: 150,
      unit: "units",
      warehouse: "Central Hub — Vijayawada",
    });
    setModalOpen(true);
  };

  const openEdit = (item: SupplyItem) => {
    setEditing(item);
    setFormError(null);
    setForm({
      name: item.name,
      category: item.category,
      totalStock: item.totalStock,
      reservedStock: item.reservedStock,
      minThreshold: item.minThreshold,
      unit: item.unit,
      warehouse: item.warehouse,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = supplyItemSchema.safeParse(form);
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Invalid inventory input.");
      return;
    }
    setSaving(true);
    try {
      const res = editing
        ? await updateSupplyItem(editing.id, parsed.data)
        : await createSupplyItem(parsed.data);
      if (!res.ok) {
        setFormError(res.error ?? "Failed to save item.");
        return;
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleStockAction = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actionModal) return;
    setActionError(null);
    setSaving(true);
    try {
      const qty = Number(actionQty);
      const res =
        actionModal.mode === "increase"
          ? await adjustStock(actionModal.item.id, qty)
          : actionModal.mode === "reserve"
            ? await reserveStock(actionModal.item.id, qty)
            : await releaseReservation(actionModal.item.id, qty);
      if (!res.ok) {
        setActionError(res.error ?? "Operation rejected.");
        return;
      }
      setActionModal(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Supply Inventory"
        subtitle="Manage disaster relief depots, stock reservations, and low-stock safety alerts."
        badge={`${totalAvailable.toLocaleString()} Available Units`}
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" />
            Add Supply Item
          </button>
        }
      />

      {lowStockItems.length > 0 && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-amber-200">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              <strong>Low-Stock Alert:</strong> {lowStockItems.length} item(s) below safety threshold (
              {lowStockItems.map((i) => i.name).join(", ")}).
            </span>
          </div>
          <button
            type="button"
            onClick={() => setLowOnly((v) => !v)}
            className="px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-200 font-medium"
          >
            {lowOnly ? "Show All Items" : "Filter Low Stock"}
          </button>
        </div>
      )}

      <Card className="p-4">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search items, IDs, or warehouses..."
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100"
            />
          </div>
          <select
            aria-label="Filter by supply category"
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value)}
            className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200"
          >
            <option value="All">All Categories</option>
            {SUPPLY_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No inventory items found"
          description="Adjust your filters or add a new relief item."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-900/60 text-slate-400">
                  <th className="py-3 px-4 font-medium">Item</th>
                  <th className="py-3 px-4 font-medium">Category</th>
                  <th className="py-3 px-4 font-medium">Warehouse</th>
                  <th className="py-3 px-4 font-medium">Total</th>
                  <th className="py-3 px-4 font-medium">Available</th>
                  <th className="py-3 px-4 font-medium">Reserved</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Stock Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-800/35">
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-100">{item.name}</div>
                      <div className="text-[11px] font-mono text-slate-500">
                        {item.id} • Min {item.minThreshold} {item.unit}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-slate-300">{item.category}</td>
                    <td className="py-3 px-4 text-slate-300">{item.warehouse}</td>
                    <td className="py-3 px-4 font-mono text-slate-200">
                      {item.totalStock.toLocaleString()} {item.unit}
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold text-cyan-300">
                      {item.availableStock.toLocaleString()} {item.unit}
                    </td>
                    <td className="py-3 px-4 font-mono text-indigo-300">
                      {item.reservedStock.toLocaleString()}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge value={item.stockStatus} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setActionError(null);
                            setActionQty(100);
                            setActionModal({ item, mode: "increase" });
                          }}
                          className="px-2 py-1 rounded bg-emerald-600/20 border border-emerald-500/30 text-emerald-300 hover:bg-emerald-600/30 text-[11px]"
                        >
                          +Stock
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActionError(null);
                            setActionQty(50);
                            setActionModal({ item, mode: "reserve" });
                          }}
                          title="Reserve stock"
                          className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-indigo-300"
                        >
                          <Lock className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActionError(null);
                            setActionQty(Math.min(50, item.reservedStock || 10));
                            setActionModal({ item, mode: "release" });
                          }}
                          title="Release reservation"
                          className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-amber-300"
                        >
                          <Unlock className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(item)}
                          aria-label={`Edit ${item.name}`}
                          className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(item)}
                          aria-label={`Delete ${item.name}`}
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

      {/* Add/Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit ${editing.id}` : "Add Supply Inventory Item"}
        subtitle="Business rules prevent negative available stock or over-reservation."
      >
        <form onSubmit={handleSave} className="space-y-4 text-xs">
          {formError && (
            <div className="p-2.5 rounded-lg bg-rose-950/60 border border-rose-500/40 text-rose-200">
              {formError}
            </div>
          )}
          <div>
            <label className="block text-slate-300 mb-1">Item Name</label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 mb-1">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as SupplyCategory })}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
              >
                {SUPPLY_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Warehouse</label>
              <input
                type="text"
                required
                value={form.warehouse}
                onChange={(e) => setForm({ ...form, warehouse: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-slate-300 mb-1">Total Stock</label>
              <input
                type="number"
                min={0}
                required
                value={form.totalStock}
                onChange={(e) => setForm({ ...form, totalStock: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Reserved</label>
              <input
                type="number"
                min={0}
                required
                value={form.reservedStock}
                onChange={(e) => setForm({ ...form, reservedStock: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Threshold</label>
              <input
                type="number"
                min={1}
                required
                value={form.minThreshold}
                onChange={(e) => setForm({ ...form, minThreshold: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Unit</label>
              <input
                type="text"
                required
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
              />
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
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold"
            >
              {editing ? "Save Changes" : "Add Item"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Stock Action Modal (Increase / Reserve / Release) */}
      <Modal
        open={Boolean(actionModal)}
        onClose={() => setActionModal(null)}
        title={
          actionModal?.mode === "increase"
            ? "Increase Depot Stock"
            : actionModal?.mode === "reserve"
              ? "Reserve Stock"
              : "Release Reservation"
        }
        subtitle={actionModal?.item.name}
        maxWidth="max-w-md"
      >
        {actionModal && (
          <form onSubmit={handleStockAction} className="space-y-4 text-xs">
            {actionError && (
              <div className="p-2.5 rounded-lg bg-rose-950/60 border border-rose-500/40 text-rose-200">
                {actionError}
              </div>
            )}
            <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 flex justify-between">
              <span className="text-slate-400">Available / Reserved:</span>
              <span className="font-mono text-cyan-300">
                {actionModal.item.availableStock} avail / {actionModal.item.reservedStock} reserved
              </span>
            </div>
            <div>
              <label className="block text-slate-300 mb-1">
                Quantity ({actionModal.item.unit})
              </label>
              <input
                type="number"
                min={1}
                required
                value={actionQty}
                onChange={(e) => setActionQty(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setActionModal(null)}
                className="px-3.5 py-2 rounded-lg bg-slate-800 text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold"
              >
                Confirm
              </button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteSupplyItem(deleteTarget.id)}
        title="Delete Supply Item"
        message={`Remove ${deleteTarget?.name} (${deleteTarget?.id}) from demo inventory?`}
        confirmLabel="Delete"
        danger
      />
    </div>
  );
}
