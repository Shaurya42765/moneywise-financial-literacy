import { useState } from 'react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  LineChart,
  Line,
  ReferenceLine,
} from 'recharts';
import {
  CategoryBreakdownItem,
  DailyCashflowPoint,
  MonthlyTrendPoint,
  SimulationPoint,
  WeekdaySplitPoint,
} from '../utils/analytics';
import { formatCurrency } from '../utils/dates';

interface CustomTooltipPayloadItem {
  value?: number;
  payload?: {
    category?: string;
    amount?: number;
    percentage?: number;
    dayShort?: string;
    label?: string;
    received?: number;
    spent?: number;
    averageSpend?: number;
    totalSpend?: number;
    days?: number;
    dayLabel?: string;
    currentProjected?: number;
    simulatedProjected?: number;
    target?: number;
  };
}

function CategoryTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const item = payload[0]?.payload;
  if (!item) return null;
  return (
    <div className="bg-white dark:bg-slate-900 border border-[#E4E7EC] dark:border-slate-700 rounded-lg px-3 py-2 shadow-sm text-xs">
      <div className="font-medium text-[#0F172A] dark:text-slate-100">{item.category}</div>
      <div className="mt-1 font-mono tabular-nums text-[#475569] dark:text-slate-300">
        {formatCurrency(item.amount ?? 0)} · {item.percentage ?? 0}%
      </div>
    </div>
  );
}

function CashflowTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0]?.payload;
  if (!point) return null;
  return (
    <div className="bg-white dark:bg-slate-900 border border-[#E4E7EC] dark:border-slate-700 rounded-lg px-3 py-2 shadow-sm text-xs space-y-1">
      <div className="font-medium text-[#0F172A] dark:text-slate-100">
        {point.dayShort} · {point.label}
      </div>
      <div className="flex items-center justify-between gap-4 font-mono tabular-nums text-[#15803D] dark:text-emerald-400">
        <span>Received</span>
        <span>{formatCurrency(point.received ?? 0)}</span>
      </div>
      <div className="flex items-center justify-between gap-4 font-mono tabular-nums text-[#BE123C] dark:text-rose-400">
        <span>Spent</span>
        <span>{formatCurrency(point.spent ?? 0)}</span>
      </div>
    </div>
  );
}

function WeekdayTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const p = payload[0]?.payload;
  if (!p) return null;
  return (
    <div className="bg-white dark:bg-slate-900 border border-[#E4E7EC] dark:border-slate-700 rounded-lg px-3 py-2 shadow-sm text-xs space-y-1">
      <div className="font-medium text-[#0F172A] dark:text-slate-100">{p.label}</div>
      <div className="font-mono tabular-nums text-[#475569] dark:text-slate-300">
        Avg/day: {formatCurrency(p.averageSpend ?? 0)}
      </div>
      <div className="font-mono tabular-nums text-[#64748B] dark:text-slate-400">
        Total: {formatCurrency(p.totalSpend ?? 0)} ({p.days ?? 0} days)
      </div>
    </div>
  );
}

function SimulatorTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: CustomTooltipPayloadItem[];
}) {
  if (!active || !payload || payload.length === 0) return null;
  const p = payload[0]?.payload;
  if (!p) return null;
  return (
    <div className="bg-white dark:bg-slate-900 border border-[#E4E7EC] dark:border-slate-700 rounded-lg px-3 py-2 shadow-sm text-xs space-y-1">
      <div className="font-medium text-[#0F172A] dark:text-slate-100">{p.dayLabel}</div>
      <div className="flex items-center justify-between gap-4 font-mono tabular-nums text-[#64748B] dark:text-slate-300">
        <span>Current pace</span>
        <span>{formatCurrency(p.currentProjected ?? 0)}</span>
      </div>
      <div className="flex items-center justify-between gap-4 font-mono tabular-nums text-[#0F766E] dark:text-teal-400">
        <span>Simulated</span>
        <span>{formatCurrency(p.simulatedProjected ?? 0)}</span>
      </div>
    </div>
  );
}

