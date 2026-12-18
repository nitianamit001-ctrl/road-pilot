const CONFIGURED_BACKEND_URL =
  (import.meta.env.VITE_BACKEND_URL as string | undefined) || 'http://localhost:8001';

function extractPort(urlStr: string): string {
  try {
    const parsed = new URL(urlStr);
    if (parsed.port) return parsed.port;
    return parsed.protocol === 'https:' ? '443' : '80';
  } catch {
    return '8001';
  }
}

export const BACKEND_PORT = extractPort(CONFIGURED_BACKEND_URL);

export const BACKEND_URL =
  typeof window !== 'undefined' &&
  window.location.hostname &&
  window.location.hostname !== 'localhost' &&
  window.location.hostname !== '127.0.0.1'
    ? `${window.location.protocol}//${window.location.hostname}:${BACKEND_PORT}`
    : CONFIGURED_BACKEND_URL;

export const API_BASE = `${BACKEND_URL}/api/v1`;

export interface NetworkInfoResponse {
  ip: string;
  port: number;
  ingestUrl: string;
  apiBase: string;
  allIps: { interfaceName: string; address: string }[];
}

export async function apiFetchNetworkInfo(): Promise<NetworkInfoResponse | null> {
  try {
    const res = await fetch(`${API_BASE}/network-info`);
    if (!res.ok) return null;
    const json = (await res.json()) as { success: boolean; data: NetworkInfoResponse };
    return json.success ? json.data : null;
  } catch {
    return null;
  }
}

let cachedToken: string | null = localStorage.getItem('roadpilot_token');

export async function getAuthToken(): Promise<string | null> {
  if (cachedToken) return cachedToken;

  try {
    const res = await fetch(`${API_BASE}/auth/demo-login`, { method: 'POST' });
    if (res.ok) {
      const data = await res.json();
      cachedToken = data.token;
      if (cachedToken) {
        localStorage.setItem('roadpilot_token', cachedToken);
      }
      return cachedToken;
    }
  } catch {
    // Backend offline; fallback to standalone local demo
  }
  return null;
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T | null> {
  let token = await getAuthToken();
  const headers = new Headers(options.headers || {});
  headers.set('Content-Type', 'application/json');
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  try {
    let res = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers
    });

    // If token expired (401), clear cached token and retry with a freshly minted token
    if (res.status === 401) {
      cachedToken = null;
      localStorage.removeItem('roadpilot_token');
      token = await getAuthToken();
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
        res = await fetch(`${API_BASE}${endpoint}`, {
          ...options,
          headers
        });
      }
    }

    if (!res.ok) {
      return null;
    }
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function apiFetchDashboardSummary(dataSource?: string) {
  const query = dataSource ? `?dataSource=${encodeURIComponent(dataSource)}` : '';
  return request<{ success: boolean; data: any }>(`/dashboard/summary${query}`);
}

export async function apiFetchDevices(dataSource?: string) {
  const query = dataSource ? `?dataSource=${encodeURIComponent(dataSource)}` : '';
  return request<{ success: boolean; data: any[]; count: number }>(`/devices${query}`);
}

export async function apiFetchHazards(anomalyClass?: string, dataSource?: string) {
  const params = new URLSearchParams();
  if (anomalyClass && anomalyClass !== 'ALL') params.append('anomalyClass', anomalyClass);
  if (dataSource) params.append('dataSource', dataSource);
  const query = params.toString() ? `?${params.toString()}` : '';
  return request<{ success: boolean; data: any[] }>(`/hazards${query}`);
}

export async function apiFetchDetections(page = 1, limit = 20, dataSource?: string) {
  const params = new URLSearchParams();
  params.append('page', String(page));
  params.append('limit', String(limit));
  if (dataSource) params.append('dataSource', dataSource);
  return request<{ success: boolean; data: any[]; pagination: any }>(
    `/detections?${params.toString()}`
  );
}

export async function apiReviewDetection(id: string, reviewStatus: 'VERIFIED' | 'REJECTED', reviewNotes?: string) {
  return request<{ success: boolean; data: any }>(`/detections/${id}/review`, {
    method: 'PATCH',
    body: JSON.stringify({ reviewStatus, reviewNotes })
  });
}

export async function apiInjectAnomaly(type: string, impactIntensity?: number, lat?: number, lng?: number) {
  return request<{ success: boolean; observation: any; hazard: any }>('/telemetry/inject-anomaly', {
    method: 'POST',
    body: JSON.stringify({ type, impactIntensity, lat, lng })
  });
}

export async function apiResetDemo() {
  return request<{ success: boolean; status: string }>('/settings/demo/reset', {
    method: 'POST'
  });
}

export async function apiFetchSettings() {
  return request<{ success: boolean; data: any }>('/settings');
}

export async function apiUpdateSettings(data: {
  generalPreferences?: { theme?: string; units?: string; coordinateFormat?: string };
  alertThresholds?: { moderateDisturbanceMs2?: number; highDisturbanceMs2?: number };
}) {
  return request<{ success: boolean; data: any }>('/settings', {
    method: 'PATCH',
    body: JSON.stringify(data)
  });
}

export async function apiExportTelemetryCsv(limit = 100) {
  const token = await getAuthToken();
  const res = await fetch(`${API_BASE}/export/telemetry`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {})
    },
    body: JSON.stringify({ limit })
  });
  if (!res.ok) return null;
  return res.text();
}

