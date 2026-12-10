import { createSeedState } from "@/data/seed";
import { ResqStoreState } from "@/types/resq";

const STORAGE_KEY = "resq_ai_demo_state_v1";

export interface ResqDataService {
  loadState(): ResqStoreState;
  saveState(state: ResqStoreState): void;
  resetState(): ResqStoreState;
  getIntegrationStatus(): {
    mode: "DEMO_LOCAL_STORAGE";
    firebaseConfigured: boolean;
    geminiConfigured: boolean;
    openMeteoUrl: string;
    googleMapsConfigured: boolean;
  };
}

class LocalStorageResqService implements ResqDataService {
  loadState(): ResqStoreState {
    if (typeof window === "undefined") {
      return createSeedState();
    }
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const seed = createSeedState();
        this.saveState(seed);
        return seed;
      }
      const parsed = JSON.parse(raw) as Partial<ResqStoreState>;
      const fallback = createSeedState();
      return {
        incidents: Array.isArray(parsed.incidents) ? parsed.incidents : fallback.incidents,
        weather: Array.isArray(parsed.weather) ? parsed.weather : fallback.weather,
        inventory: Array.isArray(parsed.inventory) ? parsed.inventory : fallback.inventory,
        suppliers: Array.isArray(parsed.suppliers) ? parsed.suppliers : fallback.suppliers,
        fleet: Array.isArray(parsed.fleet) ? parsed.fleet : fallback.fleet,
        orders: Array.isArray(parsed.orders) ? parsed.orders : fallback.orders,
        swarmHistory: Array.isArray(parsed.swarmHistory) ? parsed.swarmHistory : fallback.swarmHistory,
        notifications: Array.isArray(parsed.notifications) ? parsed.notifications : fallback.notifications,
        auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : fallback.auditLogs,
        settings: parsed.settings ? { ...fallback.settings, ...parsed.settings } : fallback.settings,
      };
    } catch {
      const seed = createSeedState();
      this.saveState(seed);
      return seed;
    }
  }

  saveState(state: ResqStoreState): void {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }

  resetState(): ResqStoreState {
    const seed = createSeedState();
    this.saveState(seed);
    return seed;
  }

  getIntegrationStatus() {
    return {
      mode: "DEMO_LOCAL_STORAGE" as const,
      firebaseConfigured: Boolean(process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID),
      geminiConfigured: false,
      openMeteoUrl:
        process.env.NEXT_PUBLIC_OPEN_METEO_URL || "https://api.open-meteo.com/v1/forecast",
      googleMapsConfigured: Boolean(process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY),
    };
  }
}

export const resqDataService: ResqDataService = new LocalStorageResqService();
