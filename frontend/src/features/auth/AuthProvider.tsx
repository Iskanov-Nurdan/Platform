import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import i18n from "@/i18n";
import { api, clearTokens, getAccessToken, onLogout, setTokens } from "@/api/client";
import { endpoints } from "@/api/endpoints";
import type { User } from "@/api/types";
import { AuthContext, type RegisterData } from "./AuthContext";

function applyLanguage(user: User) {
  if (user.profile?.language && user.profile.language !== i18n.language) i18n.changeLanguage(user.profile.language);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(!getAccessToken());

  useEffect(() => {
    if (!getAccessToken()) return;
    endpoints
      .me()
      .then((u) => {
        setUser(u);
        applyLanguage(u);
      })
      .catch(() => clearTokens())
      .finally(() => setReady(true));
  }, []);

  const logout = useCallback(() => {
    clearTokens();
    setUser(null);
    qc.clear();
  }, [qc]);

  useEffect(() => {
    const off = onLogout(() => {
      setUser(null);
      qc.clear();
    });
    return () => {
      off();
    };
  }, [qc]);

  const login = useCallback(async (email: string, password: string) => {
    const { data } = await api.post("/auth/login/", { email, password });
    setTokens(data);
    const u = await endpoints.me();
    setUser(u);
    applyLanguage(u);
    return u;
  }, []);

  const register = useCallback(async (payload: RegisterData) => {
    const { data } = await api.post("/auth/register/", payload);
    setTokens({ access: data.access, refresh: data.refresh });
    setUser(data.user);
    applyLanguage(data.user);
    return data.user as User;
  }, []);

  const refreshUser = useCallback(async () => {
    setUser(await endpoints.me());
  }, []);

  const value = useMemo(() => ({ user, ready, login, register, logout, refreshUser }), [user, ready, login, register, logout, refreshUser]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
