const API_BASE = import.meta.env.VITE_API_URL || "http://localhost:8000";

export class ApiError extends Error {
  status: number;
  detail: string;
  constructor(status: number, detail: string) {
    super(detail);
    this.status = status;
    this.detail = detail;
  }
}

export function getStoredAuth() {
  const accessToken = localStorage.getItem("portal_access_token");
  const refreshToken = localStorage.getItem("portal_refresh_token");
  const workspaceId = localStorage.getItem("portal_workspace_id");
  return { accessToken, refreshToken, workspaceId };
}

export function setStoredAuth(accessToken: string, refreshToken: string, workspaceId: string) {
  localStorage.setItem("portal_access_token", accessToken);
  localStorage.setItem("portal_refresh_token", refreshToken);
  if (workspaceId) {
    localStorage.setItem("portal_workspace_id", workspaceId);
  }
}

export function clearStoredAuth() {
  localStorage.removeItem("portal_access_token");
  localStorage.removeItem("portal_refresh_token");
  localStorage.removeItem("portal_workspace_id");
}

async function tryRefreshToken(): Promise<string | null> {
  const { refreshToken } = getStoredAuth();
  if (!refreshToken) return null;
  const res = await fetch(`${API_BASE}/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: refreshToken }),
  });
  if (!res.ok) {
    clearStoredAuth();
    return null;
  }
  const data = await res.json();
  localStorage.setItem("portal_access_token", data.access_token);
  localStorage.setItem("portal_refresh_token", data.refresh_token);
  return data.access_token as string;
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  retry = true
): Promise<T> {
  const { accessToken, workspaceId } = getStoredAuth();
  const headers = new Headers(options.headers || {});
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  if (accessToken) {
    headers.set("Authorization", `Bearer ${accessToken}`);
  }
  if (workspaceId) {
    headers.set("X-Workspace-Id", workspaceId);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 401 && retry && !path.startsWith("/auth/")) {
    const newToken = await tryRefreshToken();
    if (newToken) {
      return apiFetch<T>(path, options, false);
    }
  }

  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      if (err?.detail) detail = typeof err.detail === "string" ? err.detail : JSON.stringify(err.detail);
    } catch {
      // ignore
    }
    throw new ApiError(res.status, detail);
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return res.json() as Promise<T>;
}
