import {
  BudgetSettings,
  getCategoryColor,
  getCategoryShortLabel,
  IOURecord,
  PAYMENT_METHODS,
  PaymentMethod,
  RecurringRule,
  SavingsGoal,
  Transaction,
} from '../types/finance';
import {
  addDaysISO,
  diffDaysISO,
  formatCurrency,
  formatReadableDate,
  formatShortMonth,
  formatShortWeekday,
  getDaysLeftInMonthISO,
  getMonthKey,
  getPreviousWeekRange,
  getThisMonthRange,
  getThisWeekRange,
  getTodayISO,
  isWeekendISO,
} from './dates';

export interface CategoryBreakdownItem {
  category: string;
  shortLabel: string;
  amount: number;
  percentage: number;
  count: number;
  color: string;
}

export interface CategoryBudgetStatus {
  category: string;
  color: string;
  spentThisMonth: number;
  limit: number;
  remaining: number;
  percentage: number;
  status: 'safe' | 'warning' | 'over';
}

export interface DailyCashflowPoint {
  date: string;
  label: string;
  dayShort: string;
  received: number;
  spent: number;
}

export interface CalendarDayCell {
  date: string;
  received: number;
  spent: number;
  count: number;
  intensity: 0 | 1 | 2 | 3 | 4;
}

export interface WeekdaySplitPoint {
  label: string;
  averageSpend: number;
  totalSpend: number;
  days: number;
}

export interface GoalProgress {
  goal: SavingsGoal;
  savedAmount: number;
  remainingAmount: number;
  daysRemaining: number;
  dailyNeeded: number;
  percentage: number;
  status: 'achieved' | 'on-track' | 'due-today' | 'overdue';
}

export type AlertTone = 'teal' | 'amber' | 'rose' | 'neutral';

export interface SmartAlert {
  id: string;
  title: string;
  message: string;
  tone: AlertTone;
  kind: 'goal' | 'category' | 'activity' | 'budget' | 'recurring' | 'iou';
}

export interface Milestone {
  id: string;
  title: string;
  description: string;
  achieved: boolean;
  progressLabel: string;
}

export interface CoachTip {
  id: string;
  title: string;
  detail: string;
  impactLabel: string;
}

export interface SimulationInput {
  snackCutPercent: number; // 0..80
  extraDailySaving: number; // ₹ per day 0..300
  oneTimeBonus: number; // ₹ 0..10000
}

export interface SimulationPoint {
  dayLabel: string;
  currentProjected: number;
  simulatedProjected: number;
  target: number;
}

export interface SimulationResult {
  dailySavedFromCut: number;
  totalExtraDaily: number;
  baselineDaysToGoal: number | null;
  simulatedDaysToGoal: number | null;
  daysSaved: number;
  series: SimulationPoint[];
}

export interface WalletBreakdownItem {
  id: PaymentMethod;
  label: string;
  shortLabel: string;
  color: string;
  received: number;
  spent: number;
  balance: number;
  spendSharePct: number;
}

export interface MonthlyTrendPoint {
  monthKey: string;
  label: string;
  received: number;
  spent: number;
  saved: number;
}

export interface FinancialSummary {
  totalReceived: number;
  totalSpent: number;
  balance: number;
  savingsRate: number;
  thisWeekReceived: number;
  thisWeekSpent: number;
  prevWeekSpent: number;
  thisMonthSpent: number;
  thisMonthByCategory: Record<string, number>;
  safeToSpendDaily: number | null;
  daysLeftInMonth: number;
  avgDailySpend30d: number;
  highestSpendDay: { date: string; amount: number } | null;
  categoryBreakdown: CategoryBreakdownItem[];
  categoryBudgetStatuses: CategoryBudgetStatus[];
  walletBreakdown: WalletBreakdownItem[];
  monthlyTrend: MonthlyTrendPoint[];
  weeklySeries: DailyCashflowPoint[];
  calendar84: CalendarDayCell[];
  weekdayVsWeekend: WeekdaySplitPoint[];
  goalProgressList: GoalProgress[];
  primaryGoalProgress: GoalProgress | null;
  dueRecurringRules: RecurringRule[];
  upcomingRecurringRules: RecurringRule[];
  iouOwedToMe: number;
  iouIOwe: number;
  iouNet: number;
  openIOUCount: number;
  smartAlerts: SmartAlert[];
  coachTips: CoachTip[];
  currentNoSpendStreak: number;
  bestNoSpendStreak: number;
  daysSinceLastEntry: number | null;
  milestones: Milestone[];
  sortedTransactions: Transaction[];
}

