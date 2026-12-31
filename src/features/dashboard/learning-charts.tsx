"use client";

import type { ReactNode } from "react";
import { useId, useState } from "react";
import { MoreHorizontal } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Card } from "@/components/ui/card";
import { useLanguage, type AppLanguage } from "@/features/i18n/i18n-context";
import type { DashboardTimeRange } from "@/features/dashboard/dashboard-analytics-shared";
import type { ActivityPoint, FunnelStep, HeatRow, PlayDay, PlayerAccuracy, WeeklyAccuracyPoint } from "@/features/dashboard/learning-analytics";
import { cn } from "@/lib/utils";

/*
 * Gráficos de los paneles. Reglas: una pregunta por gráfico (título) y su
 * respuesta con un número (subtítulo); categorías en barras horizontales con
 * el valor escrito; tiempo en barras o líneas rectas; verde para acierto, rojo
 * para error, azul para cantidades, gris para contexto; sin datos no hay
 * gráfico sino una línea de texto; fechas cortas; CSV en el menú «⋯».
 */

export const CHART = {
  blue: "#086bc1",
  blueSoft: "#9cc6ec",
  green: "#12a37a",
  red: "#d8435b",
  amber: "#e0a100",
  gray: "#8a97a8",
  grid: "#e6ebf2",
  ink: "#52647a",
};

const locales: Record<AppLanguage, string> = { es: "es-UY", en: "en-US", pt: "pt-BR" };

export function shortDate(value: number | string, language: AppLanguage) {
  const date = typeof value === "number" ? new Date(value) : new Date(`${value}T12:00:00`);
  return new Intl.DateTimeFormat(locales[language], { day: "numeric", month: "short" }).format(date).replace(".", "");
}

const kitText: Record<AppLanguage, {
  more: string; csv: string; period: string; periods: Record<"7d" | "30d" | "90d", string>;
  games: string; accuracy: string; answers: string; correct: string; group: string; average: string;
  less: string; more2: string; noGames: string; weekOf: (d: string) => string; cards: (a: number, b: number) => string;
  errorRate: string; played: (n: number) => string; days: string[]; weekShort: string; ofPrev: (n: number) => string;
}> = {
  es: {
    more: "Más opciones", csv: "Descargar CSV", period: "Período", periods: { "7d": "7 días", "30d": "30 días", "90d": "90 días" },
    games: "Partidas", accuracy: "Acierto", answers: "respuestas", correct: "correctas", group: "Promedio del grupo", average: "Promedio",
    less: "Menos", more2: "Más", noGames: "sin partidas", weekOf: (d) => `Semana del ${d}`, cards: (a, b) => `Cartas ${a}–${b}`,
    errorRate: "de error", played: (n) => (n === 1 ? "1 partida" : `${n} partidas`), days: ["L", "M", "M", "J", "V", "S", "D"], weekShort: "sem.", ofPrev: (n) => `${n}% del paso anterior`,
  },
  en: {
    more: "More options", csv: "Download CSV", period: "Period", periods: { "7d": "7 days", "30d": "30 days", "90d": "90 days" },
    games: "Games", accuracy: "Accuracy", answers: "answers", correct: "correct", group: "Group average", average: "Average",
    less: "Less", more2: "More", noGames: "no games", weekOf: (d) => `Week of ${d}`, cards: (a, b) => `Cards ${a}–${b}`,
    errorRate: "errors", played: (n) => (n === 1 ? "1 game" : `${n} games`), days: ["M", "T", "W", "T", "F", "S", "S"], weekShort: "wk", ofPrev: (n) => `${n}% of previous step`,
  },
  pt: {
    more: "Mais opções", csv: "Baixar CSV", period: "Período", periods: { "7d": "7 dias", "30d": "30 dias", "90d": "90 dias" },
    games: "Partidas", accuracy: "Acerto", answers: "respostas", correct: "corretas", group: "Média do grupo", average: "Média",
    less: "Menos", more2: "Mais", noGames: "sem partidas", weekOf: (d) => `Semana de ${d}`, cards: (a, b) => `Cartas ${a}–${b}`,
    errorRate: "de erro", played: (n) => (n === 1 ? "1 partida" : `${n} partidas`), days: ["S", "T", "Q", "Q", "S", "S", "D"], weekShort: "sem.", ofPrev: (n) => `${n}% do passo anterior`,
  },
};

export function useChartText() {
  const { language } = useLanguage();
  return { language, k: kitText[language] };
}

// ------------------------------------------------------------ CSV

