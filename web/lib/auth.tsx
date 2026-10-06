"use client";
import { createContext, useContext, useEffect, useState } from "react";

type User = { email: string } | null;

const AuthCtx = createContext<{ user: User; signIn: (email: string) => void; signOut: () => void }>({
  user: null,
  signIn: () => {},
  signOut: () => {}
});

// v1: local account stored in the browser (free, no server).
// Upgrade path: swap this file for Supabase Auth (@supabase/ssr) —
// the rest of the app already reads user only via useAuth().
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("jobscout-user");
      if (raw) setUser(JSON.parse(raw));
    } catch {}
  }, []);

  const signIn = (email: string) => {
    const u = { email: email.trim().toLowerCase() };
    setUser(u);
    try {
      localStorage.setItem("jobscout-user", JSON.stringify(u));
    } catch {}
  };
  const signOut = () => {
    setUser(null);
    try {
      localStorage.removeItem("jobscout-user");
    } catch {}
  };
  return <AuthCtx.Provider value={{ user, signIn, signOut }}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);
