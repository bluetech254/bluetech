import { type LucideIcon } from "lucide-react";

const COLORS: Record<string, string> = {
  green:  "text-green-400",
  blue:   "text-blue-400",
  amber:  "text-amber-400",
  violet: "text-violet-400",
  cyan:   "text-cyan-400",
  red:    "text-red-400",
};

interface Props {
  label: string;
  value: string | number;
  sub?: string;
  icon: LucideIcon;
  color?: string;
}

export default function StatCard({ label, value, sub, icon: Icon, color = "blue" }: Props) {
  return (
    <div className="card p-4 flex flex-col gap-1">
      <div className="flex items-center justify-between">
        <span className="text-xs text-ink-muted font-medium">{label}</span>
        <Icon size={15} className="text-ink-dim" />
      </div>
      <span className={`text-2xl font-black tabular-nums ${COLORS[color] ?? COLORS.blue}`}>
        {value}
      </span>
      {sub && <span className="text-xs text-ink-dim">{sub}</span>}
    </div>
  );
}
