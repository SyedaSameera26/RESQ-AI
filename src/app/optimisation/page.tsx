"use client";

import React, { useMemo, useState } from "react";
import { RotateCcw, Sliders } from "lucide-react";
import { useResq } from "@/context/ResqContext";
import { computeOptimizationPlan } from "@/lib/engines";
import { Card, PageHeader, StatusBadge } from "@/components/ui/Primitives";

export default function ResourceOptimisationPage() {
  const { state } = useResq();

  const activeIncidents = useMemo(
    () =>
      state.incidents
        .filter((i) => i.status !== "Resolved")
        .sort((a, b) => b.priorityScore - a.priorityScore),
    [state.incidents]
  );

  const [incidentId, setIncidentId] = useState(activeIncidents[0]?.id ?? "");
  const [rainfallIncreasePct, setRainfallIncreasePct] = useState(0);
  const [unavailableVehiclesCount, setUnavailableVehiclesCount] = useState(0);
  const [demandSurgePct, setDemandSurgePct] = useState(0);

  const selectedIncident =
    activeIncidents.find((i) => i.id === incidentId) ?? activeIncidents[0];

  const analysis = useMemo(() => {
    if (!selectedIncident) return null;
    return computeOptimizationPlan(selectedIncident, state, {
      rainfallIncreasePct,
      unavailableVehiclesCount,
      demandSurgePct,
    });
  }, [demandSurgePct, rainfallIncreasePct, selectedIncident, state, unavailableVehiclesCount]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Resource Optimisation & What-If Simulator"
        subtitle="Transparent rules-based allocation engine weighing severity, affected population, stock, fleet capacity, distance, and weather risk."
        badge="Illustrative Demo Analysis"
      />

      {/* Interactive What-If Simulator */}
      <Card className="p-5 border-cyan-500/30">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-cyan-400" />
            <h2 className="text-sm font-semibold text-white">Interactive What-If Scenario Simulator</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setRainfallIncreasePct(0);
              setUnavailableVehiclesCount(0);
              setDemandSurgePct(0);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Scenario
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
          <div>
            <label className="block text-slate-300 mb-1.5 font-medium">Target Incident</label>
            <select
              value={selectedIncident?.id ?? ""}
              onChange={(e) => setIncidentId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 text-slate-100"
            >
              {activeIncidents.map((inc) => (
                <option key={inc.id} value={inc.id}>
                  {inc.id} — {inc.location} ({inc.severity})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="flex justify-between text-slate-300 mb-1.5">
              <span>Rainfall Intensity Surge</span>
              <span className="font-mono text-cyan-300">+{rainfallIncreasePct}%</span>
            </label>
            <input
              type="range"
              min={0}
              max={100}
              step={10}
              value={rainfallIncreasePct}
              onChange={(e) => setRainfallIncreasePct(Number(e.target.value))}
              className="w-full accent-cyan-400"
            />
          </div>

          <div>
            <label className="flex justify-between text-slate-300 mb-1.5">
              <span>Vehicles Taken Offline</span>
              <span className="font-mono text-amber-300">{unavailableVehiclesCount} vehicle(s)</span>
            </label>
            <input
              type="range"
              min={0}
              max={5}
              step={1}
              value={unavailableVehiclesCount}
              onChange={(e) => setUnavailableVehiclesCount(Number(e.target.value))}
              className="w-full accent-amber-400"
            />
          </div>

          <div>
            <label className="flex justify-between text-slate-300 mb-1.5">
              <span>Relief Demand Surge</span>
              <span className="font-mono text-rose-300">+{demandSurgePct}%</span>
            </label>
            <input
              type="range"
              min={0}
              max={100}
              step={10}
              value={demandSurgePct}
              onChange={(e) => setDemandSurgePct(Number(e.target.value))}
              className="w-full accent-rose-400"
            />
          </div>
        </div>
      </Card>

      {analysis && selectedIncident && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="p-4">
              <div className="text-xs text-slate-400">Priority Score & Tier</div>
              <div className="mt-2 flex items-center gap-3">
                <span className="text-2xl font-bold text-cyan-300 font-mono">
                  {analysis.priorityScore}/100
                </span>
                <StatusBadge value={analysis.priorityCategory} variant="low-sev" />
              </div>
            </Card>
            <Card className="p-4">
              <div className="text-xs text-slate-400">Suggested Supplier</div>
              <div className="mt-2 text-sm font-semibold text-white">
                {analysis.suggestedSupplier?.name ?? "Central Depot"}
              </div>
              <div className="text-[11px] text-emerald-300 mt-0.5">
                {analysis.suggestedSupplier
                  ? `${analysis.suggestedSupplier.reliabilityScore}% reliability • ~${analysis.suggestedSupplier.responseTimeHrs}h lead`
                  : "Internal stock"}
              </div>
            </Card>
            <Card className="p-4">
              <div className="text-xs text-slate-400">Suggested Vehicle</div>
              <div className="mt-2 text-sm font-semibold text-cyan-300 font-mono">
                {analysis.suggestedVehicle?.callSign ?? "None Available"}
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                {analysis.suggestedVehicle
                  ? `${analysis.suggestedVehicle.type} (${analysis.suggestedVehicle.capacityUnits} cap)`
                  : "Reallocation needed"}
              </div>
            </Card>
            <Card className="p-4">
              <div className="text-xs text-slate-400">Simulated Route Estimate</div>
              <div className="mt-2 text-sm font-semibold text-white">
                {analysis.routeEstimate.routeName}
              </div>
              <div className="text-[11px] text-cyan-300 mt-0.5">
                {analysis.routeEstimate.distanceKm} km • ~{analysis.routeEstimate.estimatedMinutes} min ETA
              </div>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <Card className="p-5">
              <h3 className="text-sm font-semibold text-white mb-3">
                Recommended Supply Allocation
              </h3>
              <div className="space-y-2.5 text-xs">
                {analysis.recommendedSupplies.map((s, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="font-semibold text-slate-100">{s.itemName}</div>
                      <div className="text-[11px] text-slate-400">
                        Category: {s.category} • Requested: {s.requestedQty}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-mono font-bold text-cyan-300">
                        {s.allocatableQty} allocated
                      </div>
                      {s.shortage > 0 && (
                        <div className="text-[11px] text-rose-400">
                          Shortage: {s.shortage}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-5">
              <h3 className="text-sm font-semibold text-white mb-3">
                Transparent Decision Explanation (Illustrative)
              </h3>
              <ul className="space-y-2.5 text-xs text-slate-300">
                {analysis.explanation.map((line, i) => (
                  <li
                    key={i}
                    className="p-3 rounded-lg bg-slate-900/80 border border-slate-800 leading-relaxed"
                  >
                    {line}
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