export function sortTransactionsNewestFirst(transactions: Transaction[]): Transaction[] {
  return [...transactions].sort((a, b) => {
    if (b.date !== a.date) return b.date.localeCompare(a.date);
    return b.createdAt - a.createdAt;
  });
}

function computeStreaks(transactions: Transaction[], todayISO: string): {
  current: number;
  best: number;
} {
  if (transactions.length === 0) return { current: 0, best: 0 };

  const expenseDates = new Set(
    transactions.filter((t) => t.type === 'out').map((t) => t.date)
  );
  const earliestDate = transactions.reduce(
    (min, t) => (t.date < min ? t.date : min),
    todayISO
  );
  const totalSpanDays = Math.min(365, Math.max(0, diffDaysISO(earliestDate, todayISO)));

  let current = 0;
  for (let i = 0; i <= totalSpanDays; i += 1) {
    const dayISO = addDaysISO(todayISO, -i);
    if (!expenseDates.has(dayISO)) current += 1;
    else break;
  }

  let best = 0;
  let running = 0;
  for (let i = totalSpanDays; i >= 0; i -= 1) {
    const dayISO = addDaysISO(todayISO, -i);
    if (!expenseDates.has(dayISO)) {
      running += 1;
      if (running > best) best = running;
    } else {
      running = 0;
    }
  }

  return { current, best };
}

export function computeGoalProgress(
  goal: SavingsGoal,
  balance: number,
  todayISO: string = getTodayISO()
): GoalProgress {
  const savedAmount = Math.max(
    0,
    goal.customSavedOffset !== undefined ? goal.customSavedOffset : balance
  );
  const remainingAmount = Math.max(0, goal.targetAmount - savedAmount);
  const daysRemaining = diffDaysISO(todayISO, goal.targetDate);
  const rawPct = goal.targetAmount > 0 ? (savedAmount / goal.targetAmount) * 100 : 0;
  const percentage = Math.min(100, Math.round(rawPct * 10) / 10);

  let status: GoalProgress['status'] = 'on-track';
  let dailyNeeded = 0;

  if (remainingAmount <= 0) {
    status = 'achieved';
  } else if (daysRemaining < 0) {
    status = 'overdue';
    dailyNeeded = remainingAmount;
  } else if (daysRemaining === 0) {
    status = 'due-today';
    dailyNeeded = remainingAmount;
  } else {
    status = 'on-track';
    dailyNeeded = Math.ceil(remainingAmount / daysRemaining);
  }

  return {
    goal,
    savedAmount,
    remainingAmount,
    daysRemaining,
    dailyNeeded,
    percentage,
    status,
  };
}

