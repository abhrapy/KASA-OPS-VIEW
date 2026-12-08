import { Card, CardContent } from "@/frontend/components/ui/card";

export function StatCard({
  label,
  value,
  helper,
  accent = "primary"
}: {
  label: string;
  value: string | number;
  helper?: string;
  accent?: "primary" | "neutral";
}) {
  return <Card className="relative overflow-hidden">
    <div className={`absolute inset-x-0 top-0 h-1 ${accent === "primary" ? "bg-primary" : "bg-border"}`} />
    <CardContent className="px-4 py-4 sm:px-5">
      <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-subtle">{label}</div>
      <div className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-[1.7rem]">{value}</div>
      {helper ? <div className="mt-1 text-xs text-muted-foreground">{helper}</div> : null}
    </CardContent>
  </Card>;
}

