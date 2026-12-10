import { SEED_ROUTES } from "@/data/seed";
import {
  AgentStepOutput,
  CopilotMessage,
  Incident,
  ResqStoreState,
  RouteAlternative,
  SeverityLevel,
  StockStatus,
  SupplyCategory,
  SupplyItem,
  SwarmRunRecord,
  WeatherObservation,
  WeatherRiskLevel,
} from "@/types/resq";

export function computeStockStatus(available: number, minThreshold: number): StockStatus {
  if (available <= minThreshold * 0.45) return "Critical";
  if (available < minThreshold) return "Low";
  if (available < minThreshold * 1.5) return "Adequate";
  return "Optimal";
}

export function calculateIncidentPriorityScore(
  severity: SeverityLevel,
  peopleAffected: number,
  weatherRisk: WeatherRiskLevel
): number {
  const sevBase: Record<SeverityLevel, number> = {
    Critical: 52,
    High: 38,
    Medium: 24,
    Low: 12,
  };
  const wxBonus: Record<WeatherRiskLevel, number> = {
    Severe: 18,
    High: 12,
    Moderate: 6,
    Low: 2,
  };
  const popScore = Math.min(30, Math.round(Math.log10(Math.max(peopleAffected, 10)) * 7));
  return Math.min(99, sevBase[severity] + wxBonus[weatherRisk] + popScore);
}

export function findMatchingWeather(
  incident: Incident,
  weatherList: WeatherObservation[]
): WeatherObservation {
  const exact = weatherList.find(
    (w) =>
      incident.location.toLowerCase().includes(w.location.toLowerCase()) ||
      w.location.toLowerCase().includes(incident.location.toLowerCase()) ||
      w.region.toLowerCase() === incident.region.toLowerCase()
  );
  return exact ?? weatherList[0];
}

export function findRoutesForDestination(destination: string): RouteAlternative[] {
  const lower = destination.toLowerCase();
  const matches = SEED_ROUTES.filter(
    (r) =>
      lower.includes(r.destination.toLowerCase().split(" ")[0]) ||
      r.destination.toLowerCase().includes(lower.split(" ")[0])
  );
  return matches.length > 0 ? matches : [SEED_ROUTES[0], SEED_ROUTES[2]];
}

export interface WhatIfParams {
  rainfallIncreasePct: number; // 0 to 100
  unavailableVehiclesCount: number; // 0 to 5
  demandSurgePct: number; // 0 to 100
}

export interface OptimizationAnalysis {
  priorityScore: number;
  priorityCategory: SeverityLevel;
  recommendedSupplies: {
    supplyItemId: string;
    itemName: string;
    category: SupplyCategory;
    requestedQty: number;
    allocatableQty: number;
    shortage: number;
  }[];
  suggestedSupplier: {
    id: string;
    name: string;
    reliabilityScore: number;
    responseTimeHrs: number;
  } | null;
  suggestedVehicle: {
    id: string;
    callSign: string;
    type: string;
    capacityUnits: number;
    currentLocation: string;
  } | null;
  routeEstimate: {
    routeName: string;
    distanceKm: number;
    estimatedMinutes: number;
    riskNote: string;
  };
  explanation: string[];
}