export function computeSimulation(
  goalProgress: GoalProgress | null,
  summary: Pick<FinancialSummary, 'thisMonthByCategory' | 'totalReceived' | 'totalSpent'>,
  input: SimulationInput
): SimulationResult {
  if (!goalProgress) {
    return {
      dailySavedFromCut: 0,
      totalExtraDaily: input.extraDailySaving,
      baselineDaysToGoal: null,
      simulatedDaysToGoal: null,
      daysSaved: 0,
      series: [],
    };
  }

  const snackMonthly = summary.thisMonthByCategory['Food & snacks'] ?? 0;
  const snackDaily = snackMonthly / Math.max(1, new Date().getDate());
  const dailySavedFromCut = Math.round(((snackDaily * input.snackCutPercent) / 100) * 10) / 10;
  const totalExtraDaily = Math.round((dailySavedFromCut + input.extraDailySaving) * 10) / 10;

  // Baseline daily pace from goal timeline or ₹25 default if overdue
  const baselinePace =
    goalProgress.status === 'on-track' && goalProgress.dailyNeeded > 0
      ? goalProgress.dailyNeeded
      : Math.max(15, Math.round((summary.totalReceived - summary.totalSpent) / 30));

  const target = goalProgress.goal.targetAmount;
  const currentSaved = goalProgress.savedAmount;
  const simStartSaved = currentSaved + input.oneTimeBonus;

  const remBase = Math.max(0, target - currentSaved);
  const remSim = Math.max(0, target - simStartSaved);

  const baselineDaysToGoal =
    remBase <= 0 ? 0 : baselinePace > 0 ? Math.ceil(remBase / baselinePace) : null;
  const simPace = baselinePace + totalExtraDaily;
  const simulatedDaysToGoal =
    remSim <= 0 ? 0 : simPace > 0 ? Math.ceil(remSim / simPace) : null;

  const daysSaved =
    baselineDaysToGoal !== null && simulatedDaysToGoal !== null
      ? Math.max(0, baselineDaysToGoal - simulatedDaysToGoal)
      : 0;

  const horizon = Math.min(90, Math.max(21, (baselineDaysToGoal ?? 30) + 5));
  const steps = 8;
  const series: SimulationPoint[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const day = Math.round((horizon * i) / steps);
    series.push({
      dayLabel: day === 0 ? 'Today' : `Day ${day}`,
      currentProjected: Math.min(target, Math.round(currentSaved + baselinePace * day)),
      simulatedProjected: Math.min(target, Math.round(simStartSaved + simPace * day)),
      target,
    });
  }

  return {
    dailySavedFromCut,
    totalExtraDaily,
    baselineDaysToGoal,
    simulatedDaysToGoal,
    daysSaved,
    series,
  };
}