function csvCell(value: unknown) {
  return `"${String(value ?? "").replace(/\r?\n|\r/g, " ").replace(/"/g, '""')}"`;
}

export function downloadCsv(name: string, rows: Array<Record<string, unknown>>) {
  if (typeof window === "undefined" || rows.length === 0) return;
  const headers = Array.from(new Set(rows.flatMap((row) => Object.keys(row))));
  const text = [headers.map(csvCell).join(","), ...rows.map((row) => headers.map((h) => csvCell(row[h])).join(","))].join("\n");
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8;" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "grafico"}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

// ------------------------------------------------------------ marco

export function ChartPanel({
  title,
  answer,
  csvRows,
  empty,
  emptyText,
  children,
  className,
  footer,
}: {
  title: string;
  answer?: ReactNode;
  csvRows?: Array<Record<string, unknown>>;
  empty?: boolean;
  emptyText?: string;
  children?: ReactNode;
  className?: string;
  footer?: ReactNode;
}) {
  const { k } = useChartText();
  const [open, setOpen] = useState(false);
  const menuId = useId();
  return (
    <Card className={cn("relative flex flex-col gap-3 border-border/80 bg-card p-5", className)} data-chart-panel>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-bold leading-snug text-foreground">{title}</h3>
          {answer && !empty ? <p className="mt-0.5 text-sm text-muted-foreground">{answer}</p> : null}
        </div>
        {csvRows && csvRows.length > 0 && !empty ? (
          <div className="relative shrink-0">
            <button
              type="button"
              aria-label={`${k.more}: ${title}`}
              aria-expanded={open}
              aria-controls={menuId}
              onClick={() => setOpen((value) => !value)}
              className="flex size-8 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-muted"
            >
              <MoreHorizontal className="size-4" />
            </button>
            {open ? (
              <div id={menuId} role="menu" className="absolute right-0 z-20 mt-1 w-44 rounded-xl border border-border bg-white p-1 shadow-lg">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    downloadCsv(title, csvRows);
                    setOpen(false);
                  }}
                  className="w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-muted"
                >
                  {k.csv}
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
      {empty ? <p className="rounded-xl bg-muted/50 px-4 py-6 text-center text-sm text-muted-foreground">{emptyText}</p> : children}
      {footer && !empty ? footer : null}
    </Card>
  );
}

export function PeriodSwitch({ value, onChange }: { value: DashboardTimeRange; onChange: (value: DashboardTimeRange) => void }) {
  const { k } = useChartText();
  const options: Array<"7d" | "30d" | "90d"> = ["7d", "30d", "90d"];
  return (
    <div className="inline-flex items-center gap-2">
      <span className="text-sm text-muted-foreground">{k.period}</span>
      <div role="radiogroup" aria-label={k.period} className="inline-flex rounded-full border border-border bg-white p-0.5">
        {options.map((option) => (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={value === option}
            onClick={() => onChange(option)}
            className={cn(
              "rounded-full px-3 py-1 text-[13px] font-medium transition",
              value === option ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-muted",
            )}
          >
            {k.periods[option]}
          </button>
        ))}
      </div>
    </div>
  );
}

export function ChartsHeader({ title, range, onRange }: { title: string; range: DashboardTimeRange; onRange: (value: DashboardTimeRange) => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
      <h2 className="text-lg font-bold text-foreground">{title}</h2>
      <PeriodSwitch value={range} onChange={onRange} />
    </div>
  );
}

export function ChartGrid({ children }: { children: ReactNode }) {
  return <div className="grid gap-5 xl:grid-cols-2">{children}</div>;
}

const tooltipStyle = { borderRadius: 12, border: "1px solid #dde4ee", fontSize: 12, boxShadow: "0 8px 24px rgba(20,35,60,0.08)" };
const axisTick = { fill: CHART.ink, fontSize: 12 };

// ------------------------------------------------------------ actividad

export function ActivityPair({ points, unit }: { points: ActivityPoint[]; unit: "day" | "week" }) {
  const { language, k } = useChartText();
  const data = points.map((p) => ({ ...p, label: shortDate(p.time, language) }));
  const interval = data.length > 6 ? Math.ceil(data.length / 5) - 1 : 0;
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div>
        <p className="mb-1 text-xs font-semibold text-muted-foreground">{k.games}{unit === "week" ? ` / ${k.weekShort}` : ""}</p>
        <div className="h-44">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke={CHART.grid} />
              <XAxis dataKey="label" tick={axisTick} tickLine={false} axisLine={false} interval={interval} />
              <YAxis allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} width={32} />
              <Tooltip cursor={{ fill: "rgba(8,107,193,0.06)" }} contentStyle={tooltipStyle} formatter={(v) => [v, k.games]} />
              <Bar dataKey="games" fill={CHART.blue} radius={[4, 4, 0, 0]} maxBarSize={22} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div>
        <p className="mb-1 text-xs font-semibold text-muted-foreground">{k.accuracy} (%)</p>
        <div className="h-44">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke={CHART.grid} />
              <XAxis dataKey="label" tick={axisTick} tickLine={false} axisLine={false} interval={interval} />
              <YAxis domain={[0, 100]} ticks={[0, 50, 100]} tick={axisTick} tickLine={false} axisLine={false} width={40} tickFormatter={(v) => `${v}%`} />
              <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${v}%`, k.accuracy]} />
              <Line type="linear" dataKey="percent" stroke={CHART.green} strokeWidth={2} dot={{ r: 2.5, fill: CHART.green }} connectNulls />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

export function MiniTrend({ label, points, color = CHART.blue }: { label: string; points: Array<{ time: number; value: number }>; color?: string }) {
  const { language } = useChartText();
  const data = points.map((p) => ({ ...p, label: shortDate(p.time, language) }));
  const total = points.reduce((sum, p) => sum + p.value, 0);
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <p className="text-xs font-semibold text-muted-foreground">{label}</p>
        <p className="text-sm font-bold tabular-nums text-foreground">{total.toLocaleString(locales[language])}</p>
      </div>
      <div className="mt-1 h-28">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 12, left: 12, bottom: 0 }}>
            <XAxis dataKey="label" tick={{ ...axisTick, fontSize: 11 }} tickLine={false} axisLine={false} interval={Math.max(0, Math.ceil(data.length / 4) - 1)} />
            <Tooltip cursor={{ fill: "rgba(8,107,193,0.06)" }} contentStyle={tooltipStyle} formatter={(v) => [v, label]} />
            <Bar dataKey="value" fill={color} radius={[3, 3, 0, 0]} maxBarSize={14} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// ------------------------------------------------------------ barras horizontales

export type HBarDatum = { label: string; value: number; display?: string; tone?: "blue" | "green" | "red" | "amber" | "gray"; hint?: string };

export function HBarChart({ data, max, onSelect, unit = "" }: { data: HBarDatum[]; max?: number; onSelect?: (label: string) => void; unit?: string }) {
  const height = Math.max(120, data.length * 38 + 16);
  const longest = Math.max(4, ...data.map((d) => d.label.length));
  const labelWidth = Math.min(190, Math.max(72, longest * 7 + 8));
  const longestValue = Math.max(2, ...data.map((d) => (d.display || "").length));
  const top = max ?? Math.max(1, ...data.map((d) => d.value));
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: longestValue * 7 + 16, left: 0, bottom: 0 }}>
          <XAxis type="number" domain={[0, top]} hide />
          <YAxis type="category" dataKey="label" width={labelWidth} tick={{ ...axisTick, fill: "#14233c" }} tickLine={false} axisLine={false} />
          <Tooltip
            cursor={{ fill: "rgba(8,107,193,0.06)" }}
            contentStyle={tooltipStyle}
            formatter={(value, _name, item) => [(item?.payload as HBarDatum)?.hint || `${value}${unit}`, (item?.payload as HBarDatum)?.label]}
          />
          <Bar
            dataKey="value"
            radius={[0, 4, 4, 0]}
            barSize={18}
            background={{ fill: "#f1f4f9", radius: 4 }}
            onClick={onSelect ? (entry) => onSelect((entry as unknown as HBarDatum).label) : undefined}
            style={onSelect ? { cursor: "pointer" } : undefined}
            isAnimationActive={false}
          >
            {data.map((d) => (
              <Cell key={d.label} fill={CHART[d.tone || "blue"]} />
            ))}
            <LabelList dataKey="display" position="right" style={{ fill: "#14233c", fontSize: 12, fontWeight: 600 }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// ------------------------------------------------------------ columnas simples

export function ColumnChart({ data, color = CHART.blue, label }: { data: Array<{ label: string; value: number }>; color?: string; label: string }) {
  return (
    <div className="h-48">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 20, right: 4, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke={CHART.grid} />
          <XAxis dataKey="label" tick={axisTick} tickLine={false} axisLine={false} />
          <YAxis allowDecimals={false} tick={axisTick} tickLine={false} axisLine={false} width={32} />
          <Tooltip cursor={{ fill: "rgba(8,107,193,0.06)" }} contentStyle={tooltipStyle} formatter={(v) => [v, label]} />
          <Bar dataKey="value" fill={color} radius={[4, 4, 0, 0]} maxBarSize={44} isAnimationActive={false}>
            <LabelList dataKey="value" position="top" style={{ fill: "#14233c", fontSize: 12, fontWeight: 600 }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

// ------------------------------------------------------------ evolución

export function WeeklyAccuracyChart({ points, focusLabel }: { points: WeeklyAccuracyPoint[]; focusLabel: string }) {
  const { language, k } = useChartText();
  const data = points.map((p) => ({ ...p, label: shortDate(p.time, language) }));
  const showGroup = points.some((p) => p.groupPercent != null);
  return (
    <div>
      <div className="mb-1 flex flex-wrap gap-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 rounded" style={{ background: CHART.blue }} />{focusLabel}</span>
        {showGroup ? <span className="inline-flex items-center gap-1.5"><span className="w-4 border-t-2 border-dotted" style={{ borderColor: CHART.gray }} />{k.group}</span> : null}
      </div>
      <div className="h-52">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 6, right: 10, left: 0, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke={CHART.grid} />
            <XAxis dataKey="label" tick={axisTick} tickLine={false} axisLine={false} />
            <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tick={axisTick} tickLine={false} axisLine={false} width={44} tickFormatter={(v) => `${v}%`} />
            <Tooltip contentStyle={tooltipStyle} labelFormatter={(l) => k.weekOf(String(l))} formatter={(v, name) => [`${v}%`, name === "groupPercent" ? k.group : focusLabel]} />
            {showGroup ? <Line type="linear" dataKey="groupPercent" stroke={CHART.gray} strokeWidth={2} strokeDasharray="2 4" dot={false} connectNulls /> : null}
            <Line type="linear" dataKey="percent" stroke={CHART.blue} strokeWidth={2} dot={{ r: 3, fill: CHART.blue }} connectNulls />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

// ------------------------------------------------------------ mapa de calor

const heatRamp = ["#fbeef0", "#f6cdd4", "#ee9aa8", "#df5f75", "#b3243f"];

export function heatColor(percent: number | null) {
  if (percent == null) return "#f3f5f9";
  return heatRamp[Math.min(4, Math.floor(percent / 15))];
}

export function CardHeatmap({ rows, bucketSize = 3, onSelectDeck }: { rows: HeatRow[]; bucketSize?: number; onSelectDeck?: (deck: string) => void }) {
  const { k } = useChartText();
  const buckets = rows[0]?.cells.length ?? 12;
  return (
    <div>
      <div className="overflow-x-auto">
        <div className="grid min-w-[520px] gap-[3px] text-[11px] text-muted-foreground" style={{ gridTemplateColumns: `76px repeat(${buckets}, minmax(0, 1fr))` }}>
          <span />
          {Array.from({ length: buckets }).map((_, b) => (
            <span key={b} className="text-center tabular-nums">{b * bucketSize + 1}</span>
          ))}
          {rows.map((row) => (
            <div key={row.deck} className="contents">
              <button type="button" onClick={onSelectDeck ? () => onSelectDeck(row.deck) : undefined} className={cn("truncate pr-2 text-left text-xs font-medium text-foreground", onSelectDeck && "hover:text-primary")}>
                {row.deck}
              </button>
              {row.cells.map((cell) => (
                <span
                  key={cell.bucket}
                  title={`${row.deck} · ${k.cards(cell.bucket * bucketSize + 1, cell.bucket * bucketSize + bucketSize)}: ${cell.percent == null ? k.noGames : `${cell.percent}% ${k.errorRate} (${cell.answers} ${k.answers})`}`}
                  className="h-6 rounded-[4px]"
                  style={{ background: heatColor(cell.percent) }}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2 text-[11px] text-muted-foreground">
        <span>0%</span>
        <span className="flex gap-0.5">{heatRamp.map((c) => <span key={c} className="h-2.5 w-5 rounded-sm" style={{ background: c }} />)}</span>
        <span>60% {k.errorRate}</span>
      </div>
    </div>
  );
}

// ------------------------------------------------------------ calendario

export function PlayCalendar({ days }: { days: PlayDay[] }) {
  const { language, k } = useChartText();
  const weeks: PlayDay[][] = [];
  for (let i = 0; i < days.length; i += 7) weeks.push(days.slice(i, i + 7));
  const max = Math.max(1, ...days.map((d) => d.games));
  const shade = (n: number) => (n === 0 ? "#eef2f7" : n / max > 0.66 ? CHART.blue : n / max > 0.33 ? "#4f95d6" : CHART.blueSoft);
  return (
    <div>
      <div className="flex gap-2">
        <div className="grid grid-rows-7 gap-[3px] pt-5 text-[10px] text-muted-foreground">
          {k.days.map((d, i) => <span key={i} className="h-4 leading-4">{i % 2 === 0 ? d : ""}</span>)}
        </div>
        <div className="flex flex-1 gap-[3px] overflow-x-auto">
          {weeks.map((week, w) => (
            <div key={w} className="flex flex-1 flex-col gap-[3px]">
              <span className="h-4 truncate text-[10px] text-muted-foreground">{w % 3 === 0 ? shortDate(week[0].time, language) : ""}</span>
              {week.map((day) => (
                <span key={day.key} title={`${shortDate(day.time, language)}: ${day.games ? k.played(day.games) : k.noGames}`} className="h-4 min-w-3 rounded-[3px]" style={{ background: shade(day.games) }} />
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="mt-3 flex items-center gap-2 text-[11px] text-muted-foreground">
        <span>{k.less}</span>
        {["#eef2f7", CHART.blueSoft, "#4f95d6", CHART.blue].map((c) => <span key={c} className="h-2.5 w-2.5 rounded-sm" style={{ background: c }} />)}
        <span>{k.more2}</span>
      </div>
    </div>
  );
}

// ------------------------------------------------------------ alumnos

export function PlayerDots({ players, average, onSelect }: { players: PlayerAccuracy[]; average: number | null; onSelect?: (player: PlayerAccuracy) => void }) {
  const { k } = useChartText();
  return (
    <div className="space-y-1.5">
      <div className="relative ml-[132px] mr-10 h-4 text-[10px] text-muted-foreground">
        {[0, 50, 100].map((t) => <span key={t} className="absolute -translate-x-1/2" style={{ left: `${t}%` }}>{t}%</span>)}
      </div>
      {players.map((player) => {
        const low = average != null && player.percent < average - 10;
        return (
          <button key={player.key} type="button" onClick={onSelect ? () => onSelect(player) : undefined} className="group flex w-full items-center gap-3 text-left" title={`${player.name}: ${player.percent}% (${player.answers} ${k.answers})`}>
            <span className="w-[120px] truncate text-xs font-medium text-foreground group-hover:text-primary">{player.name}</span>
            <span className="relative mr-10 h-5 flex-1">
              <span className="absolute top-1/2 h-px w-full -translate-y-1/2 bg-border" />
              {average != null ? <span className="absolute top-0 h-5 border-l-2 border-dashed" style={{ left: `${average}%`, borderColor: CHART.gray }} /> : null}
              <span className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-white" style={{ left: `${player.percent}%`, background: low ? CHART.red : CHART.blue }} />
              <span className="absolute top-1/2 -translate-y-1/2 pl-3 text-xs font-semibold tabular-nums text-foreground" style={{ left: `${player.percent}%` }}>{player.percent}%</span>
            </span>
          </button>
        );
      })}
      {average != null ? (
        <p className="flex items-center gap-1.5 pt-1 text-[11px] text-muted-foreground">
          <span className="h-3 border-l-2 border-dashed" style={{ borderColor: CHART.gray }} /> {k.average}: {average}%
        </p>
      ) : null}
    </div>
  );
}

// ------------------------------------------------------------ embudo

export function FunnelChart({ steps }: { steps: FunnelStep[] }) {
  const { k } = useChartText();
  const top = Math.max(1, steps[0]?.value ?? 1);
  return (
    <div className="space-y-2.5">
      {steps.map((step, i) => {
        const share = Math.round((step.value / top) * 100);
        const prev = i > 0 ? steps[i - 1].value : null;
        const conv = prev ? Math.round((step.value / prev) * 100) : null;
        return (
          <div key={step.label}>
            <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
              <span className="font-medium text-foreground">{step.label}</span>
              <span className="tabular-nums text-foreground"><strong>{step.value}</strong>{conv != null ? <span className="ml-2 text-xs text-muted-foreground">{k.ofPrev(conv)}</span> : null}</span>
            </div>
            <div className="h-3 rounded-full bg-slate-100">
              <div className="h-3 rounded-full" style={{ width: `${Math.max(share, step.value ? 2 : 0)}%`, background: i === 0 ? CHART.blueSoft : CHART.blue, opacity: 1 - i * 0.12 }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

