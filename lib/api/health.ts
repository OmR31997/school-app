import { apiClient } from "@/lib/api-client";
import { API_ROOT_URL, TIMEOUTS } from "@/lib/config";
import http from "@/lib/http";

export const ALLOWED_CLIENT_SOURCES = [
  "https://ips-web.ezsoftapp.in",
  "https://indian-public-school.devs.surf",
] as const;

export type AllowedClientSource = (typeof ALLOWED_CLIENT_SOURCES)[number];

export interface HealthVisitorData {
  status?: string;
  message?: string;
  source?: string | null;
  visitCount?: number | null;
  viewCount?: number;
  [key: string]: unknown;
}

export interface BackendHealthResult {
  online: boolean;
  data?: HealthVisitorData;
  source?: string;
  checkedAt: string;
}

/**
 * Normalizes a client URL and returns it only if it strictly matches
 * one of the allowed visitor record sources.
 */
export function normalizeClientSource(rawSource?: string): AllowedClientSource | "" {
  if (!rawSource || typeof rawSource !== "string") {
    return "";
  }
  const normalized = rawSource.trim().replace(/\/+$/, "").toLowerCase();
  return (ALLOWED_CLIENT_SOURCES as readonly string[]).includes(normalized)
    ? (normalized as AllowedClientSource)
    : "";
}

/**
 * Resolves the client source from NEXT_PUBLIC_CLIENT_URL.
 * Ensures only a value matching the allowed visitor records is carried.
 */
export function getClientSource(): AllowedClientSource | "" {
  return normalizeClientSource(process.env.NEXT_PUBLIC_CLIENT_URL);
}

let cachedHealth: { result: BackendHealthResult; expiresAt: number } | null = null;
let inFlightHealth: Promise<BackendHealthResult> | null = null;
let hasTrackedVisit = false;

function isAdminPath(): boolean {
  if (typeof window === "undefined") return false;
  return window.location.pathname.toLowerCase().includes("/admin");
}

function shouldTrackHealthVisit(): boolean {
  // Never track on SSR (prevents SSR + client 2-step double counting),
  // never track on /admin routes, and only track once per browser page load.
  if (typeof window === "undefined") return false;
  if (isAdminPath()) return false;
  if (hasTrackedVisit) return false;
  return true;
}

function extractHealthPayload(raw: any): HealthVisitorData | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  if ("data" in raw && raw.data && typeof raw.data === "object") {
    return raw.data as HealthVisitorData;
  }
  return raw as HealthVisitorData;
}

/**
 * Checks backend health route and records visitor source domain once per public page load.
 * Calls /health or /api/v1/health?source=<NEXT_PUBLIC_CLIENT_URL> (omitted on SSR and /admin).
 */
export async function checkBackendHealth(
  customSource?: string,
  timeoutMs: number = TIMEOUTS.healthCheck,
  forceCheck: boolean = false,
): Promise<BackendHealthResult> {
  const now = Date.now();
  if (!forceCheck && cachedHealth && cachedHealth.expiresAt > now) {
    return cachedHealth.result;
  }

  if (!forceCheck && inFlightHealth) {
    return inFlightHealth;
  }

  const candidateSource =
    customSource !== undefined
      ? normalizeClientSource(customSource)
      : getClientSource();
  const trackVisit = shouldTrackHealthVisit();
  const source = trackVisit ? candidateSource : "";
  const query = source ? `?source=${encodeURIComponent(source)}` : "";

  const runCheck = async (): Promise<BackendHealthResult> => {
    let isOnline = false;
    let responseData: HealthVisitorData | undefined = undefined;

    try {
      const res = await apiClient.get<any>(`/health${query}`, {
        timeout: timeoutMs,
      });
      isOnline = res.status >= 200 && res.status < 300 && res.data?.success !== false;
      responseData = extractHealthPayload(res.data);
    } catch {
      try {
        const res = await http.get<any>(`${API_ROOT_URL}/health${query}`, {
          timeout: timeoutMs,
          headers: { Accept: "application/json" },
        });
        isOnline = res.status >= 200 && res.status < 300 && res.data?.success !== false;
        responseData = extractHealthPayload(res.data);
      } catch {
        isOnline = false;
      }
    }

    if (isOnline && trackVisit && source) {
      hasTrackedVisit = true;
    }

    const result: BackendHealthResult = {
      online: isOnline,
      data: responseData,
      source: (typeof responseData?.source === "string" && responseData.source) || source || undefined,
      checkedAt: new Date().toISOString(),
    };

    cachedHealth = {
      result,
      expiresAt: Date.now() + (isOnline ? 15000 : 3000),
    };

    return result;
  };

  const promise = runCheck().finally(() => {
    if (inFlightHealth === promise) {
      inFlightHealth = null;
    }
  });

  if (!forceCheck) {
    inFlightHealth = promise;
  }

  return promise;
}
