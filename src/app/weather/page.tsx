"use client";

import React, { useState } from "react";
import { CloudRain, Droplets, RefreshCw, Thermometer, Wind } from "lucide-react";
import { useResq } from "@/context/ResqContext";
import { Card, PageHeader, StatusBadge } from "@/components/ui/Primitives";

export default function WeatherIntelligencePage() {
  const { state, refreshSimulatedWeather } = useResq();
  const [riskFilter, setRiskFilter] = useState("All");

  const filtered = state.weather.filter((w) => riskFilter === "All" || w.riskLevel === riskFilter);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Weather Intelligence"
        subtitle="Simulated meteorological observations structured for future Open-Meteo API integration. Not live weather data."
        badge="Simulated Telemetry — Not Live"
        actions={
          <button
            type="button"
            onClick={refreshSimulatedWeather}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh Simulated Observations
          </button>
        }
      />

      <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex flex-wrap items-center justify-between gap-2">
        <span>
          <strong>Notice:</strong> Weather metrics below are seeded and simulated for demonstration. Connect{" "}
          <code className="px-1.5 py-0.5 rounded bg-slate-900/80 text-cyan-300">NEXT_PUBLIC_OPEN_METEO_URL</code>{" "}
          in production to ingest live Open-Meteo observations.
        </span>
        <select
          aria-label="Filter weather risk level"
          value={riskFilter}
          onChange={(e) => setRiskFilter(e.target.value)}
          className="px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-slate-200"
        >
          <option value="All">All Risk Levels</option>
          <option value="Severe">Severe</option>
          <option value="High">High</option>
          <option value="Moderate">Moderate</option>
          <option value="Low">Low</option>
        </select>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {filtered.map((w) => (
          <Card key={w.id} className="p-4 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-white">{w.location}</h3>
                  <p className="text-[11px] text-slate-400">{w.region}</p>
                </div>
                <StatusBadge value={w.riskLevel} />
              </div>

              <div className="mt-3 text-xs font-medium text-cyan-300">{w.condition}</div>

              <div className="grid grid-cols-2 gap-2.5 mt-3 text-xs">
                <div className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800 flex items-center gap-2">
                  <Thermometer className="w-4 h-4 text-amber-400 shrink-0" />
                  <div>
                    <div className="text-[10px] text-slate-400">Temp</div>
                    <div className="font-semibold text-slate-100">{w.temperatureC}°C</div>
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800 flex items-center gap-2">
                  <CloudRain className="w-4 h-4 text-cyan-400 shrink-0" />
                  <div>
                    <div className="text-[10px] text-slate-400">Rainfall</div>
                    <div className="font-semibold text-slate-100">{w.rainfallMmHr} mm/h</div>
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800 flex items-center gap-2">
                  <Droplets className="w-4 h-4 text-sky-400 shrink-0" />
                  <div>
                    <div className="text-[10px] text-slate-400">Humidity</div>
                    <div className="font-semibold text-slate-100">{w.humidityPct}%</div>
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800 flex items-center gap-2">
                  <Wind className="w-4 h-4 text-indigo-400 shrink-0" />
                  <div>
                    <div className="text-[10px] text-slate-400">Wind</div>
                    <div className="font-semibold text-slate-100">{w.windSpeedKmh} km/h</div>
                  </div>
                </div>
              </div>

              <div className="mt-3 space-y-1.5 text-[11px]">
                <div className="text-slate-300">
                  <span className="text-slate-500">24h Forecast:</span> {w.forecast24h}
                </div>
                <div className="text-slate-300">
                  <span className="text-slate-500">Ops Impact:</span> {w.operationalImpact}
                </div>
              </div>
            </div>

            <div className="pt-2.5 border-t border-slate-800/80 flex items-center justify-between text-[10px] text-slate-500">
              <span>Simulated timestamp</span>
              <span className="font-mono">{new Date(w.lastUpdated).toLocaleTimeString()}</span>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
