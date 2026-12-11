const COLORS: Record<string, string> = {
  green:  "bg-green-500/15 text-green-400",
  blue:   "bg-blue-500/15 text-blue-400",
  cyan:   "bg-cyan-500/15 text-cyan-400",
  amber:  "bg-amber-500/15 text-amber-400",
  violet: "bg-violet-500/15 text-violet-400",
};

interface Props {
  label: string;
  value: string | number;
  color?: keyof typeof COLORS;
  /** Swap label and value display order */
  swap?: boolean;
}

export default function Pill({ label, value, color = "blue", swap = false }: Props) {
  return (
    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${COLORS[color] ?? COLORS.blue}`}>
      {swap ? <>{value} <span className="opacity-60">{label}</span></> : <>{label} <span className="font-bold">{value}</span></>}
    </span>
  );
}
