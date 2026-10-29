import axios, { AxiosError, type InternalAxiosRequestConfig } from "axios";

const ACCESS = "access";
const REFRESH = "refresh";

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* storage unavailable: tokens live only for this page */
  }
}

let memory: { access: string | null; refresh: string | null } = { access: read(ACCESS), refresh: read(REFRESH) };

export function setTokens(t: { access: string; refresh?: string }) {
  memory = { access: t.access, refresh: t.refresh ?? memory.refresh };
  write(ACCESS, memory.access);
  write(REFRESH, memory.refresh);
}

export function clearTokens() {
  memory = { access: null, refresh: null };
  write(ACCESS, null);
  write(REFRESH, null);
}

export const getAccessToken = () => memory.access ?? read(ACCESS);
const getRefreshToken = () => memory.refresh ?? read(REFRESH);

const logoutListeners = new Set<() => void>();
export function onLogout(fn: () => void) {
  logoutListeners.add(fn);
  return () => logoutListeners.delete(fn);
}

export const api = axios.create({ baseURL: "/api/v1" });

api.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let refreshing: Promise<string> | null = null;

async function refreshAccess(): Promise<string> {
  const refresh = getRefreshToken();
  if (!refresh) throw new Error("no refresh token");
  const { data } = await axios.post("/api/v1/auth/refresh/", { refresh });
  setTokens({ access: data.access, refresh: data.refresh });
  return data.access;
}

api.interceptors.response.use(
  (r) => r,
  async (error: AxiosError) => {
    const original = error.config as (InternalAxiosRequestConfig & { _retried?: boolean }) | undefined;
    const isAuthCall = original?.url?.startsWith("/auth/");
    if (error.response?.status !== 401 || !original || original._retried || isAuthCall || !getRefreshToken()) {
      throw error;
    }
    original._retried = true;
    try {
      refreshing ??= refreshAccess().finally(() => {
        refreshing = null;
      });
      const token = await refreshing;
      original.headers.Authorization = `Bearer ${token}`;
      return api(original);
    } catch {
      clearTokens();
      logoutListeners.forEach((fn) => fn());
      throw error;
    }
  },
);

/** Extract a human-readable message from a DRF error response. */
export function errorMessage(err: unknown, fallback: string): string {
  const data = (err as AxiosError<Record<string, unknown>>)?.response?.data;
  if (!data || typeof data !== "object") return fallback;
  if (typeof data.detail === "string") return data.detail;
  const first = Object.values(data)[0];
  if (Array.isArray(first) && typeof first[0] === "string") return first[0];
  if (typeof first === "string") return first;
  return fallback;
}
