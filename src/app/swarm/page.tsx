"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bot,
  CheckCircle2,
  ClipboardCheck,
  CloudRain,
  Cpu,
  History,
  Map as MapIcon,
  Package,
  Play,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Truck,
} from "lucide-react";
import { useResq } from "@/context/ResqContext";
import { AgentId, SwarmRunRecord } from "@/types/resq";
import { Card, PageHeader, StatusBadge } from "@/components/ui/Primitives";

const AGENT_META: Array<{
  id: AgentId;
  name: string;
  role: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: "disaster-intel", name: "Agent 1 — Disaster Intelligence", role: "Incident Triage & Impact Analyst", icon: ShieldAlert },
  { id: "weather-intel", name: "Agent 2 — Weather Intelligence", role: "Meteorological Hazard Evaluator", icon: CloudRain },
  { id: "supply-mgmt", name: "Agent 3 — Supply Management", role: "Inventory & Supplier Coordinator", icon: Package },
  { id: "vehicle-intel", name: "Agent 4 — Vehicle Intelligence", role: "Fleet Capacity & Readiness Matcher", icon: Truck },
  { id: "route-intel", name: "Agent 5 — Route Intelligence", role: "Corridor & Restriction Analyst", icon: MapIcon },
  { id: "resource-opt", name: "Agent 6 — Resource Optimisation", role: "Multi-Constraint Allocation Engine", icon: Sliders },
  { id: "logistics-coord", name: "Agent 7 — Logistics Coordination", role: "Relief Plan Synthesizer", icon: ClipboardCheck },
  { id: "resq-copilot", name: "Agent 8 — RESQ Copilot", role: "Operator Briefing & Explainability", icon: Bot },
];