export function CategoryChartCard({
  breakdown,
  totalSpent,
  onSelectCategory,
  isDark = false,
}: {
  breakdown: CategoryBreakdownItem[];
  totalSpent: number;
  onSelectCategory?: (category: string) => void;
  isDark?: boolean;
}) {
  const [chartType, setChartType] = useState<'donut' | 'bar'>('donut');
  const gridColor = isDark ? '#1E293B' : '#F1F5F9';
  const tickColor = isDark ? '#94A3B8' : '#64748B';
  const labelColor = isDark ? '#CBD5E1' : '#334155';
  const ringStroke = isDark ? '#111827' : '#FFFFFF';

  return (
    <section className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-slate-800 rounded-xl p-5 sm:p-6 h-full">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="text-base font-semibold text-[#0F172A] dark:text-slate-100 tracking-tight">
            Spending by category
          </h2>
          <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5 tabular-nums">
            Total spent: {formatCurrency(totalSpent)}
          </p>
        </div>
        <div
          className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg no-print"
          role="group"
          aria-label="Chart view"
        >
          <button
            type="button"
            onClick={() => setChartType('donut')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              chartType === 'donut'
                ? 'bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100 shadow-xs'
                : 'text-[#475569] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100'
            }`}
          >
            Donut
          </button>
          <button
            type="button"
            onClick={() => setChartType('bar')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              chartType === 'bar'
                ? 'bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100 shadow-xs'
                : 'text-[#475569] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100'
            }`}
          >
            Bar
          </button>
        </div>
      </div>

      {breakdown.length === 0 ? (
        <div className="h-56 flex flex-col items-center justify-center text-center px-4">
          <p className="text-sm font-medium text-[#0F172A] dark:text-slate-100">
            No expenses recorded yet
          </p>
          <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1 max-w-xs">
            Log your first expense to see how your spending splits across food, travel, books, and entertainment.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-5 h-56 w-full relative">
            <ResponsiveContainer width="100%" height="100%">
              {chartType === 'donut' ? (
                <PieChart>
                  <Pie
                    data={breakdown}
                    dataKey="amount"
                    nameKey="category"
                    cx="50%"
                    cy="50%"
                    innerRadius={56}
                    outerRadius={84}
                    paddingAngle={2}
                    stroke={ringStroke}
                    strokeWidth={2}
                    isAnimationActive={false}
                  >
                    {breakdown.map((entry) => (
                      <Cell
                        key={entry.category}
                        fill={entry.color}
                        className={onSelectCategory ? 'cursor-pointer' : ''}
                        onClick={() => onSelectCategory?.(entry.category)}
                      />
                    ))}
                  </Pie>
                  <Tooltip content={<CategoryTooltip />} />
                </PieChart>
              ) : (
                <BarChart
                  data={breakdown}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 4, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke={gridColor} />
                  <XAxis
                    type="number"
                    tickFormatter={(v) => `₹${v}`}
                    tick={{ fontSize: 11, fill: tickColor }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    type="category"
                    dataKey="shortLabel"
                    width={64}
                    tick={{ fontSize: 11, fill: labelColor }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    content={<CategoryTooltip />}
                    cursor={{ fill: isDark ? '#1E293B' : '#F8FAFC' }}
                  />
                  <Bar dataKey="amount" radius={[0, 4, 4, 0]} barSize={18} isAnimationActive={false}>
                    {breakdown.map((entry) => (
                      <Cell
                        key={entry.category}
                        fill={entry.color}
                        className={onSelectCategory ? 'cursor-pointer' : ''}
                        onClick={() => onSelectCategory?.(entry.category)}
                      />
                    ))}
                  </Bar>
                </BarChart>
              )}
            </ResponsiveContainer>
            {chartType === 'donut' && (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[11px] text-[#64748B] dark:text-slate-400">Spent</span>
                <span className="text-base font-semibold font-mono tabular-nums text-[#0F172A] dark:text-slate-100">
                  {formatCurrency(totalSpent)}
                </span>
              </div>
            )}
          </div>

          <div className="lg:col-span-7 divide-y divide-[#F1F5F9] dark:divide-slate-800">
            {breakdown.map((item) => (
              <button
                key={item.category}
                type="button"
                onClick={() => onSelectCategory?.(item.category)}
                className="w-full py-2.5 flex items-center justify-between gap-4 text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded-md px-2 -mx-2 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: item.color }}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#0F172A] dark:text-slate-100 truncate">
                      {item.category}
                    </div>
                    <div className="text-xs text-[#64748B] dark:text-slate-400 tabular-nums">
                      {item.count} {item.count === 1 ? 'entry' : 'entries'} · {item.percentage}%
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-medium font-mono tabular-nums text-[#0F172A] dark:text-slate-100">
                    {formatCurrency(item.amount)}
                  </div>
                  <div className="w-20 h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden mt-1 ml-auto">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(4, item.percentage)}%`,
                        backgroundColor: item.color,
                      }}
                    />
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

export function WeeklyCashflowCard({
  series,
  weekReceived,
  weekSpent,
  isDark = false,
}: {
  series: DailyCashflowPoint[];
  weekReceived: number;
  weekSpent: number;
  isDark?: boolean;
}) {
  const hasAnyActivity = series.some((d) => d.received > 0 || d.spent > 0);
  const gridColor = isDark ? '#1E293B' : '#F1F5F9';
  const tickColor = isDark ? '#94A3B8' : '#64748B';

  return (
    <section className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-slate-800 rounded-xl p-5 sm:p-6 flex flex-col h-full">
      <div className="flex flex-wrap items-start justify-between gap-2 mb-5">
        <div>
          <h2 className="text-base font-semibold text-[#0F172A] dark:text-slate-100 tracking-tight">
            Last 7 days
          </h2>
          <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
            Today and the 6 days before it
          </p>
        </div>
        <div className="text-right text-xs font-mono tabular-nums space-y-0.5">
          <div className="text-[#15803D] dark:text-emerald-400">
            In {formatCurrency(weekReceived)}
          </div>
          <div className="text-[#BE123C] dark:text-rose-400">
            Out {formatCurrency(weekSpent)}
          </div>
        </div>
      </div>

      {!hasAnyActivity ? (
        <div className="h-52 flex flex-col items-center justify-center text-center px-4">
          <p className="text-sm font-medium text-[#0F172A] dark:text-slate-100">
            Quiet week so far
          </p>
          <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1 max-w-xs">
            Entries from the past 7 days will appear here as a daily comparison.
          </p>
        </div>
      ) : (
        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={series}
              margin={{ top: 4, right: 4, left: -12, bottom: 0 }}
              barGap={2}
            >
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
              <XAxis
                dataKey="dayShort"
                tick={{ fontSize: 11, fill: tickColor }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tickFormatter={(v) => (v === 0 ? '0' : `₹${v}`)}
                tick={{ fontSize: 11, fill: tickColor }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                content={<CashflowTooltip />}
                cursor={{ fill: isDark ? '#1E293B' : '#F8FAFC' }}
              />
              <Bar
                dataKey="received"
                name="Received"
                fill={isDark ? '#14B8A6' : '#0F766E'}
                radius={[3, 3, 0, 0]}
                maxBarSize={18}
                isAnimationActive={false}
              />
              <Bar
                dataKey="spent"
                name="Spent"
                fill="#E11D48"
                radius={[3, 3, 0, 0]}
                maxBarSize={18}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      <div className="mt-auto pt-4 border-t border-[#F1F5F9] dark:border-slate-800 flex items-center gap-5 text-xs text-[#475569] dark:text-slate-400">
        <span className="inline-flex items-center gap-2">
          <span
            className="w-2.5 h-2.5 rounded-sm bg-[#0F766E] dark:bg-teal-500"
            aria-hidden="true"
          />
          Money received
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-sm bg-[#E11D48]" aria-hidden="true" />
          Money spent
        </span>
      </div>
    </section>
  );
}

export function WeekdayComparisonChart({
  data,
  isDark = false,
}: {
  data: WeekdaySplitPoint[];
  isDark?: boolean;
}) {
  const gridColor = isDark ? '#1E293B' : '#F1F5F9';
  const tickColor = isDark ? '#94A3B8' : '#64748B';
  const hasData = data.some((d) => d.averageSpend > 0);

  if (!hasData) {
    return (
      <div className="h-44 flex items-center justify-center text-xs text-[#64748B] dark:text-slate-400">
        Log expenses across weekdays and weekends to compare habits.
      </div>
    );
  }

  return (
    <div className="h-44 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 12, fill: tickColor }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tickFormatter={(v) => `₹${v}`}
            tick={{ fontSize: 11, fill: tickColor }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            content={<WeekdayTooltip />}
            cursor={{ fill: isDark ? '#1E293B' : '#F8FAFC' }}
          />
          <Bar dataKey="averageSpend" radius={[4, 4, 0, 0]} maxBarSize={48} isAnimationActive={false}>
            <Cell fill={isDark ? '#14B8A6' : '#0F766E'} />
            <Cell fill="#D97706" />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SimulatorProjectionChart({
  series,
  targetAmount,
  isDark = false,
}: {
  series: SimulationPoint[];
  targetAmount: number;
  isDark?: boolean;
}) {
  const gridColor = isDark ? '#1E293B' : '#F1F5F9';
  const tickColor = isDark ? '#94A3B8' : '#64748B';

  if (series.length === 0) {
    return (
      <div className="h-56 flex items-center justify-center text-xs text-[#64748B] dark:text-slate-400">
        Create a savings goal above to simulate your timeline.
      </div>
    );
  }

  return (
    <div className="h-56 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={series} margin={{ top: 10, right: 12, left: -6, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
          <XAxis
            dataKey="dayLabel"
            tick={{ fontSize: 11, fill: tickColor }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tickFormatter={(v) => `₹${v}`}
            tick={{ fontSize: 11, fill: tickColor }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip content={<SimulatorTooltip />} />
          <ReferenceLine
            y={targetAmount}
            stroke={isDark ? '#475569' : '#94A3B8'}
            strokeDasharray="4 4"
            label={{
              value: `Goal ${formatCurrency(targetAmount)}`,
              position: 'insideTopRight',
              fill: tickColor,
              fontSize: 11,
            }}
          />
          <Line
            type="monotone"
            dataKey="currentProjected"
            name="Current pace"
            stroke={isDark ? '#64748B' : '#94A3B8'}
            strokeWidth={2}
            strokeDasharray="5 4"
            dot={false}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="simulatedProjected"
            name="Simulated pace"
            stroke={isDark ? '#2DD4BF' : '#0F766E'}
            strokeWidth={2.5}
            dot={{ r: 3, fill: isDark ? '#2DD4BF' : '#0F766E' }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function MonthlyTrendChart({
  data,
  isDark = false,
}: {
  data: MonthlyTrendPoint[];
  isDark?: boolean;
}) {
  const gridColor = isDark ? '#1E293B' : '#F1F5F9';
  const tickColor = isDark ? '#94A3B8' : '#64748B';

  if (data.length === 0) {
    return (
      <div className="h-52 flex items-center justify-center text-xs text-[#64748B] dark:text-slate-400">
        Log entries across months to see your monthly trend.
      </div>
    );
  }

  return (
    <div className="h-52 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: -12, bottom: 0 }} barGap={4}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={gridColor} />
          <XAxis
            dataKey="label"
            tick={{ fontSize: 12, fill: tickColor }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            tickFormatter={(v) => `₹${v}`}
            tick={{ fontSize: 11, fill: tickColor }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            content={({ active, payload }) => {
              if (!active || !payload || payload.length === 0) return null;
              const p = payload[0]?.payload as MonthlyTrendPoint | undefined;
              if (!p) return null;
              return (
                <div className="bg-white dark:bg-slate-900 border border-[#E4E7EC] dark:border-slate-700 rounded-lg px-3 py-2 shadow-sm text-xs space-y-1">
                  <div className="font-medium text-[#0F172A] dark:text-slate-100">{p.label}</div>
                  <div className="flex items-center justify-between gap-4 font-mono tabular-nums text-[#15803D] dark:text-emerald-400">
                    <span>Received</span>
                    <span>{formatCurrency(p.received)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 font-mono tabular-nums text-[#BE123C] dark:text-rose-400">
                    <span>Spent</span>
                    <span>{formatCurrency(p.spent)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 font-mono tabular-nums text-[#0F172A] dark:text-slate-100 border-t border-[#F1F5F9] dark:border-slate-800 pt-1">
                    <span>Net</span>
                    <span>
                      {p.saved < 0 ? '−' : '+'}
                      {formatCurrency(Math.abs(p.saved))}
                    </span>
                  </div>
                </div>
              );
            }}
            cursor={{ fill: isDark ? '#1E293B' : '#F8FAFC' }}
          />
          <Bar
            dataKey="received"
            name="Received"
            fill={isDark ? '#14B8A6' : '#0F766E'}
            radius={[4, 4, 0, 0]}
            maxBarSize={32}
            isAnimationActive={false}
          />
          <Bar
            dataKey="spent"
            name="Spent"
            fill="#E11D48"
            radius={[4, 4, 0, 0]}
            maxBarSize={32}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
