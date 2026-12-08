"use client";

import * as React from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/backend/services/supabase-client-service";

type AuthState = {
  session: Session | null;
  user: User | null;
  loading: boolean;
};

export function useAuthSession() {
  const [state, setState] = React.useState<AuthState>({
    session: null,
    user: null,
    loading: true
  });

  React.useEffect(() => {
    let active = true;

    const refresh = async () => {
      try {
        const { data } = await supabase.auth.getSession();
        if (!active) return;
        setState({
          session: data.session ?? null,
          user: data.session?.user ?? null,
          loading: false
        });
      } catch {
        if (!active) return;
        setState({
          session: null,
          user: null,
          loading: false
        });
      }
    };

    void refresh();

    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setState({
        session: session ?? null,
        user: session?.user ?? null,
        loading: false
      });
    });

    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, []);

  return state;
}

export function getUserEmail(user: User | null | undefined) {
  return user?.email ?? "";
}


