const COLORS: Record<string, string> = {
  green:  "bg-green-500/10 text-green-400 border-green-500/20",
  blue:   "bg-blue-500/10 text-blue-400 border-blue-500/20",
  cyan:   "bg-cyan-500/10 text-cyan-400 border-cyan-500/20",
  amber:  "bg-amber-500/10 text-amber-400 border-amber-500/20",
  violet: "bg-violet-500/10 text-violet-400 border-violet-500/20",
  red:    "bg-red-500/10 text-red-400 border-red-500/20",
};

interface Props {
  label: string;
  value: string | number;
  color?: keyof typeof COLORS;
}

export default function KpiChip({ label, value, color = "blue" }: Props) {
  return (
    <div className={`flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full border ${COLORS[color] ?? COLORS.blue}`}>
      <span className="text-current/60">{label}</span>
      {value !== "" && <span>{value}</span>}
    </div>
  );
}