export function computeOptimizationPlan(
  incident: Incident,
  state: ResqStoreState,
  whatIf: WhatIfParams = { rainfallIncreasePct: 0, unavailableVehiclesCount: 0, demandSurgePct: 0 }
): OptimizationAnalysis {
  const wx = findMatchingWeather(incident, state.weather);
  const adjustedRainfall = wx.rainfallMmHr * (1 + whatIf.rainfallIncreasePct / 100);
  const effectiveWxRisk: WeatherRiskLevel =
    adjustedRainfall >= 30 || wx.riskLevel === "Severe"
      ? "Severe"
      : adjustedRainfall >= 18 || wx.riskLevel === "High"
        ? "High"
        : wx.riskLevel;

  const priorityScore = calculateIncidentPriorityScore(
    incident.severity,
    Math.round(incident.peopleAffected * (1 + whatIf.demandSurgePct / 100)),
    effectiveWxRisk
  );

  const priorityCategory: SeverityLevel =
    priorityScore >= 85
      ? "Critical"
      : priorityScore >= 68
        ? "High"
        : priorityScore >= 45
          ? "Medium"
          : "Low";

  const recommendedSupplies = incident.requiredResources.map((req) => {
    const scaledQty = Math.ceil(req.quantity * (1 + whatIf.demandSurgePct / 100));
    const candidates = state.inventory
      .filter((item) => item.category === req.category)
      .sort((a, b) => b.availableStock - a.availableStock);
    const bestItem = candidates[0];
    if (!bestItem) {
      return {
        supplyItemId: "",
        itemName: `${req.category} (No Depot Record)`,
        category: req.category,
        requestedQty: scaledQty,
        allocatableQty: 0,
        shortage: scaledQty,
      };
    }
    const allocatableQty = Math.min(scaledQty, bestItem.availableStock);
    return {
      supplyItemId: bestItem.id,
      itemName: bestItem.name,
      category: req.category,
      requestedQty: scaledQty,
      allocatableQty,
      shortage: Math.max(0, scaledQty - allocatableQty),
    };
  });

  const primaryCat = incident.requiredResources[0]?.category ?? "Drinking Water";
  const suitableSuppliers = state.suppliers
    .filter((s) => s.availabilityStatus !== "Unavailable" && s.categories.includes(primaryCat))
    .sort((a, b) => {
      if (a.availabilityStatus !== b.availabilityStatus) {
        return a.availabilityStatus === "Available" ? -1 : 1;
      }
      return b.reliabilityScore - a.reliabilityScore;
    });
  const bestSupplier = suitableSuppliers[0] ?? state.suppliers[0] ?? null;

  const totalUnitsNeeded = recommendedSupplies.reduce((acc, s) => acc + s.allocatableQty, 0);
  const availableVehicles = state.fleet
    .filter((v) => v.status === "Available")
    .sort((a, b) => {
      const aFits = a.capacityUnits >= totalUnitsNeeded ? 1 : 0;
      const bFits = b.capacityUnits >= totalUnitsNeeded ? 1 : 0;
      if (aFits !== bFits) return bFits - aFits;
      return b.capacityUnits - a.capacityUnits;
    });

  // Apply what-if unavailable vehicles simulation
  const remainingVehicles = availableVehicles.slice(
    Math.min(whatIf.unavailableVehiclesCount, availableVehicles.length)
  );
  const bestVehicle = remainingVehicles[0] ?? null;

  const routes = findRoutesForDestination(incident.location);
  const passableRoute =
    routes.find((r) => r.status !== "Flooded" && r.recommended) ??
    routes.find((r) => r.status !== "Flooded") ??
    routes[0];

  const weatherDelayFactor = 1 + (whatIf.rainfallIncreasePct / 100) * 0.45;
  const adjustedMinutes = Math.round(passableRoute.estimatedMinutes * weatherDelayFactor);

  const explanation: string[] = [
    `Priority score ${priorityScore}/100 (${priorityCategory}) computed from ${incident.severity} severity, ${incident.peopleAffected.toLocaleString()} affected residents, and ${effectiveWxRisk} weather risk (${adjustedRainfall.toFixed(1)} mm/hr simulated rain).`,
    recommendedSupplies.some((s) => s.shortage > 0)
      ? `Partial shortage detected on ${recommendedSupplies.filter((s) => s.shortage > 0).map((s) => s.category).join(", ")}; supplier backup replenishment recommended.`
      : `All ${recommendedSupplies.length} requested supply categories can be fulfilled from existing available depot stock.`,
    bestVehicle
      ? `Selected ${bestVehicle.callSign} (${bestVehicle.type}, ${bestVehicle.capacityUnits} unit cap) stationed at ${bestVehicle.currentLocation}${whatIf.unavailableVehiclesCount > 0 ? ` after simulating ${whatIf.unavailableVehiclesCount} vehicle outage(s)` : ""}.`
      : `No available vehicle remaining under simulated constraints; immediate fleet reassignment or mutual-aid truck required.`,
    `Route "${passableRoute.name}" (${passableRoute.distanceKm} km, ~${adjustedMinutes} min simulated ETA) prioritized over higher-risk/flooded corridors.`,
  ];

  return {
    priorityScore,
    priorityCategory,
    recommendedSupplies,
    suggestedSupplier: bestSupplier
      ? {
          id: bestSupplier.id,
          name: bestSupplier.name,
          reliabilityScore: bestSupplier.reliabilityScore,
          responseTimeHrs: bestSupplier.responseTimeHrs,
        }
      : null,
    suggestedVehicle: bestVehicle
      ? {
          id: bestVehicle.id,
          callSign: bestVehicle.callSign,
          type: bestVehicle.type,
          capacityUnits: bestVehicle.capacityUnits,
          currentLocation: bestVehicle.currentLocation,
        }
      : null,
    routeEstimate: {
      routeName: passableRoute.name,
      distanceKm: passableRoute.distanceKm,
      estimatedMinutes: adjustedMinutes,
      riskNote: passableRoute.restrictions.join("; ") || "Standard monsoon caution",
    },
    explanation,
  };
}