export function computeFinancialSummary(
  transactions: Transaction[],
  goals: SavingsGoal[],
  budget: BudgetSettings,
  recurring: RecurringRule[],
  ious: IOURecord[],
  todayISO: string = getTodayISO()
): FinancialSummary {
  const sortedTransactions = sortTransactionsNewestFirst(transactions);
  const thisWeek = getThisWeekRange(todayISO);
  const prevWeek = getPreviousWeekRange(todayISO);
  const thisMonth = getThisMonthRange(todayISO);
  const last30Start = addDaysISO(todayISO, -29);

  let totalReceived = 0;
  let totalSpent = 0;
  let thisWeekReceived = 0;
  let thisWeekSpent = 0;
  let prevWeekSpent = 0;
  let thisMonthSpent = 0;
  let last30Spent = 0;

  const thisMonthByCategory: Record<string, number> = {};
  const categoryTotals = new Map<string, { amount: number; count: number }>();
  const dailyMap = new Map<string, { received: number; spent: number; count: number }>();
  const walletMap: Record<PaymentMethod, { received: number; spent: number }> = {
    upi: { received: 0, spent: 0 },
    cash: { received: 0, spent: 0 },
    card: { received: 0, spent: 0 },
  };
  const monthMap = new Map<string, { received: number; spent: number }>();

  let weekdayTotal = 0;
  let weekendTotal = 0;
  const weekdayDates = new Set<string>();
  const weekendDates = new Set<string>();

  let highestSpendDay: { date: string; amount: number } | null = null;

  for (const t of sortedTransactions) {
    const pm: PaymentMethod = t.paymentMethod ?? 'upi';
    const mk = getMonthKey(t.date);
    const mEntry = monthMap.get(mk) ?? { received: 0, spent: 0 };

    if (t.type === 'in') {
      totalReceived += t.amount;
      walletMap[pm].received += t.amount;
      mEntry.received += t.amount;
      if (t.date >= thisWeek.start && t.date <= thisWeek.end) {
        thisWeekReceived += t.amount;
      }
    } else {
      totalSpent += t.amount;
      walletMap[pm].spent += t.amount;
      mEntry.spent += t.amount;
      if (t.date >= thisWeek.start && t.date <= thisWeek.end) {
        thisWeekSpent += t.amount;
      }
      if (t.date >= prevWeek.start && t.date <= prevWeek.end) {
        prevWeekSpent += t.amount;
      }
      if (t.date >= thisMonth.start && t.date <= thisMonth.end) {
        thisMonthSpent += t.amount;
        thisMonthByCategory[t.category] = (thisMonthByCategory[t.category] ?? 0) + t.amount;
      }
      if (t.date >= last30Start && t.date <= todayISO) {
        last30Spent += t.amount;
      }
      const existing = categoryTotals.get(t.category) ?? { amount: 0, count: 0 };
      categoryTotals.set(t.category, {
        amount: existing.amount + t.amount,
        count: existing.count + 1,
      });

      if (isWeekendISO(t.date)) {
        weekendTotal += t.amount;
        weekendDates.add(t.date);
      } else {
        weekdayTotal += t.amount;
        weekdayDates.add(t.date);
      }
    }

    const dayEntry = dailyMap.get(t.date) ?? { received: 0, spent: 0, count: 0 };
    if (t.type === 'in') dayEntry.received += t.amount;
    else dayEntry.spent += t.amount;
    dayEntry.count += 1;
    dailyMap.set(t.date, dayEntry);
    monthMap.set(mk, mEntry);
  }

  for (const [date, info] of dailyMap.entries()) {
    if (info.spent > 0 && (!highestSpendDay || info.spent > highestSpendDay.amount)) {
      highestSpendDay = { date, amount: Math.round(info.spent * 100) / 100 };
    }
  }

  const balance = totalReceived - totalSpent;
  const savingsRate =
    totalReceived > 0
      ? Math.max(0, Math.round(((totalReceived - totalSpent) / totalReceived) * 100))
      : 0;

  const avgDailySpend30d = Math.round(last30Spent / 30);
  const daysLeftInMonth = getDaysLeftInMonthISO(todayISO);
  const safeToSpendDaily =
    budget.monthlyLimit > 0
      ? Math.max(0, Math.floor((budget.monthlyLimit - thisMonthSpent) / daysLeftInMonth))
      : null;

  const walletBreakdown: WalletBreakdownItem[] = PAYMENT_METHODS.map((pm) => {
    const rec = Math.round(walletMap[pm.id].received * 100) / 100;
    const sp = Math.round(walletMap[pm.id].spent * 100) / 100;
    return {
      id: pm.id,
      label: pm.label,
      shortLabel: pm.shortLabel,
      color: pm.color,
      received: rec,
      spent: sp,
      balance: Math.round((rec - sp) * 100) / 100,
      spendSharePct: totalSpent > 0 ? Math.round((sp / totalSpent) * 100) : 0,
    };
  });

  const monthlyTrend: MonthlyTrendPoint[] = Array.from(monthMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-4)
    .map(([monthKey, vals]) => ({
      monthKey,
      label: formatShortMonth(monthKey),
      received: Math.round(vals.received),
      spent: Math.round(vals.spent),
      saved: Math.round(vals.received - vals.spent),
    }));

  const categoryBreakdown: CategoryBreakdownItem[] = Array.from(categoryTotals.entries())
    .map(([category, data]) => ({
      category,
      shortLabel: getCategoryShortLabel(category),
      amount: Math.round(data.amount * 100) / 100,
      percentage: totalSpent > 0 ? Math.round((data.amount / totalSpent) * 100) : 0,
      count: data.count,
      color: getCategoryColor(category),
    }))
    .sort((a, b) => b.amount - a.amount);

  const categoryBudgetStatuses: CategoryBudgetStatus[] = Object.entries(budget.categoryLimits)
    .filter(([, limit]) => limit > 0)
    .map(([category, limit]) => {
      const spent = Math.round((thisMonthByCategory[category] ?? 0) * 100) / 100;
      const pct = Math.round((spent / limit) * 100);
      return {
        category,
        color: getCategoryColor(category),
        spentThisMonth: spent,
        limit,
        remaining: Math.max(0, limit - spent),
        percentage: pct,
        status: (spent > limit ? 'over' : pct >= 80 ? 'warning' : 'safe') as CategoryBudgetStatus['status'],
      };
    })
    .sort((a, b) => b.percentage - a.percentage);

  // Last 7 days series
  const weeklySeries: DailyCashflowPoint[] = [];
  for (let i = 6; i >= 0; i -= 1) {
    const dateISO = addDaysISO(todayISO, -i);
    const point = dailyMap.get(dateISO) ?? { received: 0, spent: 0, count: 0 };
    weeklySeries.push({
      date: dateISO,
      label: formatReadableDate(dateISO),
      dayShort: i === 0 ? 'Today' : formatShortWeekday(dateISO),
      received: Math.round(point.received * 100) / 100,
      spent: Math.round(point.spent * 100) / 100,
    });
  }

  // Last 84 days heatmap (12 weeks)
  const calendar84: CalendarDayCell[] = [];
  for (let i = 83; i >= 0; i -= 1) {
    const dateISO = addDaysISO(todayISO, -i);
    const point = dailyMap.get(dateISO) ?? { received: 0, spent: 0, count: 0 };
    let intensity: 0 | 1 | 2 | 3 | 4 = 0;
    if (point.spent > 0) {
      if (point.spent < 80) intensity = 1;
      else if (point.spent < 150) intensity = 2;
      else if (point.spent < 250) intensity = 3;
      else intensity = 4;
    }
    calendar84.push({
      date: dateISO,
      received: Math.round(point.received * 100) / 100,
      spent: Math.round(point.spent * 100) / 100,
      count: point.count,
      intensity,
    });
  }

  const weekdayAvg = weekdayDates.size > 0 ? Math.round(weekdayTotal / weekdayDates.size) : 0;
  const weekendAvg = weekendDates.size > 0 ? Math.round(weekendTotal / weekendDates.size) : 0;
  const weekdayVsWeekend: WeekdaySplitPoint[] = [
    {
      label: 'Weekdays',
      averageSpend: weekdayAvg,
      totalSpend: Math.round(weekdayTotal),
      days: weekdayDates.size,
    },
    {
      label: 'Weekends',
      averageSpend: weekendAvg,
      totalSpend: Math.round(weekendTotal),
      days: weekendDates.size,
    },
  ];

  // Multi-goal progress
  const goalProgressList = goals.map((g) => computeGoalProgress(g, balance, todayISO));
  const primaryGoalProgress =
    goalProgressList.find((gp) => gp.goal.isPrimary) ?? goalProgressList[0] ?? null;

  // Recurring due / upcoming
  const activeRecurring = [...recurring]
    .filter((r) => r.active)
    .sort((a, b) => a.nextDueDate.localeCompare(b.nextDueDate));
  const dueRecurringRules = activeRecurring.filter(
    (r) => diffDaysISO(todayISO, r.nextDueDate) <= 0
  );
  const upcomingRecurringRules = activeRecurring.filter((r) => {
    const d = diffDaysISO(todayISO, r.nextDueDate);
    return d > 0 && d <= 7;
  });

  // IOU summary
  let iouOwedToMe = 0;
  let iouIOwe = 0;
  let openIOUCount = 0;
  for (const iou of ious) {
    if (iou.settled) continue;
    openIOUCount += 1;
    if (iou.direction === 'owed_to_me') iouOwedToMe += iou.amount;
    else iouIOwe += iou.amount;
  }
  const iouNet = iouOwedToMe - iouIOwe;

  const { current: currentNoSpendStreak, best: bestNoSpendStreak } = computeStreaks(
    sortedTransactions,
    todayISO
  );

  const daysSinceLastEntry =
    sortedTransactions.length > 0
      ? Math.max(0, diffDaysISO(sortedTransactions[0].date, todayISO))
      : null;

  // Smart Alerts (F6 + bonus alerts)
  const smartAlerts: SmartAlert[] = [];

  if (primaryGoalProgress) {
    if (primaryGoalProgress.status === 'achieved') {
      smartAlerts.push({
        id: 'goal-achieved',
        kind: 'goal',
        tone: 'teal',
        title: 'Goal reached',
        message: `You saved ${formatCurrency(primaryGoalProgress.savedAmount)} and hit your ${primaryGoalProgress.goal.title} target of ${formatCurrency(primaryGoalProgress.goal.targetAmount)}.`,
      });
    } else if (primaryGoalProgress.status === 'overdue') {
      const daysPast = Math.abs(primaryGoalProgress.daysRemaining);
      smartAlerts.push({
        id: 'goal-overdue',
        kind: 'goal',
        tone: 'rose',
        title: 'Goal date passed',
        message: `Your target date for ${primaryGoalProgress.goal.title} passed ${daysPast} ${daysPast === 1 ? 'day' : 'days'} ago. You still need ${formatCurrency(primaryGoalProgress.remainingAmount)}.`,
      });
    } else if (primaryGoalProgress.status === 'due-today') {
      smartAlerts.push({
        id: 'goal-due-today',
        kind: 'goal',
        tone: 'amber',
        title: 'Target date is today',
        message: `Today is the deadline for ${primaryGoalProgress.goal.title}. You still need ${formatCurrency(primaryGoalProgress.remainingAmount)}.`,
      });
    } else {
      smartAlerts.push({
        id: 'goal-pace',
        kind: 'goal',
        tone: 'teal',
        title: 'Daily savings plan',
        message: `Save ${formatCurrency(primaryGoalProgress.dailyNeeded)} a day to reach ${primaryGoalProgress.goal.title} in ${primaryGoalProgress.daysRemaining} ${primaryGoalProgress.daysRemaining === 1 ? 'day' : 'days'}.`,
      });
    }
  } else {
    smartAlerts.push({
      id: 'goal-missing',
      kind: 'goal',
      tone: 'neutral',
      title: 'Set a savings target',
      message: 'Create a goal with a target date in Goals & Plan to unlock your daily saving plan.',
    });
  }

  if (categoryBreakdown.length > 0 && totalSpent > 0) {
    const top = categoryBreakdown[0];
    smartAlerts.push({
      id: 'top-category',
      kind: 'category',
      tone: top.percentage >= 45 ? 'amber' : 'neutral',
      title: 'Top spending category',
      message: `${top.category} are ${top.percentage}% of your spending (${formatCurrency(top.amount)} of ${formatCurrency(totalSpent)}).`,
    });
  } else {
    smartAlerts.push({
      id: 'no-expenses',
      kind: 'category',
      tone: 'neutral',
      title: 'Spending breakdown',
      message: 'Log an expense to see which category takes the largest share of your pocket money.',
    });
  }

  if (dueRecurringRules.length > 0) {
    const first = dueRecurringRules[0];
    smartAlerts.push({
      id: 'recurring-due',
      kind: 'recurring',
      tone: 'amber',
      title: 'Recurring item due',
      message: `${first.title} (${formatCurrency(first.amount)}) is due${dueRecurringRules.length > 1 ? ` along with ${dueRecurringRules.length - 1} more` : ' today'}. Log it from Goals & Plan.`,
    });
  } else if (daysSinceLastEntry !== null && daysSinceLastEntry >= 3) {
    smartAlerts.push({
      id: 'activity-inactive',
      kind: 'activity',
      tone: 'amber',
      title: 'Time to check in',
      message: `No entries logged in ${daysSinceLastEntry} days. Record recent spending to keep your balance accurate.`,
    });
  } else if (prevWeekSpent > 0 && thisWeekSpent !== prevWeekSpent) {
    const diff = thisWeekSpent - prevWeekSpent;
    const pctChange = Math.round((Math.abs(diff) / prevWeekSpent) * 100);
    smartAlerts.push({
      id: diff < 0 ? 'weekly-down' : 'weekly-up',
      kind: 'activity',
      tone: diff < 0 ? 'teal' : 'amber',
      title: diff < 0 ? 'Lower weekly spend' : 'Higher weekly spend',
      message: `You spent ${formatCurrency(thisWeekSpent)} in the last 7 days — ${pctChange}% ${diff < 0 ? 'less' : 'more'} than the 7 days before.`,
    });
  } else {
    smartAlerts.push({
      id: 'weekly-summary',
      kind: 'activity',
      tone: 'neutral',
      title: 'Last 7 days summary',
      message: `Spent ${formatCurrency(thisWeekSpent)} and received ${formatCurrency(thisWeekReceived)} across the last 7 days.`,
    });
  }

  // Monthly budget & category envelope alerts
  if (budget.monthlyLimit > 0) {
    const usedPct = Math.round((thisMonthSpent / budget.monthlyLimit) * 100);
    if (thisMonthSpent > budget.monthlyLimit) {
      smartAlerts.push({
        id: 'budget-over',
        kind: 'budget',
        tone: 'rose',
        title: 'Monthly budget exceeded',
        message: `You are ${formatCurrency(thisMonthSpent - budget.monthlyLimit)} over your ${formatCurrency(budget.monthlyLimit)} monthly budget (${usedPct}% used).`,
      });
    } else if (usedPct >= 80) {
      smartAlerts.push({
        id: 'budget-warning',
        kind: 'budget',
        tone: 'amber',
        title: 'Approaching monthly limit',
        message: `You used ${usedPct}% of your monthly budget with ${formatCurrency(budget.monthlyLimit - thisMonthSpent)} left.`,
      });
    }
  }

  const overEnvelope = categoryBudgetStatuses.find((cb) => cb.status === 'over');
  if (overEnvelope) {
    smartAlerts.push({
      id: `env-over-${overEnvelope.category}`,
      kind: 'budget',
      tone: 'rose',
      title: `${overEnvelope.category} over limit`,
      message: `Spent ${formatCurrency(overEnvelope.spentThisMonth)} against your ${formatCurrency(overEnvelope.limit)} monthly limit for ${overEnvelope.category}.`,
    });
  }

  if (iouOwedToMe > 0 || iouIOwe > 0) {
    smartAlerts.push({
      id: 'iou-open',
      kind: 'iou',
      tone: iouIOwe > iouOwedToMe ? 'amber' : 'teal',
      title: 'Pending friend splits',
      message: `Friends owe you ${formatCurrency(iouOwedToMe)} and you owe ${formatCurrency(iouIOwe)} across ${openIOUCount} open ${openIOUCount === 1 ? 'IOU' : 'IOUs'}.`,
    });
  }

  // Personalized deterministic coach tips
  const coachTips: CoachTip[] = [];
  if (categoryBreakdown.length > 0 && categoryBreakdown[0].amount > 0) {
    const top = categoryBreakdown[0];
    const monthlyTop = thisMonthByCategory[top.category] ?? top.amount;
    const savedCut = Math.round(monthlyTop * 0.25);
    coachTips.push({
      id: 'tip-top-cut',
      title: `Trim ${top.category} by 25%`,
      detail: `${top.category} accounts for ${top.percentage}% of all spending. Cutting just a quarter this month frees up real cash toward your goal.`,
      impactLabel: `Save ~${formatCurrency(savedCut)}/mo`,
    });
  }
  if (weekendAvg > weekdayAvg && weekendAvg > 0) {
    coachTips.push({
      id: 'tip-weekend',
      title: 'Watch weekend spikes',
      detail: `Your average weekend spending day (${formatCurrency(weekendAvg)}) is higher than weekdays (${formatCurrency(weekdayAvg)}). Setting a weekend cap keeps surprises small.`,
      impactLabel: `${formatCurrency(weekendAvg - weekdayAvg)} higher/day`,
    });
  }
  if (primaryGoalProgress && primaryGoalProgress.status === 'on-track') {
    const extra10Days = Math.ceil(
      primaryGoalProgress.remainingAmount / (primaryGoalProgress.dailyNeeded + 10)
    );
    const daysFaster = Math.max(1, primaryGoalProgress.daysRemaining - extra10Days);
    coachTips.push({
      id: 'tip-extra-ten',
      title: 'Add ₹10 more per day',
      detail: `Saving ${formatCurrency(primaryGoalProgress.dailyNeeded + 10)}/day instead of ${formatCurrency(primaryGoalProgress.dailyNeeded)}/day finishes ${primaryGoalProgress.goal.title} noticeably sooner.`,
      impactLabel: `${daysFaster} ${daysFaster === 1 ? 'day' : 'days'} sooner`,
    });
  }
  if (iouOwedToMe > 0) {
    coachTips.push({
      id: 'tip-iou-collect',
      title: 'Collect pending splits',
      detail: `You have ${formatCurrency(iouOwedToMe)} waiting from friends. Settling open IOUs boosts your savings balance immediately without cutting expenses.`,
      impactLabel: `+${formatCurrency(iouOwedToMe)} boost`,
    });
  }

  // Savings Milestones
  const goalPct = primaryGoalProgress ? primaryGoalProgress.percentage : 0;
  const milestones: Milestone[] = [
    {
      id: 'first-entry',
      title: 'First entry logged',
      description: 'Started tracking pocket money and expenses.',
      achieved: sortedTransactions.length > 0,
      progressLabel: sortedTransactions.length > 0 ? `${sortedTransactions.length} logged` : '0 logged',
    },
    {
      id: 'goal-25',
      title: 'Quarter way there',
      description: 'Saved at least 25% of your primary goal.',
      achieved: goalPct >= 25,
      progressLabel: `${Math.min(100, Math.round(goalPct))}% of 25%`,
    },
    {
      id: 'goal-50',
      title: 'Halfway milestone',
      description: 'Reached 50% of your primary savings goal.',
      achieved: goalPct >= 50,
      progressLabel: `${Math.min(100, Math.round(goalPct))}% of 50%`,
    },
    {
      id: 'streak-3',
      title: '3-day no-spend streak',
      description: 'Went 3 consecutive days without spending.',
      achieved: bestNoSpendStreak >= 3,
      progressLabel: `${bestNoSpendStreak} day best`,
    },
    {
      id: 'multi-goal',
      title: 'Planner mindset',
      description: 'Tracking 2 or more savings goals at once.',
      achieved: goals.length >= 2,
      progressLabel: `${goals.length} ${goals.length === 1 ? 'goal' : 'goals'}`,
    },
    {
      id: 'goal-100',
      title: 'Goal unlocked',
      description: 'Hit 100% of your primary savings target.',
      achieved: goalPct >= 100,
      progressLabel: goalPct >= 100 ? 'Complete' : `${Math.round(goalPct)}% saved`,
    },
  ];

  return {
    totalReceived: Math.round(totalReceived * 100) / 100,
    totalSpent: Math.round(totalSpent * 100) / 100,
    balance: Math.round(balance * 100) / 100,
    savingsRate,
    thisWeekReceived: Math.round(thisWeekReceived * 100) / 100,
    thisWeekSpent: Math.round(thisWeekSpent * 100) / 100,
    prevWeekSpent: Math.round(prevWeekSpent * 100) / 100,
    thisMonthSpent: Math.round(thisMonthSpent * 100) / 100,
    thisMonthByCategory,
    safeToSpendDaily,
    daysLeftInMonth,
    avgDailySpend30d,
    highestSpendDay,
    categoryBreakdown,
    categoryBudgetStatuses,
    walletBreakdown,
    monthlyTrend,
    weeklySeries,
    calendar84,
    weekdayVsWeekend,
    goalProgressList,
    primaryGoalProgress,
    dueRecurringRules,
    upcomingRecurringRules,
    iouOwedToMe: Math.round(iouOwedToMe * 100) / 100,
    iouIOwe: Math.round(iouIOwe * 100) / 100,
    iouNet: Math.round(iouNet * 100) / 100,
    openIOUCount,
    smartAlerts,
    coachTips,
    currentNoSpendStreak,
    bestNoSpendStreak,
    daysSinceLastEntry,
    milestones,
    sortedTransactions,
  };
}
