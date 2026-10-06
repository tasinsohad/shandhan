"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { supabase, supabaseConfigured } from "./supabase";

type User = { email: string } | null;
type Result = { error?: string };

type AuthValue = {
  user: User;
  ready: boolean;
  cloud: boolean; // true when backed by Supabase (vs local fallback)
  signIn: (email: string, password: string) => Promise<Result>;
  signUp: (email: string, password: string) => Promise<Result>;
  signOut: () => Promise<void>;
};

const AuthCtx = createContext<AuthValue>({
  user: null,
  ready: false,
  cloud: false,
  signIn: async () => ({}),
  signUp: async () => ({}),
  signOut: async () => {}
});

const LOCAL_USER_KEY = "jobscout-user";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!supabaseConfigured || !supabase) {
      try {
        const raw = localStorage.getItem(LOCAL_USER_KEY);
        if (raw) setUser(JSON.parse(raw));
      } catch {}
      setReady(true);
      return;
    }
    supabase.auth.getSession().then(({ data }) => {
      const u = data.session?.user;
      setUser(u ? { email: u.email ?? "" } : null);
      setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      const u = session?.user;
      setUser(u ? { email: u.email ?? "" } : null);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  // ---- Local fallback (no Supabase env) ----
  const localSignIn = (email: string): Result => {
    const u = { email: email.trim().toLowerCase() };
    setUser(u);
    try { localStorage.setItem(LOCAL_USER_KEY, JSON.stringify(u)); } catch {}
    return {};
  };

  const signIn = async (email: string, password: string): Promise<Result> => {
    if (!supabase) return localSignIn(email);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    return error ? { error: error.message } : {};
  };

  const signUp = async (email: string, password: string): Promise<Result> => {
    if (!supabase) return localSignIn(email);
    const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
    if (error) return { error: error.message };
    // With email auto-confirm on, a session is returned. If not, sign in explicitly.
    if (!data.session) {
      const { error: e2 } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (e2) return { error: "Account created — check your email to confirm, then sign in." };
    }
    return {};
  };

  const signOut = async () => {
    if (supabase) {
      await supabase.auth.signOut();
    } else {
      setUser(null);
      try { localStorage.removeItem(LOCAL_USER_KEY); } catch {}
    }
  };

  return (
    <AuthCtx.Provider value={{ user, ready, cloud: supabaseConfigured, signIn, signUp, signOut }}>
      {children}
    </AuthCtx.Provider>
  );
}

export const useAuth = () => useContext(AuthCtx);