export function executeSwarmOrchestration(
  incident: Incident,
  state: ResqStoreState
): SwarmRunRecord {
  const wx = findMatchingWeather(incident, state.weather);
  const opt = computeOptimizationPlan(incident, state);
  const routes = findRoutesForDestination(incident.location);
  const floodedCount = routes.filter((r) => r.status === "Flooded").length;

  const primarySupply = opt.recommendedSupplies[0];
  const shortageItems = opt.recommendedSupplies.filter((s) => s.shortage > 0);

  const agentOutputs: AgentStepOutput[] = [
    {
      agentId: "disaster-intel",
      agentName: "Agent 1 — Disaster Intelligence",
      role: "Incident Triage & Impact Analyst",
      status: "Completed",
      input: `${incident.id}: ${incident.title} (${incident.severity}, ${incident.peopleAffected.toLocaleString()} affected)`,
      output: `Assessed ${incident.category} event in ${incident.location} (${incident.region}). Computed urgency score ${opt.priorityScore}/100.`,
      recommendation: `Classify as ${opt.priorityCategory} operational priority; mobilize immediate sector relief.`,
      durationMs: 240,
    },
    {
      agentId: "weather-intel",
      agentName: "Agent 2 — Weather Intelligence",
      role: "Meteorological Hazard Evaluator",
      status: wx.riskLevel === "Severe" ? "Warning" : "Completed",
      input: `Simulated obs for ${wx.location}: ${wx.rainfallMmHr} mm/hr, wind ${wx.windSpeedKmh} km/h, ${wx.condition}`,
      output: `Weather risk ${wx.riskLevel}. 24h outlook: ${wx.forecast24h}.`,
      recommendation: `${wx.operationalImpact}. Use high-clearance routing and waterproof staging.`,
      durationMs: 210,
    },
    {
      agentId: "supply-mgmt",
      agentName: "Agent 3 — Supply Management",
      role: "Inventory & Supplier Coordinator",
      status: shortageItems.length > 0 ? "Warning" : "Completed",
      input: `Requested: ${incident.requiredResources.map((r) => `${r.quantity} ${r.category}`).join(", ")}`,
      output: `Depot check across ${state.inventory.length} SKUs. Primary allocation: ${primarySupply ? `${primarySupply.allocatableQty} units of ${primarySupply.itemName}` : "N/A"}.`,
      recommendation:
        shortageItems.length > 0
          ? `Reserve available depot stock and trigger ${opt.suggestedSupplier?.name ?? "partner supplier"} backup for ${shortageItems.map((s) => `${s.shortage} ${s.category}`).join(", ")}.`
          : `All requested supplies available in stock. Partner supplier ${opt.suggestedSupplier?.name ?? "N/A"} (${opt.suggestedSupplier?.reliabilityScore ?? 90}% reliability) standing by.`,
      durationMs: 280,
    },
    {
      agentId: "vehicle-intel",
      agentName: "Agent 4 — Vehicle Intelligence",
      role: "Fleet Capacity & Readiness Matcher",
      status: opt.suggestedVehicle ? "Completed" : "Warning",
      input: `Evaluating ${state.fleet.filter((v) => v.status === "Available").length} available vehicles out of ${state.fleet.length} total fleet units`,
      output: opt.suggestedVehicle
        ? `Matched ${opt.suggestedVehicle.callSign} (${opt.suggestedVehicle.type}, ${opt.suggestedVehicle.capacityUnits} unit cap) at ${opt.suggestedVehicle.currentLocation}.`
        : "No idle vehicle matches payload threshold.",
      recommendation: opt.suggestedVehicle
        ? `Assign ${opt.suggestedVehicle.callSign} upon Duty Officer approval.`
        : "Reallocate a vehicle from lower-priority staging or request mutual aid.",
      durationMs: 195,
    },
    {
      agentId: "route-intel",
      agentName: "Agent 5 — Route Intelligence",
      role: "Corridor & Restriction Analyst",
      status: floodedCount > 0 ? "Warning" : "Completed",
      input: `Comparing ${routes.length} illustrative corridors to ${incident.location}`,
      output: `Selected "${opt.routeEstimate.routeName}" (${opt.routeEstimate.distanceKm} km, ~${opt.routeEstimate.estimatedMinutes} min simulated ETA). ${floodedCount} alternate corridor(s) flagged Flooded.`,
      recommendation: `Dispatch via ${opt.routeEstimate.routeName}; note restrictions: ${opt.routeEstimate.riskNote}. (Illustrative estimate only)`,
      durationMs: 230,
    },
    {
      agentId: "resource-opt",
      agentName: "Agent 6 — Resource Optimisation",
      role: "Multi-Constraint Allocation Engine",
      status: "Completed",
      input: `Joint constraints: Priority ${opt.priorityScore}, Weather ${wx.riskLevel}, Fleet & Depot limits`,
      output: opt.explanation.join(" "),
      recommendation: `Lock priority tier ${opt.priorityCategory} and reserve primary relief payload without depleting critical buffers below safe floors.`,
      durationMs: 260,
    },
    {
      agentId: "logistics-coord",
      agentName: "Agent 7 — Logistics Coordination",
      role: "Relief Plan Synthesizer",
      status: "Completed",
      input: "Synthesizing specialist agent outputs into actionable relief order",
      output: `Prepared coordinated relief plan for ${incident.id} (${incident.location}) with ${opt.suggestedVehicle?.callSign ?? "TBD vehicle"} via ${opt.routeEstimate.routeName}.`,
      recommendation: "Submit proposed Relief Order to Awaiting Approval queue for human Duty Officer sign-off.",
      durationMs: 220,
    },
    {
      agentId: "resq-copilot",
      agentName: "Agent 8 — RESQ Copilot",
      role: "Operator Briefing & Explainability",
      status: "Completed",
      input: "Consolidated swarm execution telemetry",
      output: `Executive brief ready: ${opt.priorityCategory} response plan for ${incident.title} requires human approval before dispatch.`,
      recommendation: "Review proposed order quantities, verify field weather advisory, and click Approve to authorize dispatch.",
      durationMs: 150,
    },
  ];

  const consolidatedPlan = `Coordinated Relief Plan for ${incident.id} (${incident.location}): Allocate ${opt.recommendedSupplies
    .map((s) => `${s.allocatableQty} ${s.category}`)
    .join(" + ")} via ${opt.suggestedSupplier?.name ?? "Central Hub"}, assign ${
    opt.suggestedVehicle?.callSign ?? "pending vehicle"
  }, and route along ${opt.routeEstimate.routeName} (~${opt.routeEstimate.estimatedMinutes} min simulated ETA). Human approval required prior to dispatch.`;

  return {
    id: `SWM-${Date.now().toString().slice(-6)}`,
    incidentId: incident.id,
    incidentTitle: incident.title,
    timestamp: new Date().toISOString(),
    priorityScore: opt.priorityScore,
    priorityCategory: opt.priorityCategory,
    recommendedSupplies: opt.recommendedSupplies.map((s) => ({
      supplyItemId: s.supplyItemId,
      itemName: s.itemName,
      category: s.category,
      quantity: s.allocatableQty > 0 ? s.allocatableQty : s.requestedQty,
      shortage: s.shortage,
    })),
    recommendedSupplierId: opt.suggestedSupplier?.id ?? null,
    recommendedSupplierName: opt.suggestedSupplier?.name ?? null,
    recommendedVehicleId: opt.suggestedVehicle?.id ?? null,
    recommendedVehicleCallSign: opt.suggestedVehicle?.callSign ?? null,
    recommendedRouteName: opt.routeEstimate.routeName,
    estimatedEtaMinutes: opt.routeEstimate.estimatedMinutes,
    explanation: opt.explanation.join(" "),
    consolidatedPlan,
    proposedOrderId: null,
    agentOutputs,
  };
}

