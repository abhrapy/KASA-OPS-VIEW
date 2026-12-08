"use client";

import type React from "react";
import { ThemeProvider } from "next-themes";
import { QueryClientProvider } from "@/frontend/components/providers/query-client-provider";
import { ThemedToaster } from "@/frontend/components/providers/themed-toaster";

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="system" enableSystem storageKey="kasa-theme" disableTransitionOnChange>
      <QueryClientProvider>
        {children}
        <ThemedToaster />
      </QueryClientProvider>
    </ThemeProvider>
  );
}

