import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Pencil,
  PieChart,
  Repeat,
  Target,
  TrendingUp,
  Users,
} from 'lucide-react';
import { getPaymentMethodLabel, RecurringRule, Transaction } from '../types/finance';
import { FinancialSummary, SmartAlert } from '../utils/analytics';
import {
  formatCurrency,
  formatReadableDate,
  formatSignedCurrency,
} from '../utils/dates';
import { CategoryChartCard, WeeklyCashflowCard } from './SpendingCharts';

interface DashboardViewProps {
  summary: FinancialSummary;
  isDark: boolean;
  onAddEntry: () => void;
  onEditEntry: (tx: Transaction) => void;
  onOpenPlan: () => void;
  onOpenCalendar: () => void;
  onOpenHistory: (categoryFilter?: string) => void;
  onSelectPrimaryGoal: (goalId: string) => void;
  onLogRecurring: (rule: RecurringRule) => void;
}

function getAlertPresentation(alert: SmartAlert) {
  switch (alert.tone) {
    case 'teal':
      return {
        container:
          'bg-[#F0FDFA] dark:bg-teal-950/35 border-[#CCFBF1] dark:border-teal-900/70',
        titleColor: 'text-[#0F766E] dark:text-teal-300',
        icon: alert.kind === 'goal' ? CalendarClock : CheckCircle2,
      };
    case 'amber':
      return {
        container:
          'bg-[#FFFBEB] dark:bg-amber-950/30 border-[#FDE68A] dark:border-amber-900/70',
        titleColor: 'text-[#B45309] dark:text-amber-300',
        icon:
          alert.kind === 'category'
            ? PieChart
            : alert.kind === 'recurring'
              ? Repeat
              : AlertTriangle,
      };
    case 'rose':
      return {
        container:
          'bg-[#FFF1F2] dark:bg-rose-950/35 border-[#FECDD3] dark:border-rose-900/70',
        titleColor: 'text-[#BE123C] dark:text-rose-300',
        icon: AlertTriangle,
      };
    default:
      return {
        container:
          'bg-slate-50 dark:bg-slate-800/50 border-[#E4E7EC] dark:border-slate-700',
        titleColor: 'text-[#0F172A] dark:text-slate-200',
        icon: alert.kind === 'iou' ? Users : TrendingUp,
      };
  }
}

