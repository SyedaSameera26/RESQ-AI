"use client";

import React, { useState } from "react";
import { AlertTriangle, Compass, Navigation, ZoomIn, ZoomOut } from "lucide-react";
import { SEED_ROUTES } from "@/data/seed";
import { useResq } from "@/context/ResqContext";
import { Card, PageHeader, StatusBadge } from "@/components/ui/Primitives";

export default function RouteIntelligencePage() {
  const { state } = useResq();
  const [zoom, setZoom] = useState(1);
  const [selectedRouteId, setSelectedRouteId] = useState(SEED_ROUTES[0].id);
  const [showVehicles, setShowVehicles] = useState(true);
  const [showSuppliers, setShowSuppliers] = useState(true);

  const selectedRoute = SEED_ROUTES.find((r) => r.id === selectedRouteId) ?? SEED_ROUTES[0];
  const activeIncidents = state.incidents.filter((i) => i.status !== "Resolved");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Route Intelligence"
        subtitle="Interactive schematic logistics network comparing illustrative corridors, depot locations, and known flood restrictions."
        badge="Illustrative Routes — Simulated Estimates"
      />

      <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-center gap-2">
        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
        <span>
          <strong>Safety Disclaimer:</strong> Route lines, distances, and travel times are{" "}
          <strong>illustrative demo estimates</strong> and <strong>not verified safe routes</strong>. Connect{" "}
          <code className="px-1 py-0.5 rounded bg-slate-900 text-cyan-300">NEXT_PUBLIC_GOOGLE_MAPS_API_KEY</code>{" "}
          for live geospatial routing.
        </span>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Schematic SVG Map */}
        <Card className="p-4 xl:col-span-2 flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2 text-xs">
              <Compass className="w-4 h-4 text-cyan-400" />
              <span className="font-semibold text-slate-100">
                Coastal Sector Schematic Logistics Map
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <label className="inline-flex items-center gap-1.5 text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showSuppliers}
                  onChange={(e) => setShowSuppliers(e.target.checked)}
                  className="accent-cyan-400"
                />
                Suppliers/Hubs
              </label>
              <label className="inline-flex items-center gap-1.5 text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showVehicles}
                  onChange={(e) => setShowVehicles(e.target.checked)}
                  className="accent-cyan-400"
                />
                Fleet ({state.fleet.filter((v) => v.status !== "Maintenance").length})
              </label>
              <div className="inline-flex items-center border border-slate-700 rounded-lg overflow-hidden">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.85, Number((z - 0.15).toFixed(2))))}
                  aria-label="Zoom out"
                  className="p-1.5 bg-slate-900 hover:bg-slate-800 text-slate-300"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="px-2 text-[11px] font-mono text-slate-300 bg-slate-950">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.15).toFixed(2))))}
                  aria-label="Zoom in"
                  className="p-1.5 bg-slate-900 hover:bg-slate-800 text-slate-300"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className="relative overflow-auto rounded-xl border border-slate-800 bg-[#050a14] h-[420px]">
            <svg
              viewBox="0 0 100 90"
              style={{ transform: `scale(${zoom})`, transformOrigin: "center center" }}
              className="w-full h-full transition-transform duration-150"
            >
              {/* Grid lines */}
              <defs>
                <pattern id="grid" width="10" height="10" patternUnits="userSpaceOnUse">
                  <path d="M 10 0 L 0 0 0 10" fill="none" stroke="#111d33" strokeWidth="0.3" />
                </pattern>
              </defs>
              <rect width="100" height="90" fill="url(#grid)" />

              {/* Illustrative Coastline */}
              <path
                d="M 32 88 Q 45 75 58 66 T 76 44 T 94 12 L 100 12 L 100 90 Z"
                fill="#0a192f"
                opacity="0.7"
              />
              <path
                d="M 32 88 Q 45 75 58 66 T 76 44 T 94 12"
                fill="none"
                stroke="#1d4ed8"
                strokeWidth="0.45"
                strokeDasharray="1.5 1"
              />

              {/* Routes */}
              {SEED_ROUTES.map((route) => {
                const pts = route.waypoints.map((p) => `${p.x},${p.y}`).join(" ");
                const isSelected = route.id === selectedRoute.id;
                const stroke =
                  route.status === "Flooded"
                    ? "#f43f5e"
                    : route.status === "Restricted"
                      ? "#f59e0b"
                      : "#22d3ee";
                return (
                  <g
                    key={route.id}
                    onClick={() => setSelectedRouteId(route.id)}
                    className="cursor-pointer"
                  >
                    <polyline
                      points={pts}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={isSelected ? "1.1" : "0.55"}
                      strokeDasharray={route.status === "Flooded" ? "1.2 1.2" : undefined}
                      opacity={isSelected ? 1 : 0.45}
                    />
                  </g>
                );
              })}

              {/* Suppliers & Warehouses */}
              {showSuppliers &&
                state.suppliers.map((sup) => (
                  <g key={sup.id}>
                    <rect
                      x={sup.mapX - 1.1}
                      y={sup.mapY - 1.1}
                      width="2.2"
                      height="2.2"
                      rx="0.4"
                      fill="#10b981"
                      stroke="#052e16"
                      strokeWidth="0.3"
                    />
                    <text x={sup.mapX + 1.6} y={sup.mapY + 0.6} fontSize="2" fill="#6ee7b7">
                      {sup.id}
                    </text>
                  </g>
                ))}

              {/* Vehicles */}
              {showVehicles &&
                state.fleet
                  .filter((v) => v.status !== "Maintenance")
                  .slice(0, 14)
                  .map((v) => (
                    <circle
                      key={v.id}
                      cx={v.mapX}
                      cy={v.mapY}
                      r="0.9"
                      fill={v.status === "In Transit" ? "#38bdf8" : "#818cf8"}
                      opacity="0.85"
                    />
                  ))}

              {/* Active Emergencies */}
              {activeIncidents.map((inc) => (
                <g key={inc.id}>
                  <circle
                    cx={inc.mapX}
                    cy={inc.mapY}
                    r={inc.severity === "Critical" ? "2.1" : "1.5"}
                    fill={
                      inc.severity === "Critical"
                        ? "#f43f5e"
                        : inc.severity === "High"
                          ? "#f59e0b"
                          : "#38bdf8"
                    }
                    opacity="0.28"
                  />
                  <circle
                    cx={inc.mapX}
                    cy={inc.mapY}
                    r="1.05"
                    fill={
                      inc.severity === "Critical"
                        ? "#fb7185"
                        : inc.severity === "High"
                          ? "#fbbf24"
                          : "#7dd3fc"
                    }
                  />
                  <text
                    x={inc.mapX + 1.7}
                    y={inc.mapY - 0.8}
                    fontSize="2.2"
                    fontWeight="bold"
                    fill="#e2e8f0"
                  >
                    {inc.location}
                  </text>
                </g>
              ))}
            </svg>
          </div>

          <div className="flex flex-wrap gap-4 mt-3 text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> Critical Incident
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-400" /> High Incident
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded bg-emerald-500" /> Supplier / Depot
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-cyan-400" /> Passable Route
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-0.5 bg-rose-500" /> Flooded Corridor
            </span>
          </div>
        </Card>

        {/* Selection & Route Comparison */}
        <div className="space-y-4">
          <Card className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Navigation className="w-4 h-4 text-cyan-400" />
                <h3 className="text-sm font-semibold text-white">Selected Route Details</h3>
              </div>
              <StatusBadge value={selectedRoute.status} />
            </div>

            <div>
              <div className="text-xs font-semibold text-cyan-300">{selectedRoute.name}</div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                {selectedRoute.origin} → {selectedRoute.destination}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs">
              <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                <div className="text-[10px] text-slate-400">Distance</div>
                <div className="font-semibold text-white">{selectedRoute.distanceKm} km</div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                <div className="text-[10px] text-slate-400">Est. Time</div>
                <div className="font-semibold text-cyan-300">{selectedRoute.estimatedMinutes} min</div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                <div className="text-[10px] text-slate-400">Risk</div>
                <div className="font-semibold text-amber-300">{selectedRoute.riskLevel}</div>
              </div>
            </div>

            <div>
              <div className="text-[11px] font-semibold text-slate-300 mb-1">
                Known Restrictions (Simulated)
              </div>
              <ul className="space-y-1 text-xs text-slate-400 list-disc pl-4">
                {selectedRoute.restrictions.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>
          </Card>

          <Card className="p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300 mb-2.5">
              Compare Corridor Alternatives
            </h3>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {SEED_ROUTES.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setSelectedRouteId(r.id)}
                  className={`w-full text-left p-2.5 rounded-lg border transition-colors text-xs ${
                    r.id === selectedRoute.id
                      ? "bg-blue-950/50 border-cyan-500/50"
                      : "bg-slate-900/70 border-slate-800 hover:border-slate-700"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-slate-100 truncate">{r.name}</span>
                    <StatusBadge value={r.status} />
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1">
                    {r.distanceKm} km • ~{r.estimatedMinutes} min • {r.origin.split("—")[0]} → {r.destination}
                  </div>
                </button>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
