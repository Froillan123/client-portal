import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiFetch, clearStoredAuth, getStoredAuth, setStoredAuth } from "@/lib/api";
import type { User, Workspace } from "@/types";

interface AuthResponse {
  user: User;
  tokens: { access_token: string; refresh_token: string };
  workspace_id: string;
  verification_token?: string | null;
}

interface AuthContextValue {
  user: User | null;
  workspace: Workspace | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (name: string, email: string, password: string, workspaceName?: string) => Promise<string | null>;
  logout: () => void;
  refreshContext: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshContext = useCallback(async () => {
    const { accessToken } = getStoredAuth();
    if (!accessToken) {
      setUser(null);
      setWorkspace(null);
      setLoading(false);
      return;
    }
    try {
      const [me, ws] = await Promise.all([
        apiFetch<User>("/auth/me"),
        apiFetch<Workspace>("/workspaces/current"),
      ]);
      setUser(me);
      setWorkspace(ws);
      localStorage.setItem("portal_workspace_id", ws.id);
    } catch {
      clearStoredAuth();
      setUser(null);
      setWorkspace(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshContext();
  }, [refreshContext]);

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await apiFetch<AuthResponse>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      setStoredAuth(res.tokens.access_token, res.tokens.refresh_token, res.workspace_id);
      await refreshContext();
    },
    [refreshContext]
  );

  const signup = useCallback(
    async (name: string, email: string, password: string, workspaceName?: string) => {
      const res = await apiFetch<AuthResponse>("/auth/signup", {
        method: "POST",
        body: JSON.stringify({
          name,
          email,
          password,
          workspace_name: workspaceName || undefined,
        }),
      });
      setStoredAuth(res.tokens.access_token, res.tokens.refresh_token, res.workspace_id);
      await refreshContext();
      return res.verification_token ?? null;
    },
    [refreshContext]
  );

  const logout = useCallback(() => {
    clearStoredAuth();
    setUser(null);
    setWorkspace(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, workspace, loading, login, signup, logout, refreshContext }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