export function DashboardView({
  summary,
  isDark,
  onAddEntry,
  onEditEntry,
  onOpenPlan,
  onOpenCalendar,
  onOpenHistory,
  onSelectPrimaryGoal,
  onLogRecurring,
}: DashboardViewProps) {
  const recentEntries = summary.sortedTransactions.slice(0, 5);
  const { primaryGoalProgress, goalProgressList, dueRecurringRules, categoryBudgetStatuses } =
    summary;

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A] dark:text-slate-100 tracking-tight balance-headline">
            Pocket money overview
          </h1>
          <p className="text-sm text-[#475569] dark:text-slate-400 mt-1">
            Track what comes in, where it goes, and how close you are to your savings goals.
          </p>
        </div>
        <div className="text-xs font-mono tabular-nums text-[#64748B] dark:text-slate-400 flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>30d avg: {formatCurrency(summary.avgDailySpend30d)}/day</span>
          {summary.safeToSpendDaily !== null && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#0F766E] dark:text-teal-400 font-medium">
                Safe to spend: {formatCurrency(summary.safeToSpendDaily)}/day ({summary.daysLeftInMonth}d left)
              </span>
            </>
          )}
        </div>
      </div>

      {/* Key totals strip — single-elevation hairline container */}
      <section
        data-tour="kpi-strip"
        aria-label="Key financial totals"
        className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-slate-800 rounded-xl grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#E4E7EC] dark:divide-slate-800"
      >
        <div className="p-5 sm:p-6">
          <div className="text-xs font-medium text-[#64748B] dark:text-slate-400">
            Current balance
          </div>
          <div
            className={`mt-2 text-2xl sm:text-3xl font-semibold font-mono tabular-nums tracking-tight ${
              summary.balance < 0
                ? 'text-[#BE123C] dark:text-rose-400'
                : 'text-[#0F172A] dark:text-slate-100'
            }`}
          >
            {formatSignedCurrency(summary.balance)}
          </div>
          <div className="mt-1.5 text-xs text-[#64748B] dark:text-slate-400">
            {summary.balance >= 0 ? 'Available to save' : 'Spending exceeds income'}
          </div>
        </div>

        <div className="p-5 sm:p-6 border-l border-[#E4E7EC] dark:border-slate-800 lg:border-l-0">
          <div className="text-xs font-medium text-[#64748B] dark:text-slate-400">
            Total received
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-semibold font-mono tabular-nums tracking-tight text-[#15803D] dark:text-emerald-400">
            {formatCurrency(summary.totalReceived)}
          </div>
          <div className="mt-1.5 text-xs text-[#64748B] dark:text-slate-400 tabular-nums">
            {formatCurrency(summary.thisWeekReceived)} last 7 days
          </div>
        </div>

        <div className="p-5 sm:p-6">
          <div className="text-xs font-medium text-[#64748B] dark:text-slate-400">
            Total spent
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-semibold font-mono tabular-nums tracking-tight text-[#BE123C] dark:text-rose-400">
            {formatCurrency(summary.totalSpent)}
          </div>
          <div className="mt-1.5 text-xs text-[#64748B] dark:text-slate-400 tabular-nums">
            {formatCurrency(summary.thisWeekSpent)} last 7 days
          </div>
        </div>

        <div className="p-5 sm:p-6 border-l border-[#E4E7EC] dark:border-slate-800 lg:border-l-0">
          <div className="text-xs font-medium text-[#64748B] dark:text-slate-400">
            Savings rate
          </div>
          <div className="mt-2 text-2xl sm:text-3xl font-semibold font-mono tabular-nums tracking-tight text-[#0F172A] dark:text-slate-100">
            {summary.savingsRate}%
          </div>
          <div className="mt-1.5 text-xs text-[#64748B] dark:text-slate-400 tabular-nums">
            {summary.currentNoSpendStreak}-day no-spend streak
          </div>
        </div>
      </section>

      {/* Wallet Split Strip (UPI / Cash / Card) */}
      <section
        data-tour="wallet-strip"
        aria-label="Wallet balances by payment mode"
        className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-slate-800 rounded-xl grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-[#E4E7EC] dark:divide-slate-800"
      >
        {summary.walletBreakdown.map((wallet) => (
          <div key={wallet.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-sm shrink-0"
                style={{ backgroundColor: wallet.color }}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="text-xs font-medium text-[#0F172A] dark:text-slate-100 truncate">
                  {wallet.label}
                </div>
                <div className="text-[11px] text-[#64748B] dark:text-slate-400 tabular-nums">
                  {wallet.spendSharePct}% of spending
                </div>
              </div>
            </div>
            <div
              className={`text-sm font-semibold font-mono tabular-nums shrink-0 ${
                wallet.balance < 0
                  ? 'text-[#BE123C] dark:text-rose-400'
                  : 'text-[#0F172A] dark:text-slate-100'
              }`}
            >
              {formatSignedCurrency(wallet.balance)}
            </div>
          </div>
        ))}
      </section>

      {/* Smart Alerts (F6) */}
      <section data-tour="smart-alerts" aria-label="Smart alerts" className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {summary.smartAlerts.slice(0, 3).map((alert) => {
          const style = getAlertPresentation(alert);
          const Icon = style.icon;
          return (
            <div
              key={alert.id}
              className={`border rounded-xl p-4 flex items-start gap-3 ${style.container}`}
            >
              <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${style.titleColor}`} aria-hidden="true" />
              <div className="min-w-0">
                <div className={`text-xs font-semibold ${style.titleColor}`}>
                  {alert.title}
                </div>
                <p className="text-sm leading-snug mt-1 text-[#0F172A] dark:text-slate-100">
                  {alert.message}
                </p>
              </div>
            </div>
          );
        })}
      </section>

      {/* Primary Savings Goal + Multi-Goal Switcher (F5 + Feature #1) */}
      <section className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-slate-800 rounded-xl p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-medium text-[#0F766E] dark:text-teal-400">
              <Target className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Primary savings goal</span>
            </div>
            <h2 className="text-lg sm:text-xl font-semibold text-[#0F172A] dark:text-slate-100 mt-1 tracking-tight">
              {primaryGoalProgress ? primaryGoalProgress.goal.title : 'No savings goal set yet'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onOpenPlan}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0F172A] dark:text-slate-200 border border-[#CBD5E1] dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer no-print"
          >
            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
            Manage goals & plan
          </button>
        </div>

        {/* Multi-goal quick switcher */}
        {goalProgressList.length > 1 && (
          <div className="mt-4 flex flex-wrap gap-1.5 no-print" role="group" aria-label="Switch primary goal">
            {goalProgressList.map((gp) => {
              const isSelected = primaryGoalProgress?.goal.id === gp.goal.id;
              return (
                <button
                  key={gp.goal.id}
                  type="button"
                  onClick={() => onSelectPrimaryGoal(gp.goal.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                    isSelected
                      ? 'bg-[#0F766E] text-white border-[#0F766E]'
                      : 'bg-white dark:bg-slate-900 text-[#475569] dark:text-slate-300 border-[#E4E7EC] dark:border-slate-700 hover:border-[#CBD5E1] dark:hover:border-slate-600'
                  }`}
                >
                  {gp.goal.title} · {Math.round(gp.percentage)}%
                </button>
              );
            })}
          </div>
        )}

        {primaryGoalProgress ? (
          <div className="mt-5 space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
              <div className="font-mono tabular-nums text-[#0F172A] dark:text-slate-100">
                <span className="font-semibold text-base">
                  {formatCurrency(primaryGoalProgress.savedAmount)}
                </span>{' '}
                <span className="text-[#64748B] dark:text-slate-400">
                  saved of {formatCurrency(primaryGoalProgress.goal.targetAmount)}
                </span>
              </div>
              <div className="font-mono tabular-nums font-semibold text-[#0F766E] dark:text-teal-400">
                {primaryGoalProgress.percentage}%
              </div>
            </div>

            <div
              className="h-3 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden"
              role="progressbar"
              aria-valuenow={primaryGoalProgress.percentage}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`Savings progress toward ${primaryGoalProgress.goal.title}`}
            >
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${primaryGoalProgress.percentage}%`,
                  backgroundColor:
                    primaryGoalProgress.status === 'achieved'
                      ? '#15803D'
                      : primaryGoalProgress.status === 'overdue'
                        ? '#BE123C'
                        : isDark
                          ? '#2DD4BF'
                          : '#0F766E',
                }}
              />
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#475569] dark:text-slate-400 tabular-nums">
              <span>
                Target date: {formatReadableDate(primaryGoalProgress.goal.targetDate, true)}
              </span>
              <span aria-hidden="true">·</span>
              {primaryGoalProgress.status === 'achieved' ? (
                <span className="font-medium text-[#15803D] dark:text-emerald-400">
                  Goal complete
                </span>
              ) : primaryGoalProgress.status === 'overdue' ? (
                <span className="font-medium text-[#BE123C] dark:text-rose-400">
                  {formatCurrency(primaryGoalProgress.remainingAmount)} still needed ·{' '}
                  {Math.abs(primaryGoalProgress.daysRemaining)} days past target
                </span>
              ) : primaryGoalProgress.status === 'due-today' ? (
                <span className="font-medium text-[#B45309] dark:text-amber-400">
                  {formatCurrency(primaryGoalProgress.remainingAmount)} needed today
                </span>
              ) : (
                <span>
                  {formatCurrency(primaryGoalProgress.remainingAmount)} left ·{' '}
                  {primaryGoalProgress.daysRemaining}{' '}
                  {primaryGoalProgress.daysRemaining === 1 ? 'day' : 'days'} remaining ·{' '}
                  <strong className="font-semibold text-[#0F172A] dark:text-slate-100">
                    {formatCurrency(primaryGoalProgress.dailyNeeded)}/day
                  </strong>
                </span>
              )}
            </div>
          </div>
        ) : (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-[#64748B] dark:text-slate-400 max-w-md">
              Set a target amount in rupees and a target date so MoneyWise can calculate how much to save every day.
            </p>
            <button
              type="button"
              onClick={onOpenPlan}
              className="px-4 py-2 text-sm font-medium text-white bg-[#0F766E] rounded-lg hover:bg-[#0D6B5F] transition-colors whitespace-nowrap cursor-pointer"
            >
              Create goal
            </button>
          </div>
        )}
      </section>

      {/* Compact Action Strip: Recurring Due + Category Envelopes + Friend IOUs */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Recurring Due */}
        <section className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-slate-800 rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0F172A] dark:text-slate-100">
              <Repeat className="w-4 h-4 text-[#0F766E] dark:text-teal-400" aria-hidden="true" />
              <span>Recurring due</span>
            </div>
            <button
              type="button"
              onClick={onOpenPlan}
              className="text-xs font-medium text-[#0F766E] dark:text-teal-400 hover:underline cursor-pointer"
            >
              All rules
            </button>
          </div>
          {dueRecurringRules.length > 0 ? (
            <div className="space-y-2.5">
              {dueRecurringRules.slice(0, 2).map((rule) => (
                <div
                  key={rule.id}
                  className="flex items-center justify-between gap-3 text-sm"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-[#0F172A] dark:text-slate-100 truncate">
                      {rule.title}
                    </div>
                    <div className="text-xs font-mono tabular-nums text-[#64748B] dark:text-slate-400">
                      {rule.type === 'in' ? '+' : '−'}
                      {formatCurrency(rule.amount)} · Due {formatReadableDate(rule.nextDueDate)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onLogRecurring(rule)}
                    className="px-2.5 py-1.5 text-xs font-medium text-white bg-[#0F766E] rounded-md hover:bg-[#0D6B5F] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Log now
                  </button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#64748B] dark:text-slate-400 mt-auto">
              All scheduled pocket money and subscriptions are up to date.
            </p>
          )}
        </section>

        {/* Envelope Health */}
        <section className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-slate-800 rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0F172A] dark:text-slate-100">
              <PieChart className="w-4 h-4 text-[#0F766E] dark:text-teal-400" aria-hidden="true" />
              <span>Category budgets</span>
            </div>
            <button
              type="button"
              onClick={onOpenPlan}
              className="text-xs font-medium text-[#0F766E] dark:text-teal-400 hover:underline cursor-pointer"
            >
              Edit limits
            </button>
          </div>
          {categoryBudgetStatuses.length > 0 ? (
            <div className="space-y-2.5">
              {categoryBudgetStatuses.slice(0, 2).map((env) => (
                <div key={env.category} className="space-y-1">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="font-medium text-[#0F172A] dark:text-slate-100 truncate">
                      {env.category}
                    </span>
                    <span
                      className={`font-mono ${
                        env.status === 'over'
                          ? 'text-[#BE123C] dark:text-rose-400 font-semibold'
                          : env.status === 'warning'
                            ? 'text-[#B45309] dark:text-amber-400 font-semibold'
                            : 'text-[#64748B] dark:text-slate-400'
                      }`}
                    >
                      {formatCurrency(env.spentThisMonth)} / {formatCurrency(env.limit)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, env.percentage)}%`,
                        backgroundColor:
                          env.status === 'over'
                            ? '#BE123C'
                            : env.status === 'warning'
                              ? '#D97706'
                              : '#0F766E',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#64748B] dark:text-slate-400 mt-auto">
              Set monthly category limits in Goals & Plan to catch overspending early.
            </p>
          )}
        </section>

        {/* Pending Friend Splits (IOUs) */}
        <section className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-slate-800 rounded-xl p-5 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#0F172A] dark:text-slate-100">
              <Users className="w-4 h-4 text-[#0F766E] dark:text-teal-400" aria-hidden="true" />
              <span>Friend IOUs</span>
            </div>
            <button
              type="button"
              onClick={onOpenCalendar}
              className="text-xs font-medium text-[#0F766E] dark:text-teal-400 hover:underline cursor-pointer"
            >
              Manage
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3 text-xs tabular-nums">
            <div>
              <div className="text-[#64748B] dark:text-slate-400">Owed to you</div>
              <div className="mt-1 text-base font-semibold font-mono text-[#15803D] dark:text-emerald-400">
                {formatCurrency(summary.iouOwedToMe)}
              </div>
            </div>
            <div>
              <div className="text-[#64748B] dark:text-slate-400">You owe</div>
              <div className="mt-1 text-base font-semibold font-mono text-[#BE123C] dark:text-rose-400">
                {formatCurrency(summary.iouIOwe)}
              </div>
            </div>
          </div>
          <div className="text-xs text-[#64748B] dark:text-slate-400 mt-auto pt-2 tabular-nums">
            {summary.openIOUCount === 0
              ? 'All friend splits are settled.'
              : `${summary.openIOUCount} open ${summary.openIOUCount === 1 ? 'record' : 'records'} · Net ${summary.iouNet < 0 ? '−' : '+'}${formatCurrency(Math.abs(summary.iouNet))}`}
          </div>
        </section>
      </div>

      {/* Charts grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div className="xl:col-span-7">
          <CategoryChartCard
            breakdown={summary.categoryBreakdown}
            totalSpent={summary.totalSpent}
            onSelectCategory={(cat) => onOpenHistory(cat)}
            isDark={isDark}
          />
        </div>
        <div className="xl:col-span-5">
          <WeeklyCashflowCard
            series={summary.weeklySeries}
            weekReceived={summary.thisWeekReceived}
            weekSpent={summary.thisWeekSpent}
            isDark={isDark}
          />
        </div>
      </div>

      {/* Recent Entries Preview */}
      <section className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="flex items-center justify-between gap-4 px-5 sm:px-6 py-4 border-b border-[#E4E7EC] dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A] dark:text-slate-100 tracking-tight">
              Recent activity
            </h2>
            <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
              Newest records first
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenHistory()}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F766E] dark:text-teal-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer no-print"
          >
            View all history
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>

        {recentEntries.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm font-medium text-[#0F172A] dark:text-slate-100">
              No entries logged yet
            </p>
            <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1">
              Record pocket money received or an expense to populate your dashboard.
            </p>
            <button
              type="button"
              onClick={onAddEntry}
              className="mt-4 px-4 py-2 text-sm font-medium text-white bg-[#0F766E] rounded-lg hover:bg-[#0D6B5F] transition-colors cursor-pointer"
            >
              Log first entry
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
            {recentEntries.map((tx) => (
              <div
                key={tx.id}
                className="px-5 sm:px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[#0F172A] dark:text-slate-100 truncate">
                    {tx.note || tx.category}
                  </div>
                  <div className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-2">
                    <span>{tx.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {formatReadableDate(tx.date, true)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{tx.type === 'in' ? 'Received' : 'Spent'}</span>
                    <span aria-hidden="true">·</span>
                    <span>{getPaymentMethodLabel(tx.paymentMethod)}</span>
                  </div>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span
                    className={`text-sm font-semibold font-mono tabular-nums ${
                      tx.type === 'in'
                        ? 'text-[#15803D] dark:text-emerald-400'
                        : 'text-[#0F172A] dark:text-slate-100'
                    }`}
                  >
                    {tx.type === 'in' ? '+' : '−'}
                    {formatCurrency(tx.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onEditEntry(tx)}
                    aria-label={`Edit entry ${tx.note || tx.category}`}
                    className="h-8 w-8 flex items-center justify-center rounded-md text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer no-print"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
