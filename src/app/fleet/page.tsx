"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Edit3, Plus, Search, Truck } from "lucide-react";
import { useResq } from "@/context/ResqContext";
import { vehicleSchema } from "@/lib/validation";
import { Vehicle, VehicleStatus, VehicleType } from "@/types/resq";
import {
  Card,
  Drawer,
  EmptyState,
  Modal,
  PageHeader,
  StatusBadge,
} from "@/components/ui/Primitives";

const VEHICLE_TYPES: VehicleType[] = [
  "Relief Truck",
  "Medical Van",
  "Water Tanker",
  "Rescue Vehicle",
  "Supply Transport",
];
const VEHICLE_STATUSES: VehicleStatus[] = ["Available", "Assigned", "In Transit", "Maintenance"];

export default function FleetPage() {
  const {
    state,
    registerVehicle,
    updateVehicle,
    updateVehicleStatus,
    assignVehicleToOrder,
  } = useResq();

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");

  const [selected, setSelected] = useState<Vehicle | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Vehicle | null>(null);
  const [assignModal, setAssignModal] = useState<Vehicle | null>(null);
  const [targetOrderId, setTargetOrderId] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("new") === "1") {
      setForm((prev) => ({
        ...prev,
        callSign: `RESQ-TRK-${Math.floor(31 + Math.random() * 68)}`,
      }));
      setModalOpen(true);
    }
  }, []);

  const [form, setForm] = useState({
    callSign: "",
    type: "Relief Truck" as VehicleType,
    capacityUnits: 800,
    driverName: "",
    driverPhone: "+91 98480-55100",
    currentLocation: "Vijayawada Central Depot",
    status: "Available" as VehicleStatus,
  });

  const assignableOrders = useMemo(
    () =>
      state.orders.filter(
        (o) => !["Delivered", "Rejected", "Cancelled"].includes(o.status) && !o.vehicleId
      ),
    [state.orders]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.fleet.filter((v) => {
      if (typeFilter !== "All" && v.type !== typeFilter) return false;
      if (statusFilter !== "All" && v.status !== statusFilter) return false;
      if (
        q &&
        !v.callSign.toLowerCase().includes(q) &&
        !v.driverName.toLowerCase().includes(q) &&
        !v.currentLocation.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [search, state.fleet, statusFilter, typeFilter]);

  const openCreate = () => {
    setEditing(null);
    setFormError(null);
    setForm({
      callSign: `RESQ-TRK-${Math.floor(31 + Math.random() * 68)}`,
      type: "Relief Truck",
      capacityUnits: 800,
      driverName: "",
      driverPhone: "+91 98480-55100",
      currentLocation: "Vijayawada Central Depot",
      status: "Available",
    });
    setModalOpen(true);
  };

  const openEdit = (v: Vehicle) => {
    setEditing(v);
    setFormError(null);
    setForm({
      callSign: v.callSign,
      type: v.type,
      capacityUnits: v.capacityUnits,
      driverName: v.driverName,
      driverPhone: v.driverPhone,
      currentLocation: v.currentLocation,
      status: v.status,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = vehicleSchema.safeParse(form);
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? "Invalid vehicle details.");
      return;
    }
    setSaving(true);
    try {
      const res = editing
        ? await updateVehicle(editing.id, parsed.data)
        : await registerVehicle(parsed.data);
      if (!res.ok) {
        setFormError(res.error ?? "Failed to save vehicle.");
        return;
      }
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignModal || !targetOrderId) return;
    setSaving(true);
    try {
      const res = await assignVehicleToOrder(targetOrderId, assignModal.id);
      if (res.ok) setAssignModal(null);
    } finally {
      setSaving(false);
    }
  };

  const activeCount = state.fleet.filter((v) => v.status !== "Maintenance").length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fleet Management"
        subtitle="Manage relief vehicles, payload capacities, driver assignments, and simulated depot locations (no live GPS claimed)."
        badge={`${activeCount} Active Vehicles`}
        actions={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" />
            Register Vehicle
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
              placeholder="Search call sign, driver, or depot location..."
              className="w-full pl-9 pr-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100"
            />
          </div>
          <select
            aria-label="Filter by vehicle type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200"
          >
            <option value="All">All Vehicle Types</option>
            {VEHICLE_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by vehicle status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200"
          >
            <option value="All">All Statuses</option>
            {VEHICLE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Truck}
          title="No matching vehicles"
          description="Adjust your fleet filters or register a new vehicle."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-900/60 text-slate-400">
                  <th className="py-3 px-4 font-medium">Vehicle</th>
                  <th className="py-3 px-4 font-medium">Type</th>
                  <th className="py-3 px-4 font-medium">Capacity</th>
                  <th className="py-3 px-4 font-medium">Driver</th>
                  <th className="py-3 px-4 font-medium">Location (Simulated)</th>
                  <th className="py-3 px-4 font-medium">Assigned Order</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filtered.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-800/35">
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => setSelected(v)}
                        className="font-mono font-semibold text-cyan-300 hover:underline text-left"
                      >
                        {v.callSign}
                      </button>
                      <div className="text-[10px] text-slate-500">{v.id}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-200">{v.type}</td>
                    <td className="py-3 px-4 font-mono text-slate-200">{v.capacityUnits} units</td>
                    <td className="py-3 px-4">
                      <div className="text-slate-200">{v.driverName}</div>
                      <div className="text-[10px] text-slate-500">{v.driverPhone}</div>
                    </td>
                    <td className="py-3 px-4 text-slate-300">{v.currentLocation}</td>
                    <td className="py-3 px-4 font-mono text-slate-300">
                      {v.assignedOrderId ?? "—"}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge value={v.status} />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {v.status === "Available" && assignableOrders.length > 0 && (
                          <button
                            type="button"
                            onClick={() => {
                              setAssignModal(v);
                              setTargetOrderId(assignableOrders[0]?.id ?? "");
                            }}
                            className="px-2 py-1 rounded bg-blue-600/25 border border-blue-500/40 text-blue-300 text-[11px] hover:bg-blue-600/35"
                          >
                            Assign
                          </button>
                        )}
                        <select
                          aria-label={`Change status for ${v.callSign}`}
                          value={v.status}
                          onChange={(e) =>
                            updateVehicleStatus(v.id, e.target.value as VehicleStatus)
                          }
                          className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-[11px] text-slate-200"
                        >
                          {VEHICLE_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => openEdit(v)}
                          aria-label={`Edit ${v.callSign}`}
                          className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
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

      <Drawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.callSign ?? ""}
        subtitle={selected ? `${selected.id} • ${selected.type}` : undefined}
      >
        {selected && (
          <div className="space-y-4 text-xs">
            <StatusBadge value={selected.status} />
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
                <div className="text-slate-400">Payload Capacity</div>
                <div className="text-base font-bold text-cyan-300 mt-0.5">
                  {selected.capacityUnits} units
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
                <div className="text-slate-400">Assigned Order</div>
                <div className="text-base font-bold text-white mt-0.5 font-mono">
                  {selected.assignedOrderId ?? "Unassigned"}
                </div>
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 space-y-1">
              <div className="text-slate-400">Driver</div>
              <div className="text-slate-100 font-medium">{selected.driverName}</div>
              <div className="text-slate-400">{selected.driverPhone}</div>
            </div>
            <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
              <div className="text-slate-400">Reported Staging Location (Simulated)</div>
              <div className="text-slate-100 font-medium mt-0.5">{selected.currentLocation}</div>
            </div>
          </div>
        )}
      </Drawer>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Vehicle ${editing.callSign}` : "Register Relief Vehicle"}
      >
        <form onSubmit={handleSave} className="space-y-4 text-xs">
          {formError && (
            <div className="p-2.5 rounded-lg bg-rose-950/60 border border-rose-500/40 text-rose-200">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 mb-1">Call Sign</label>
              <input
                type="text"
                required
                value={form.callSign}
                onChange={(e) => setForm({ ...form, callSign: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Vehicle Type</label>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value as VehicleType })}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
              >
                {VEHICLE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 mb-1">Payload Capacity (Units)</label>
              <input
                type="number"
                min={50}
                required
                value={form.capacityUnits}
                onChange={(e) => setForm({ ...form, capacityUnits: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as VehicleStatus })}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
              >
                {VEHICLE_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-slate-300 mb-1">Driver Name</label>
              <input
                type="text"
                required
                value={form.driverName}
                onChange={(e) => setForm({ ...form, driverName: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Driver Phone</label>
              <input
                type="text"
                required
                value={form.driverPhone}
                onChange={(e) => setForm({ ...form, driverPhone: e.target.value })}
                className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
              />
            </div>
          </div>
          <div>
            <label className="block text-slate-300 mb-1">Current Location</label>
            <input
              type="text"
              required
              value={form.currentLocation}
              onChange={(e) => setForm({ ...form, currentLocation: e.target.value })}
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
            />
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
              {saving ? "Saving..." : editing ? "Save Vehicle" : "Register Vehicle"}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(assignModal)}
        onClose={() => setAssignModal(null)}
        title={`Assign ${assignModal?.callSign ?? ""}`}
        subtitle="Select an open relief order needing vehicle allocation"
        maxWidth="max-w-md"
      >
        <form onSubmit={handleAssign} className="space-y-4 text-xs">
          <div>
            <label className="block text-slate-300 mb-1">Target Relief Order</label>
            <select
              value={targetOrderId}
              onChange={(e) => setTargetOrderId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
            >
              {assignableOrders.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.id} — {o.destination} ({o.status})
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setAssignModal(null)}
              className="px-3.5 py-2 rounded-lg bg-slate-800 text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold"
            >
              Assign Vehicle
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
