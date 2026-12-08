import type React from "react";
import { AppSessionShell } from "@/frontend/components/layout/app-session-shell";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <AppSessionShell>{children}</AppSessionShell>;
}