export function queryResqCopilot(
  prompt: string,
  state: ResqStoreState
): Omit<CopilotMessage, "id" | "timestamp" | "role"> {
  const q = prompt.toLowerCase();

  const activeIncidents = state.incidents
    .filter((i) => i.status !== "Resolved")
    .sort((a, b) => b.priorityScore - a.priorityScore);
  const criticalIncidents = activeIncidents.filter((i) => i.severity === "Critical");
  const lowStockItems = state.inventory.filter(
    (item) => item.availableStock < item.minThreshold
  );
  const availableVehicles = state.fleet.filter((v) => v.status === "Available");
  const awaitingApproval = state.orders.filter((o) => o.status === "Awaiting Approval");
  const pendingOrders = state.orders.filter(
    (o) => !["Delivered", "Rejected", "Cancelled"].includes(o.status)
  );
  const deliveredOrders = state.orders.filter((o) => o.status === "Delivered");

  if (q.includes("highest priority") || q.includes("top incident") || q.includes("most urgent")) {
    const top = activeIncidents[0];
    if (!top) {
      return {
        content: "There are currently no active unresolved incidents in the demo dataset.",
        citations: [{ label: "Emergency Intelligence", href: "/emergencies" }],
      };
    }
    const runnerUp = activeIncidents[1];
    return {
      content: `Based on current demo records, **${top.id} — ${top.title}** holds the highest priority score (**${top.priorityScore}/100**, Severity: **${top.severity}**, Status: **${top.status}**), affecting approximately **${top.peopleAffected.toLocaleString()}** people in **${top.location}** under **${top.weatherRisk}** weather risk.${
        runnerUp
          ? `\n\nNext highest is **${runnerUp.id} — ${runnerUp.title}** (Score: **${runnerUp.priorityScore}/100**, ${runnerUp.peopleAffected.toLocaleString()} affected).`
          : ""
      }`,
      citations: [
        { label: "Open Emergency Intelligence", href: "/emergencies" },
        { label: "Activate AI Swarm", href: "/swarm" },
      ],
    };
  }

  if (q.includes("low") || q.includes("shortage") || q.includes("stock") || q.includes("supply") || q.includes("supplies")) {
    const totalAvail = state.inventory.reduce((s, i) => s + i.availableStock, 0);
    if (lowStockItems.length === 0) {
      return {
        content: `All ${state.inventory.length} tracked supply items are currently above their minimum threshold. Total available stock is **${totalAvail.toLocaleString()}** units.`,
        citations: [{ label: "Supply Inventory", href: "/inventory" }],
      };
    }
    const lines = lowStockItems
      .map(
        (i) =>
          `- **${i.name}** (${i.id}): **${i.availableStock} ${i.unit}** available vs threshold ${i.minThreshold} (${i.stockStatus}) at ${i.warehouse}`
      )
      .join("\n");
    return {
      content: `Currently **${lowStockItems.length}** supply item(s) are below minimum safety thresholds (out of **${totalAvail.toLocaleString()}** total available units):\n\n${lines}`,
      citations: [
        { label: "Manage Supply Inventory", href: "/inventory" },
        { label: "Check Suppliers", href: "/suppliers" },
      ],
    };
  }

  if (q.includes("vehicle") || q.includes("fleet") || q.includes("truck") || q.includes("available")) {
    const inTransit = state.fleet.filter((v) => v.status === "In Transit").length;
    const assigned = state.fleet.filter((v) => v.status === "Assigned").length;
    const maint = state.fleet.filter((v) => v.status === "Maintenance").length;
    const sampleAvail = availableVehicles
      .slice(0, 5)
      .map((v) => `- **${v.callSign}** (${v.type}, ${v.capacityUnits} cap) — ${v.currentLocation}`)
      .join("\n");
    return {
      content: `Fleet status across **${state.fleet.length}** registered vehicles (**${state.fleet.length - maint}** active):\n- **Available:** ${availableVehicles.length}\n- **Assigned:** ${assigned}\n- **In Transit:** ${inTransit}\n- **Maintenance:** ${maint}\n\nReady for immediate dispatch:\n${sampleAvail}`,
      citations: [{ label: "Open Fleet Management", href: "/fleet" }],
    };
  }

  if (q.includes("awaiting approval") || q.includes("approval") || q.includes("pending order")) {
    if (awaitingApproval.length === 0) {
      return {
        content: `There are **0** orders currently in **Awaiting Approval** status. Total open/pending orders across all pre-delivery stages: **${pendingOrders.length}**.`,
        citations: [{ label: "Relief Orders", href: "/orders" }],
      };
    }
    const list = awaitingApproval
      .map(
        (o) =>
          `- **${o.id}** → ${o.destination} (${o.priority}): ${o.items.map((it) => `${it.quantity} × ${it.itemName}`).join(", ")}`
      )
      .join("\n");
    return {
      content: `**${awaitingApproval.length}** relief order(s) require Duty Officer human approval before dispatch:\n\n${list}\n\n*(Policy: Unapproved orders cannot be dispatched.)*`,
      citations: [{ label: "Review & Approve Orders", href: "/orders" }],
    };
  }

  if (q.includes("allocation") || q.includes("explain") || q.includes("optimi") || q.includes("swarm")) {
    const latestSwarm = state.swarmHistory[0];
    if (latestSwarm) {
      return {
        content: `Latest RESQ AI Swarm run (**${latestSwarm.id}**) for **${latestSwarm.incidentTitle}** calculated Priority **${latestSwarm.priorityScore}/100 (${latestSwarm.priorityCategory})**.\n\n**Explanation:** ${latestSwarm.explanation}\n\n**Plan:** ${latestSwarm.consolidatedPlan}`,
        citations: [
          { label: "AI Agent Swarm", href: "/swarm" },
          { label: "Resource Optimisation", href: "/optimisation" },
        ],
      };
    }
    const top = activeIncidents[0];
    if (top) {
      const opt = computeOptimizationPlan(top, state);
      return {
        content: `Rules-based optimisation for top incident **${top.id} (${top.location})**:\n- **Priority Score:** ${opt.priorityScore}/100 (${opt.priorityCategory})\n- **Suggested Vehicle:** ${opt.suggestedVehicle?.callSign ?? "None available"}\n- **Suggested Route:** ${opt.routeEstimate.routeName} (${opt.routeEstimate.distanceKm} km, ~${opt.routeEstimate.estimatedMinutes} min simulated)\n\n**Reasoning:** ${opt.explanation.join(" ")}`,
        citations: [
          { label: "Resource Optimisation", href: "/optimisation" },
          { label: "Run Full Swarm", href: "/swarm" },
        ],
      };
    }
  }

  // Default / "summarise current emergency operations"
  const totalAvailUnits = state.inventory.reduce((s, i) => s + i.availableStock, 0);
  const severeWx = state.weather.filter((w) => w.riskLevel === "Severe" || w.riskLevel === "High");
  return {
    content: `**RESQ AI Operational Summary (Simulated Demo Data):**\n- **Active Emergencies:** ${activeIncidents.length} (${criticalIncidents.length} Critical)\n- **Top Incident:** ${activeIncidents[0]?.id ?? "None"} — ${activeIncidents[0]?.title ?? "N/A"}\n- **Available Supplies:** ${totalAvailUnits.toLocaleString()} units (${lowStockItems.length} item(s) below threshold)\n- **Fleet Readiness:** ${availableVehicles.length} vehicles available (${state.fleet.filter((v) => v.status !== "Maintenance").length} active total)\n- **Relief Orders:** ${pendingOrders.length} active/pending (${awaitingApproval.length} awaiting human approval) & ${deliveredOrders.length} completed deliveries\n- **Weather Alerts:** ${severeWx.length} stations reporting High or Severe risk.`,
    citations: [
      { label: "Command Centre", href: "/" },
      { label: "Emergency Intelligence", href: "/emergencies" },
      { label: "Relief Orders", href: "/orders" },
    ],
  };
}
