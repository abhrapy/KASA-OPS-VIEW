"use client";

import * as React from "react";
import { QueryClient, QueryClientProvider as TanstackProvider } from "@tanstack/react-query";
import { supabase } from "@/backend/services/supabase-client-service";

export function QueryClientProvider({ children }: { children: React.ReactNode }) {
  const [queryClient] = React.useState(() => new QueryClient());

  React.useEffect(() => {
    let currentUserId: string | null | undefined;
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      const nextUserId = session?.user.id ?? null;
      if (currentUserId !== undefined && nextUserId !== currentUserId) {
        queryClient.clear();
      }
      currentUserId = nextUserId;
    });

    return () => data.subscription.unsubscribe();
  }, [queryClient]);

  return <TanstackProvider client={queryClient}>{children}</TanstackProvider>;
}