export default function SwarmPage() {
  const router = useRouter();
  const { state, runAiSwarm, submitSwarmPlanAsOrder } = useResq();

  const activeIncidents = useMemo(
    () =>
      state.incidents
        .filter((i) => i.status !== "Resolved")
        .sort((a, b) => b.priorityScore - a.priorityScore),
    [state.incidents]
  );

  const [selectedIncidentId, setSelectedIncidentId] = useState<string>(
    activeIncidents[0]?.id ?? ""
  );
  const [runningStep, setRunningStep] = useState<number>(-1);
  const [activeRun, setActiveRun] = useState<SwarmRunRecord | null>(
    state.swarmHistory[0] ?? null
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const incParam = params.get("incident");
    if (incParam && activeIncidents.some((i) => i.id === incParam)) {
      setSelectedIncidentId(incParam);
      return;
    }
    if (!selectedIncidentId && activeIncidents[0]) {
      setSelectedIncidentId(activeIncidents[0].id);
    }
  }, [activeIncidents, selectedIncidentId]);

  useEffect(() => {
    if (state.swarmHistory.length > 0 && !activeRun) {
      setActiveRun(state.swarmHistory[0]);
    }
  }, [activeRun, state.swarmHistory]);

  const handleActivateSwarm = () => {
    if (!selectedIncidentId) return;
    const res = runAiSwarm(selectedIncidentId);
    if (!res.ok || !res.data) return;

    const completedRun = res.data;
    setActiveRun(completedRun);
    setRunningStep(0);

    AGENT_META.forEach((_, idx) => {
      setTimeout(() => {
        setRunningStep(idx + 1);
      }, (idx + 1) * 160);
    });
  };

  const handleSubmitOrder = async () => {
    if (!activeRun) return;
    const res = await submitSwarmPlanAsOrder(activeRun.id);
    if (res.ok && res.data) {
      setActiveRun({ ...activeRun, proposedOrderId: res.data.id });
    }
  };

  const isAnimating = runningStep >= 0 && runningStep < AGENT_META.length;
  const liveRun = activeRun
    ? state.swarmHistory.find((s) => s.id === activeRun.id) ?? activeRun
    : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Agent Swarm"
        subtitle="Central orchestrator coordinating 8 specialised rules-based agents for disaster logistics planning."
        badge="SIMULATED AGENT EXECUTION — RULES-BASED DEMO"
      />

      {/* Orchestrator Control Bar */}
      <Card className="p-5 bg-gradient-to-r from-[#0d182e] via-[#0d1c36] to-[#0b1f33] border-cyan-500/30">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="flex-1 space-y-1.5">
            <label htmlFor="swarm-incident" className="block text-xs font-semibold text-cyan-300 uppercase tracking-wider">
              Select Target Emergency Incident
            </label>
            <select
              id="swarm-incident"
              value={selectedIncidentId}
              onChange={(e) => setSelectedIncidentId(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950/90 border border-slate-700 text-xs sm:text-sm text-slate-100 focus:outline-none focus:border-cyan-400"
            >
              {activeIncidents.map((inc) => (
                <option key={inc.id} value={inc.id}>
                  {inc.id} — {inc.title} ({inc.severity} • {inc.peopleAffected.toLocaleString()} affected)
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            disabled={isAnimating || !selectedIncidentId}
            onClick={handleActivateSwarm}
            className="inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-xl bg-gradient-to-r from-blue-600 via-cyan-500 to-teal-400 text-slate-950 font-bold text-xs sm:text-sm tracking-wide shadow-lg shadow-cyan-500/25 hover:brightness-110 disabled:opacity-60 transition-all shrink-0"
          >
            <Play className="w-4 h-4 fill-slate-950" />
            {isAnimating ? "COORDINATING 8 AGENTS..." : "ACTIVATE RESQ AI SWARM"}
          </button>
        </div>

        <div className="mt-3 text-[11px] text-slate-400 flex flex-wrap items-center justify-between gap-2">
          <span>
            Outputs are computed deterministically from your current local demo records (not a live Gemini API call).
          </span>
          <span className="font-mono text-cyan-300">
            {state.swarmHistory.length} execution(s) recorded
          </span>
        </div>
      </Card>

      {/* 8 Specialist Agent Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {AGENT_META.map((meta, idx) => {
          const Icon = meta.icon;
          const stepOutput = liveRun?.agentOutputs.find((a) => a.agentId === meta.id);

          let displayStatus: "Idle" | "Running" | "Completed" | "Warning" = "Idle";
          if (liveRun) {
            if (runningStep === -1 || runningStep > idx) {
              displayStatus = stepOutput?.status ?? "Completed";
            } else if (runningStep === idx) {
              displayStatus = "Running";
            } else {
              displayStatus = "Idle";
            }
          }

          return (
            <Card
              key={meta.id}
              className={`p-4 flex flex-col justify-between gap-3 transition-all ${
                displayStatus === "Running"
                  ? "border-cyan-400 shadow-cyan-500/20"
                  : displayStatus === "Completed" || displayStatus === "Warning"
                    ? "border-slate-700/90"
                    : "opacity-85"
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-lg bg-slate-900 border border-slate-700 text-cyan-400">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-xs font-semibold text-white">{meta.name}</h3>
                      <p className="text-[10px] text-slate-400">{meta.role}</p>
                    </div>
                  </div>
                  <StatusBadge value={displayStatus} />
                </div>

                {stepOutput && displayStatus !== "Idle" && displayStatus !== "Running" ? (
                  <div className="mt-3 space-y-2 text-[11px]">
                    <div className="p-2 rounded-lg bg-slate-950/80 border border-slate-800/80">
                      <span className="text-slate-500 font-semibold">Input:</span>{" "}
                      <span className="text-slate-300">{stepOutput.input}</span>
                    </div>
                    <div className="text-slate-300 leading-relaxed">
                      <span className="text-slate-500 font-semibold">Output:</span>{" "}
                      {stepOutput.output}
                    </div>
                    <div className="p-2 rounded-lg bg-cyan-950/30 border border-cyan-500/20 text-cyan-200">
                      <span className="font-semibold">Recommendation:</span>{" "}
                      {stepOutput.recommendation}
                    </div>
                  </div>
                ) : (
                  <p className="mt-4 text-[11px] text-slate-500 italic">
                    {displayStatus === "Running"
                      ? "Evaluating operational constraints..."
                      : "Awaiting swarm activation."}
                  </p>
                )}
              </div>

              {stepOutput && displayStatus !== "Idle" && displayStatus !== "Running" && (
                <div className="pt-2 border-t border-slate-800/70 flex justify-between text-[10px] text-slate-500 font-mono">
                  <span>Rules-based engine</span>
                  <span>{stepOutput.durationMs}ms</span>
                </div>
              )}
            </Card>
          );
        })}
      </div>

      {/* Consolidated Relief Plan & Human Approval Gate */}
      {liveRun && runningStep >= AGENT_META.length && (
        <Card className="p-5 border-cyan-500/40 bg-gradient-to-b from-[#0e1a32] to-[#0a1323]">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-slate-800">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Cpu className="w-4 h-4 text-cyan-400" />
                <h2 className="text-base font-semibold text-white">
                  Consolidated Relief Plan — {liveRun.incidentTitle}
                </h2>
                <StatusBadge value={liveRun.priorityCategory} variant="low-sev" />
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Swarm Run {liveRun.id} • SIMULATED AGENT EXECUTION — RULES-BASED DEMO • Requires human approval before dispatch.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {liveRun.proposedOrderId ? (
                <Link
                  href="/orders"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Order {liveRun.proposedOrderId} Submitted — Review & Approve →
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={handleSubmitOrder}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                >
                  <ShieldCheck className="w-4 h-4" />
                  Submit Plan for Human Approval
                </button>
              )}
              <button
                type="button"
                onClick={() => router.push("/orders")}
                className="px-3.5 py-2 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 text-xs font-medium"
              >
                Open Relief Orders
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3 mt-4 text-xs">
            <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-800">
              <div className="text-slate-400">Priority Score</div>
              <div className="text-lg font-bold text-cyan-300 mt-0.5">
                {liveRun.priorityScore} / 100
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-800">
              <div className="text-slate-400">Recommended Supplier</div>
              <div className="text-sm font-semibold text-white mt-1">
                {liveRun.recommendedSupplierName ?? "Central Hub"}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-800">
              <div className="text-slate-400">Recommended Vehicle</div>
              <div className="text-sm font-semibold text-emerald-300 font-mono mt-1">
                {liveRun.recommendedVehicleCallSign ?? "Pending Allocation"}
              </div>
            </div>
            <div className="p-3 rounded-lg bg-slate-900/90 border border-slate-800">
              <div className="text-slate-400">Illustrative Route & ETA</div>
              <div className="text-sm font-semibold text-cyan-300 mt-1">
                {liveRun.recommendedRouteName} (~{liveRun.estimatedEtaMinutes} min)
              </div>
            </div>
          </div>

          <div className="mt-4 p-3.5 rounded-lg bg-slate-950/70 border border-slate-800 text-xs text-slate-200 leading-relaxed">
            {liveRun.consolidatedPlan}
          </div>
        </Card>
      )}

      {/* Execution History */}
      {state.swarmHistory.length > 0 && (
        <Card className="p-5">
          <div className="flex items-center gap-2 mb-3">
            <History className="w-4 h-4 text-cyan-400" />
            <h3 className="text-sm font-semibold text-white">Swarm Execution History</h3>
          </div>
          <div className="space-y-2">
            {state.swarmHistory.map((run) => (
              <button
                key={run.id}
                type="button"
                onClick={() => {
                  setActiveRun(run);
                  setRunningStep(AGENT_META.length);
                }}
                className="w-full text-left p-3 rounded-lg bg-slate-900/80 border border-slate-800 hover:border-cyan-500/40 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <span className="font-mono font-semibold text-cyan-300">{run.id}</span>{" "}
                  <span className="text-slate-200 font-medium">— {run.incidentTitle}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-slate-400">Score {run.priorityScore}</span>
                  {run.proposedOrderId && (
                    <span className="px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-300 font-mono text-[11px]">
                      {run.proposedOrderId}
                    </span>
                  )}
                  <span className="text-[11px] text-slate-500">
                    {new Date(run.timestamp).toLocaleTimeString()}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
