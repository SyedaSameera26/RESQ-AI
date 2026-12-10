"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ClipboardCheck,
  Edit3,
  Plus,
  Search,
  Send,
  ShieldCheck,
  Truck,
  XCircle,
} from "lucide-react";
import { useResq } from "@/context/ResqContext";
import { reliefOrderSchema } from "@/lib/validation";
import { OrderStatus, ReliefOrder, SeverityLevel } from "@/types/resq";
import {
  Card,
  ConfirmDialog,
  Drawer,
  EmptyState,
  Modal,
  PageHeader,
  StatusBadge,
} from "@/components/ui/Primitives";

const ORDER_STATUSES: OrderStatus[] = [
  "Pending",
  "Analysing",
  "Awaiting Approval",
  "Approved",
  "Dispatched",
  "In Transit",
  "Delivered",
  "Rejected",
  "Cancelled",
];

export default function OrdersPage() {
  const {
    state,
    createReliefOrder,
    updatePendingOrder,
    approveOrder,
    rejectOrder,
    assignVehicleToOrder,
    dispatchOrder,
    updateOrderDeliveryStatus,
    cancelOrder,
  } = useResq();

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("Active");
  const [selected, setSelected] = useState<ReliefOrder | null>(null);
  const [createOpen, setCreateOpen] = useState(false);
  const [editingOrder, setEditingOrder] = useState<ReliefOrder | null>(null);
  const [dispatchTarget, setDispatchTarget] = useState<ReliefOrder | null>(null);
  const [dispatchVehicleId, setDispatchVehicleId] = useState("");
  const [cancelTarget, setCancelTarget] = useState<ReliefOrder | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const incParam = params.get("incident");
    if (params.get("new") === "1" || incParam) {
      if (incParam) {
        const match = state.incidents.find((i) => i.id === incParam);
        if (match) {
          setForm((prev) => ({
            ...prev,
            incidentId: match.id,
            destination: match.location,
            priority: match.severity,
          }));
        }
      }
      setCreateOpen(true);
    }
  }, [state.incidents]);

  const activeIncidents = useMemo(
    () => state.incidents.filter((i) => i.status !== "Resolved"),
    [state.incidents]
  );
  const availableVehicles = useMemo(
    () => state.fleet.filter((v) => v.status === "Available"),
    [state.fleet]
  );

  const [form, setForm] = useState({
    incidentId: activeIncidents[0]?.id ?? "",
    supplyItemId: state.inventory[0]?.id ?? "",
    quantity: 100,
    supplierId: state.suppliers[0]?.id ?? "",
    destination: activeIncidents[0]?.location ?? "Vijayawada",
    priority: "High" as SeverityLevel,
    notes: "",
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.orders.filter((o) => {
      if (statusFilter === "Active") {
        if (["Delivered", "Rejected", "Cancelled"].includes(o.status)) return false;
      } else if (statusFilter !== "All" && o.status !== statusFilter) {
        return false;
      }
      if (
        q &&
        !o.id.toLowerCase().includes(q) &&
        !o.destination.toLowerCase().includes(q) &&
        !o.incidentTitle.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [search, state.orders, statusFilter]);

  const openCreate = () => {
    const firstInc = activeIncidents[0];
    setEditingOrder(null);
    setFormError(null);
    setForm({
      incidentId: firstInc?.id ?? "",
      supplyItemId: state.inventory[0]?.id ?? "",
      quantity: 100,
      supplierId: state.suppliers[0]?.id ?? "",
      destination: firstInc?.location ?? "Vijayawada",
      priority: firstInc?.severity ?? "High",
      notes: "",
    });
    setCreateOpen(true);
  };

  const openEdit = (o: ReliefOrder) => {
    setEditingOrder(o);
    setFormError(null);
    setForm({
      incidentId: o.incidentId,
      supplyItemId: o.items[0]?.supplyItemId ?? "",
      quantity: o.items[0]?.quantity ?? 50,
      supplierId: o.supplierId ?? "",
      destination: o.destination,
      priority: o.priority,
      notes: o.notes,
    });
    setCreateOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      if (editingOrder) {
        const res = await updatePendingOrder(editingOrder.id, {
          quantity: Number(form.quantity),
          supplierId: form.supplierId || null,
          destination: form.destination,
          priority: form.priority,
          notes: form.notes,
        });
        if (!res.ok) {
          setFormError(res.error ?? "Failed to update order.");
          return;
        }
        setCreateOpen(false);
        return;
      }

      const parsed = reliefOrderSchema.safeParse(form);
      if (!parsed.success) {
        setFormError(parsed.error.issues[0]?.message ?? "Invalid order fields.");
        return;
      }
      const res = await createReliefOrder({
        ...parsed.data,
        supplierId: parsed.data.supplierId || null,
      });
      if (!res.ok) {
        setFormError(res.error ?? "Unable to create order.");
        return;
      }
      setCreateOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleDispatchConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dispatchTarget) return;
    setSaving(true);
    try {
      const res = await dispatchOrder(dispatchTarget.id, dispatchVehicleId || undefined);
      if (res.ok) {
        setDispatchTarget(null);
      }
    } finally {
      setSaving(false);
    }
  };

  const liveSelected = selected
    ? state.orders.find((o) => o.id === selected.id) ?? selected
    : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Relief Orders"
        subtitle="End-to-end relief coordination workflow with inventory reservations and mandatory human approval before dispatch."
        badge={`${state.orders.filter((o) => !["Delivered", "Rejected", "Cancelled"].includes(o.status)).length} Active Orders`}
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" />
            Create Relief Order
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
              placeholder="Search order ID, incident, or destination..."
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100"
            />
          </div>
          <select
            aria-label="Filter orders by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200"
          >
            <option value="Active">Active / Pending Orders</option>
            <option value="All">All Orders (incl. Delivered)</option>
            {ORDER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={ClipboardCheck}
          title="No relief orders match"
          description="Switch status filter or create a new relief order."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-900/60 text-slate-400">
                  <th className="py-3 px-4 font-medium">Order</th>
                  <th className="py-3 px-4 font-medium">Incident / Destination</th>
                  <th className="py-3 px-4 font-medium">Supplies</th>
                  <th className="py-3 px-4 font-medium">Vehicle</th>
                  <th className="py-3 px-4 font-medium">Priority</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Workflow Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filtered.map((ord) => {
                  const canApprove = ["Pending", "Analysing", "Awaiting Approval"].includes(ord.status);
                  const canEdit = canApprove;
                  const canCancel = !["Delivered", "Rejected", "Cancelled"].includes(ord.status);
                  return (
                    <tr key={ord.id} className="hover:bg-slate-800/35">
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => setSelected(ord)}
                          className="font-mono font-semibold text-cyan-300 hover:underline"
                        >
                          {ord.id}
                        </button>
                        <div className="text-[10px] text-slate-500">
                          {new Date(ord.createdAt).toLocaleDateString()}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-100">{ord.destination}</div>
                        <div className="text-[11px] text-slate-400 truncate max-w-[230px]">
                          {ord.incidentId} — {ord.incidentTitle}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-300">
                        {ord.items.map((it, idx) => (
                          <div key={idx}>
                            <span className="font-mono text-white font-semibold">{it.quantity}</span> ×{" "}
                            {it.itemName}
                          </div>
                        ))}
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-300">
                        {ord.vehicleCallSign ?? "Unassigned"}
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge value={ord.priority} variant="low-sev" />
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge value={ord.status} />
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelected(ord)}
                            className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px]"
                          >
                            View
                          </button>

                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => openEdit(ord)}
                              aria-label={`Edit ${ord.id}`}
                              className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {canApprove && (
                            <>
                              <button
                                type="button"
                                onClick={() => approveOrder(ord.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold"
                              >
                                <ShieldCheck className="w-3.5 h-3.5" />
                                Approve
                              </button>
                              <button
                                type="button"
                                onClick={() => rejectOrder(ord.id)}
                                className="px-2 py-1 rounded bg-rose-600/20 border border-rose-500/40 text-rose-300 text-[11px]"
                              >
                                Reject
                              </button>
                            </>
                          )}

                          {ord.status === "Approved" && (
                            <button
                              type="button"
                              onClick={() => {
                                setDispatchTarget(ord);
                                setDispatchVehicleId(
                                  ord.vehicleId ?? availableVehicles[0]?.id ?? ""
                                );
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-cyan-600 hover:bg-cyan-500 text-slate-950 text-[11px] font-semibold"
                            >
                              <Send className="w-3 h-3" />
                              Dispatch
                            </button>
                          )}

                          {ord.status === "Dispatched" && (
                            <button
                              type="button"
                              onClick={() => updateOrderDeliveryStatus(ord.id, "In Transit")}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-semibold"
                            >
                              <Truck className="w-3 h-3" />
                              Mark In Transit
                            </button>
                          )}

                          {(ord.status === "Dispatched" || ord.status === "In Transit") && (
                            <button
                              type="button"
                              onClick={() => updateOrderDeliveryStatus(ord.id, "Delivered")}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-semibold"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              Mark Delivered
                            </button>
                          )}

                          {canCancel && (
                            <button
                              type="button"
                              onClick={() => setCancelTarget(ord)}
                              title="Cancel order"
                              className="p-1.5 rounded bg-slate-800 hover:bg-rose-950/60 text-slate-400 hover:text-rose-300"
                            >
                              <XCircle className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Order Detail & Timeline Drawer */}
      <Drawer
        open={Boolean(liveSelected)}
        onClose={() => setSelected(null)}
        title={liveSelected?.id ?? ""}
        subtitle={
          liveSelected ? `${liveSelected.destination} • ${liveSelected.incidentTitle}` : undefined
        }
      >
        {liveSelected && (
          <div className="space-y-5 text-xs">
            <div className="flex flex-wrap gap-2">
              <StatusBadge value={liveSelected.status} />
              <StatusBadge value={liveSelected.priority} variant="low-sev" />
            </div>

            <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 space-y-1.5">
              <div>
                <span className="text-slate-400">Supplier:</span>{" "}
                <span className="text-slate-100">{liveSelected.supplierName ?? "Central Depot"}</span>
              </div>
              <div>
                <span className="text-slate-400">Assigned Vehicle:</span>{" "}
                <span className="text-cyan-300 font-mono">
                  {liveSelected.vehicleCallSign ?? "Not assigned yet"}
                </span>
              </div>
              <div>
                <span className="text-slate-400">Route Summary:</span>{" "}
                <span className="text-slate-200">{liveSelected.routeSummary}</span>
              </div>
              {liveSelected.approvedBy && (
                <div>
                  <span className="text-slate-400">Approved By:</span>{" "}
                  <span className="text-emerald-300">{liveSelected.approvedBy}</span>
                </div>
              )}
            </div>

            {!["Delivered", "Rejected", "Cancelled"].includes(liveSelected.status) && (
              <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 space-y-2">
                <div className="font-semibold text-slate-200">Assign / Reassign Vehicle</div>
                <div className="flex gap-2">
                  <select
                    aria-label="Select vehicle for order"
                    defaultValue={liveSelected.vehicleId ?? ""}
                    onChange={(e) => {
                      if (e.target.value) assignVehicleToOrder(liveSelected.id, e.target.value);
                    }}
                    className="flex-1 px-2.5 py-1.5 rounded bg-slate-950 border border-slate-700 text-slate-100"
                  >
                    <option value="">-- Select available vehicle --</option>
                    {availableVehicles.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.callSign} ({v.type}, {v.capacityUnits} cap)
                      </option>
                    ))}
                  </select>
                </div>
                {liveSelected.status !== "Approved" &&
                  liveSelected.status !== "Dispatched" &&
                  liveSelected.status !== "In Transit" && (
                    <button
                      type="button"
                      onClick={() => dispatchOrder(liveSelected.id)}
                      className="w-full py-1.5 rounded bg-slate-800 text-slate-400 hover:text-rose-300 border border-slate-700 text-[11px]"
                    >
                      Attempt Dispatch Without Approval (Policy Check)
                    </button>
                  )}
              </div>
            )}

            <div>
              <h4 className="font-semibold text-slate-200 mb-2">Order Timeline</h4>
              <div className="space-y-2.5 border-l-2 border-slate-800 pl-3 ml-1">
                {liveSelected.timeline.map((t, idx) => (
                  <div key={idx} className="relative">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-cyan-300">{t.status}</span>
                      <span className="text-[10px] text-slate-500">
                        {new Date(t.timestamp).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    <p className="text-slate-300 mt-0.5">{t.note}</p>
                    <p className="text-[10px] text-slate-500">Actor: {t.actor}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Drawer>

      {/* Create / Edit Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={editingOrder ? `Edit Pending Order ${editingOrder.id}` : "Create Relief Order"}
        subtitle="Automatically reserves available inventory and enters Awaiting Approval queue."
      >
        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {formError && (
            <div className="p-2.5 rounded-lg bg-rose-950/60 border border-rose-500/40 text-rose-200">
              {formError}
            </div>
          )}

          {!editingOrder && (
            <>
              <div>
                <label className="block text-slate-300 mb-1">Target Incident</label>
                <select
                  value={form.incidentId}
                  onChange={(e) => {
                    const inc = activeIncidents.find((i) => i.id === e.target.value);
                    setForm({
                      ...form,
                      incidentId: e.target.value,
                      destination: inc?.location ?? form.destination,
                      priority: inc?.severity ?? form.priority,
                    });
                  }}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
                >
                  {activeIncidents.map((inc) => (
                    <option key={inc.id} value={inc.id}>
                      {inc.id} — {inc.title} ({inc.severity})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-slate-300 mb-1">Supply Item (Checks Available Stock)</label>
                <select
                  value={form.supplyItemId}
                  onChange={(e) => setForm({ ...form, supplyItemId: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
                >
                  {state.inventory.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name} ({item.availableStock} {item.unit} available)
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 mb-1">Quantity</label>
              <input
                type="number"
                min={1}
                required
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Priority</label>
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value as SeverityLevel })}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
              >
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 mb-1">Supplier</label>
              <select
                value={form.supplierId}
                onChange={(e) => setForm({ ...form, supplierId: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
              >
                <option value="">Central Depot Direct</option>
                {state.suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.availabilityStatus})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Destination</label>
              <input
                type="text"
                required
                value={form.destination}
                onChange={(e) => setForm({ ...form, destination: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-slate-300 mb-1">Operational Notes</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-3.5 py-2 rounded-lg bg-slate-800 text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white font-semibold"
            >
              {saving ? "Saving..." : editingOrder ? "Update Order" : "Submit Relief Order"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Dispatch Modal */}
      <Modal
        open={Boolean(dispatchTarget)}
        onClose={() => setDispatchTarget(null)}
        title={`Dispatch ${dispatchTarget?.id ?? ""}`}
        subtitle={`Approved destination: ${dispatchTarget?.destination ?? ""}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleDispatchConfirm} className="space-y-4 text-xs">
          <div>
            <label className="block text-slate-300 mb-1">Assign / Confirm Dispatch Vehicle</label>
            <select
              required
              value={dispatchVehicleId}
              onChange={(e) => setDispatchVehicleId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
            >
              {dispatchTarget?.vehicleId && (
                <option value={dispatchTarget.vehicleId}>
                  {dispatchTarget.vehicleCallSign} (Already Assigned)
                </option>
              )}
              {availableVehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.callSign} — {v.type} ({v.capacityUnits} cap)
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDispatchTarget(null)}
              className="px-3.5 py-2 rounded-lg bg-slate-800 text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-semibold"
            >
              Confirm Dispatch
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={() => cancelTarget && cancelOrder(cancelTarget.id)}
        title="Cancel Relief Order"
        message={`Cancel order ${cancelTarget?.id}? Any reserved supplies and assigned vehicle will be released back to available pools.`}
        confirmLabel="Cancel Order"
        danger
      />
    </div>
  );
}
