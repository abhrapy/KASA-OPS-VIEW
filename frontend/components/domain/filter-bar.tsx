import type React from "react";
import { Card } from "@/frontend/components/ui/card";

export function FilterBar({ children }: { children: React.ReactNode }) {
  return <Card className="mb-4 p-4">{children}</Card>;
}

