import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Pause,
  Play,
  Plus,
  Repeat,
  SlidersHorizontal,
  Star,
  Target,
  Trash2,
  Wallet,
} from 'lucide-react';
import {
  BudgetSettings,
  EXPENSE_CATEGORIES,
  getCategoriesForType,
  RecurringFrequency,
  RecurringRule,
  SavingsGoal,
  TransactionType,
} from '../types/finance';
import {
  computeSimulation,
  FinancialSummary,
} from '../utils/analytics';
import {
  addDaysISO,
  diffDaysISO,
  formatCurrency,
  formatReadableDate,
  generateId,
  getTodayISO,
  validateGoalInput,
} from '../utils/dates';
import { SimulatorProjectionChart } from './SpendingCharts';

interface PlanViewProps {
  goals: SavingsGoal[];
  budget: BudgetSettings;
  recurring: RecurringRule[];
  summary: FinancialSummary;
  isDark: boolean;
  onAddGoal: (goal: SavingsGoal) => void;
  onUpdateGoal: (goal: SavingsGoal) => void;
  onDeleteGoal: (id: string) => void;
  onSetPrimaryGoal: (id: string) => void;
  onSaveBudget: (budget: BudgetSettings) => void;
  onAddRecurring: (rule: RecurringRule) => void;
  onToggleRecurring: (id: string) => void;
  onDeleteRecurring: (id: string) => void;
  onLogRecurring: (rule: RecurringRule) => void;
}

const GOAL_PRESETS = [
  { title: 'Studio Headphones', amount: 2000, days: 43 },
  { title: 'Scientific Calculator', amount: 1200, days: 30 },
  { title: 'Weekend College Trip', amount: 4500, days: 75 },
];

type PlanSection = 'goals' | 'simulator' | 'budgets' | 'recurring';

export function PlanView({
  goals,
  budget,
  recurring,
  summary,
  isDark,
  onAddGoal,
  onUpdateGoal,
  onDeleteGoal,
  onSetPrimaryGoal,
  onSaveBudget,
  onAddRecurring,
  onToggleRecurring,
  onDeleteRecurring,
  onLogRecurring,
}: PlanViewProps) {
  const [activeSection, setActiveSection] = useState<PlanSection>('goals');

  // Goal editor state
  const [editingGoalId, setEditingGoalId] = useState<string | null>(null);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalAmount, setGoalAmount] = useState('');
  const [goalDate, setGoalDate] = useState(addDaysISO(getTodayISO(), 45));
  const [goalErrors, setGoalErrors] = useState<{
    title?: string;
    targetAmount?: string;
    targetDate?: string;
  }>({});

  // Simulator sliders state
  const [snackCutPercent, setSnackCutPercent] = useState(30);
  const [extraDailySaving, setExtraDailySaving] = useState(15);
  const [oneTimeBonus, setOneTimeBonus] = useState(200);

  // Budget state
  const [monthlyInput, setMonthlyInput] = useState(
    budget.monthlyLimit > 0 ? String(budget.monthlyLimit) : ''
  );
  const [categoryDrafts, setCategoryDrafts] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const cat of EXPENSE_CATEGORIES) {
      const val = budget.categoryLimits[cat.name];
      initial[cat.name] = val && val > 0 ? String(val) : '';
    }
    return initial;
  });
  const [budgetError, setBudgetError] = useState<string | null>(null);

  // Recurring form state
  const [recTitle, setRecTitle] = useState('');
  const [recType, setRecType] = useState<TransactionType>('out');
  const [recCategory, setRecCategory] = useState(EXPENSE_CATEGORIES[0].name);
  const [recAmount, setRecAmount] = useState('');
  const [recFrequency, setRecFrequency] = useState<RecurringFrequency>('monthly');
  const [recDueDate, setRecDueDate] = useState(getTodayISO());
  const [recError, setRecError] = useState<string | null>(null);

  const simResult = useMemo(
    () =>
      computeSimulation(summary.primaryGoalProgress, summary, {
        snackCutPercent,
        extraDailySaving,
        oneTimeBonus,
      }),
    [summary, snackCutPercent, extraDailySaving, oneTimeBonus]
  );

  const handleStartEditGoal = (g: SavingsGoal) => {
    setEditingGoalId(g.id);
    setGoalTitle(g.title);
    setGoalAmount(String(g.targetAmount));
    setGoalDate(g.targetDate);
    setGoalErrors({});
  };

  const resetGoalForm = () => {
    setEditingGoalId(null);
    setGoalTitle('');
    setGoalAmount('');
    setGoalDate(addDaysISO(getTodayISO(), 45));
    setGoalErrors({});
  };

  const handleGoalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateGoalInput({
      title: goalTitle,
      targetAmount: goalAmount,
      targetDate: goalDate,
    });
    if (!validation.valid) {
      setGoalErrors(validation.errors);
      return;
    }
    const numeric = Math.round(Number(goalAmount) * 100) / 100;
    if (editingGoalId) {
      const existing = goals.find((g) => g.id === editingGoalId);
      if (existing) {
        onUpdateGoal({
          ...existing,
          title: goalTitle.trim(),
          targetAmount: numeric,
          targetDate: goalDate,
        });
      }
    } else {
      onAddGoal({
        id: generateId('goal'),
        title: goalTitle.trim(),
        targetAmount: numeric,
        targetDate: goalDate,
        isPrimary: goals.length === 0,
      });
    }
    resetGoalForm();
  };

  const handleSaveBudgets = (e: React.FormEvent) => {
    e.preventDefault();
    const monthlyTrim = monthlyInput.trim();
    const monthlyLimit = monthlyTrim ? Number(monthlyTrim) : 0;
    if (!Number.isFinite(monthlyLimit) || monthlyLimit < 0 || monthlyLimit > 10_00_000) {
      setBudgetError('Monthly cap must be between ₹0 and ₹10,00,000.');
      return;
    }
    const nextCategoryLimits: Record<string, number> = {};
    for (const cat of EXPENSE_CATEGORIES) {
      const raw = (categoryDrafts[cat.name] ?? '').trim();
      if (!raw) continue;
      const num = Number(raw);
      if (!Number.isFinite(num) || num < 0 || num > 10_00_000) {
        setBudgetError(`Enter a valid limit for ${cat.name}.`);
        return;
      }
      if (num > 0) nextCategoryLimits[cat.name] = Math.round(num * 100) / 100;
    }
    setBudgetError(null);
    onSaveBudget({
      monthlyLimit: Math.round(monthlyLimit * 100) / 100,
      categoryLimits: nextCategoryLimits,
    });
  };

  const handleRecurringSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(recAmount);
    if (!recTitle.trim()) {
      setRecError('Give this recurring item a short name.');
      return;
    }
    if (!Number.isFinite(amt) || amt <= 0 || amt > 10_00_000) {
      setRecError('Enter a positive amount in rupees.');
      return;
    }
    if (!recDueDate) {
      setRecError('Choose the next due date.');
      return;
    }
    setRecError(null);
    onAddRecurring({
      id: generateId('rec'),
      title: recTitle.trim(),
      type: recType,
      category: recCategory,
      amount: Math.round(amt * 100) / 100,
      frequency: recFrequency,
      nextDueDate: recDueDate,
      active: true,
    });
    setRecTitle('');
    setRecAmount('');
  };

  const todayISO = getTodayISO();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A] dark:text-slate-100 tracking-tight">
          Goals and planning
        </h1>
        <p className="text-sm text-[#475569] dark:text-slate-400 mt-1">
          Manage multiple savings goals, run what-if scenarios, set category budgets, and schedule recurring entries.
        </p>
      </div>

      {/* Section segmented control */}
      <div
        data-tour="plan-tabs"
        className="flex flex-wrap gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl w-fit max-w-full"
        role="tablist"
        aria-label="Planning sections"
      >
        {(
          [
            { id: 'goals', label: 'Savings goals', icon: Target },
            { id: 'simulator', label: 'Simulator', icon: SlidersHorizontal },
            { id: 'budgets', label: 'Budgets', icon: Wallet },
            { id: 'recurring', label: 'Recurring', icon: Repeat },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeSection === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveSection(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100 shadow-xs'
                  : 'text-[#475569] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              {tab.label}
              {tab.id === 'recurring' && summary.dueRecurringRules.length > 0 && (
                <span className="ml-0.5 text-[11px] font-mono text-[#B45309] dark:text-amber-300">
                  ({summary.dueRecurringRules.length})
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* 1. Multi-Goal Savings Vaults */}
      {activeSection === 'goals' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Active Goals List */}
          <section className="lg:col-span-7 space-y-4">
            {summary.goalProgressList.length === 0 ? (
              <div className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-slate-800 rounded-xl p-8 text-center">
                <p className="text-sm font-medium text-[#0F172A] dark:text-slate-100">
                  No savings goals yet
                </p>
                <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1">
                  Use the form on the right to add your first goal.
                </p>
              </div>
            ) : (
              summary.goalProgressList.map((gp) => {
                const isPrimary = gp.goal.id === summary.primaryGoalProgress?.goal.id;
                return (
                  <article
                    key={gp.goal.id}
                    className={`bg-white dark:bg-[#111827] border rounded-xl p-5 space-y-3 ${
                      isPrimary
                        ? 'border-[#0F766E] dark:border-teal-500'
                        : 'border-[#E4E7EC] dark:border-slate-800'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h2 className="text-base font-semibold text-[#0F172A] dark:text-slate-100 truncate">
                            {gp.goal.title}
                          </h2>
                          {isPrimary && (
                            <span className="text-xs font-medium text-[#0F766E] dark:text-teal-400 whitespace-nowrap">
                              · Primary
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                          Target {formatReadableDate(gp.goal.targetDate, true)}
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {!isPrimary && (
                          <button
                            type="button"
                            onClick={() => onSetPrimaryGoal(gp.goal.id)}
                            title="Set as primary dashboard goal"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#475569] dark:text-slate-300 border border-[#E4E7EC] dark:border-slate-700 rounded-md hover:border-[#0F766E] hover:text-[#0F766E] dark:hover:text-teal-300 transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <Star className="w-3.5 h-3.5" aria-hidden="true" />
                            Focus
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleStartEditGoal(gp.goal)}
                          className="px-2.5 py-1.5 text-xs font-medium text-[#475569] dark:text-slate-300 border border-[#E4E7EC] dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteGoal(gp.goal.id)}
                          aria-label={`Delete goal ${gp.goal.title}`}
                          className="h-8 w-8 inline-flex items-center justify-center rounded-md text-[#64748B] hover:text-[#BE123C] dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-baseline justify-between text-sm font-mono tabular-nums">
                      <span className="text-[#0F172A] dark:text-slate-100">
                        <strong>{formatCurrency(gp.savedAmount)}</strong>{' '}
                        <span className="text-[#64748B] dark:text-slate-400">
                          of {formatCurrency(gp.goal.targetAmount)}
                        </span>
                      </span>
                      <span className="font-semibold text-[#0F766E] dark:text-teal-400">
                        {gp.percentage}%
                      </span>
                    </div>

                    <div className="h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${gp.percentage}%`,
                          backgroundColor:
                            gp.status === 'achieved'
                              ? '#15803D'
                              : gp.status === 'overdue'
                                ? '#BE123C'
                                : isDark
                                  ? '#2DD4BF'
                                  : '#0F766E',
                        }}
                      />
                    </div>

                    <div className="text-xs text-[#475569] dark:text-slate-400 tabular-nums">
                      {gp.status === 'achieved'
                        ? 'Reached! Ready to buy.'
                        : gp.status === 'overdue'
                          ? `${formatCurrency(gp.remainingAmount)} left · target date passed ${Math.abs(gp.daysRemaining)} days ago`
                          : gp.status === 'due-today'
                            ? `${formatCurrency(gp.remainingAmount)} left · due today`
                            : `${formatCurrency(gp.remainingAmount)} left · ${gp.daysRemaining} days · Save ${formatCurrency(gp.dailyNeeded)}/day`}
                    </div>
                  </article>
                );
              })
            )}
          </section>

          {/* Add / Edit Goal Form */}
          <section className="lg:col-span-5 bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#0F172A] dark:text-slate-100">
                {editingGoalId ? 'Edit savings goal' : 'Add a savings goal'}
              </h2>
              {editingGoalId && (
                <button
                  type="button"
                  onClick={resetGoalForm}
                  className="text-xs text-[#64748B] hover:text-[#0F172A] dark:hover:text-slate-100 cursor-pointer"
                >
                  Cancel edit
                </button>
              )}
            </div>

            <form onSubmit={handleGoalSubmit} noValidate className="space-y-4">
              <div>
                <label
                  htmlFor="goal-title"
                  className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1.5"
                >
                  Goal name <span className="text-[#BE123C]">*</span>
                </label>
                <input
                  id="goal-title"
                  type="text"
                  maxLength={60}
                  placeholder="e.g. Studio Headphones"
                  value={goalTitle}
                  onChange={(e) => setGoalTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100"
                />
                {goalErrors.title && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-[#BE123C] dark:text-rose-400">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    {goalErrors.title}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="goal-amount"
                  className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1.5"
                >
                  Target amount (₹) <span className="text-[#BE123C]">*</span>
                </label>
                <input
                  id="goal-amount"
                  type="number"
                  min="1"
                  placeholder="2000"
                  value={goalAmount}
                  onChange={(e) => setGoalAmount(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100"
                />
                {goalErrors.targetAmount && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-[#BE123C] dark:text-rose-400">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    {goalErrors.targetAmount}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="goal-date"
                  className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1.5"
                >
                  Target date <span className="text-[#BE123C]">*</span>
                </label>
                <input
                  id="goal-date"
                  type="date"
                  value={goalDate}
                  onChange={(e) => setGoalDate(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100"
                />
                {goalErrors.targetDate && (
                  <p className="mt-1 flex items-center gap-1 text-xs text-[#BE123C] dark:text-rose-400">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    {goalErrors.targetDate}
                  </p>
                )}
              </div>

              {!editingGoalId && (
                <div>
                  <div className="text-xs text-[#64748B] dark:text-slate-400 mb-2">
                    Quick examples:
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {GOAL_PRESETS.map((p) => (
                      <button
                        key={p.title}
                        type="button"
                        onClick={() => {
                          setGoalTitle(p.title);
                          setGoalAmount(String(p.amount));
                          setGoalDate(addDaysISO(todayISO, p.days));
                          setGoalErrors({});
                        }}
                        className="px-2.5 py-1.5 text-xs rounded-md bg-slate-100 dark:bg-slate-800 text-[#475569] dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                      >
                        {p.title}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-medium text-white bg-[#0F766E] rounded-lg hover:bg-[#0D6B5F] transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                {editingGoalId ? 'Update goal' : 'Add goal'}
              </button>
            </form>
          </section>
        </div>
      )}

      {/* 2. Interactive What-If Savings Simulator */}
      {activeSection === 'simulator' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-5 bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-6">
            <div>
              <h2 className="text-base font-semibold text-[#0F172A] dark:text-slate-100">
                What-if savings simulator
              </h2>
              <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                Adjust daily habits to see how much sooner you reach{' '}
                <strong className="text-[#0F172A] dark:text-slate-100">
                  {summary.primaryGoalProgress?.goal.title ?? 'your goal'}
                </strong>
                .
              </p>
            </div>

            <div className="space-y-5">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="sim-snacks" className="font-medium text-[#334155] dark:text-slate-200">
                    Cut food & snacks spending
                  </label>
                  <span className="font-mono tabular-nums font-semibold text-[#0F766E] dark:text-teal-400">
                    {snackCutPercent}% (−{formatCurrency(simResult.dailySavedFromCut)}/day)
                  </span>
                </div>
                <input
                  id="sim-snacks"
                  type="range"
                  min={0}
                  max={80}
                  step={5}
                  value={snackCutPercent}
                  onChange={(e) => setSnackCutPercent(Number(e.target.value))}
                  className="mw-slider"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="sim-daily" className="font-medium text-[#334155] dark:text-slate-200">
                    Save extra each day
                  </label>
                  <span className="font-mono tabular-nums font-semibold text-[#0F766E] dark:text-teal-400">
                    +{formatCurrency(extraDailySaving)}/day
                  </span>
                </div>
                <input
                  id="sim-daily"
                  type="range"
                  min={0}
                  max={200}
                  step={5}
                  value={extraDailySaving}
                  onChange={(e) => setExtraDailySaving(Number(e.target.value))}
                  className="mw-slider"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="sim-bonus" className="font-medium text-[#334155] dark:text-slate-200">
                    One-time extra income / gift
                  </label>
                  <span className="font-mono tabular-nums font-semibold text-[#0F766E] dark:text-teal-400">
                    +{formatCurrency(oneTimeBonus)}
                  </span>
                </div>
                <input
                  id="sim-bonus"
                  type="range"
                  min={0}
                  max={2000}
                  step={50}
                  value={oneTimeBonus}
                  onChange={(e) => setOneTimeBonus(Number(e.target.value))}
                  className="mw-slider"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setSnackCutPercent(0);
                setExtraDailySaving(0);
                setOneTimeBonus(0);
              }}
              className="text-xs font-medium text-[#64748B] hover:text-[#0F172A] dark:hover:text-slate-100 cursor-pointer"
            >
              Reset sliders
            </button>
          </section>

          <section className="lg:col-span-7 bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-5">
            <div className="grid grid-cols-3 gap-4 border-b border-[#E4E7EC] dark:border-slate-800 pb-4">
              <div>
                <div className="text-xs text-[#64748B] dark:text-slate-400">Current ETA</div>
                <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-[#0F172A] dark:text-slate-100">
                  {simResult.baselineDaysToGoal !== null
                    ? `${simResult.baselineDaysToGoal}d`
                    : '—'}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#64748B] dark:text-slate-400">Simulated ETA</div>
                <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-[#0F766E] dark:text-teal-400">
                  {simResult.simulatedDaysToGoal !== null
                    ? `${simResult.simulatedDaysToGoal}d`
                    : '—'}
                </div>
              </div>
              <div>
                <div className="text-xs text-[#64748B] dark:text-slate-400">Time saved</div>
                <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-[#15803D] dark:text-emerald-400">
                  {simResult.daysSaved} {simResult.daysSaved === 1 ? 'day' : 'days'}
                </div>
              </div>
            </div>

            <SimulatorProjectionChart
              series={simResult.series}
              targetAmount={summary.primaryGoalProgress?.goal.targetAmount ?? 2000}
              isDark={isDark}
            />

            <div className="flex items-center gap-5 text-xs text-[#64748B] dark:text-slate-400">
              <span className="inline-flex items-center gap-2">
                <span className="w-4 border-t-2 border-dashed border-[#94A3B8]" />
                Current pace
              </span>
              <span className="inline-flex items-center gap-2">
                <span className="w-4 border-t-2 border-[#0F766E] dark:border-teal-400" />
                Simulated pace (+{formatCurrency(simResult.totalExtraDaily)}/day)
              </span>
            </div>
          </section>
        </div>
      )}

      {/* 3. Monthly Cap & Category Envelope Budgets */}
      {activeSection === 'budgets' && (
        <form onSubmit={handleSaveBudgets} className="space-y-6">
          <section className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-[#0F172A] dark:text-slate-100">
                  Monthly overall spending cap
                </h2>
                <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5 tabular-nums">
                  Spent this month: {formatCurrency(summary.thisMonthSpent)}
                </p>
              </div>
              <div className="w-48">
                <input
                  type="number"
                  min="0"
                  step="50"
                  placeholder="1800"
                  aria-label="Monthly spending limit in rupees"
                  value={monthlyInput}
                  onChange={(e) => setMonthlyInput(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm font-mono tabular-nums rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100"
                />
              </div>
            </div>

            {budget.monthlyLimit > 0 && (
              <div className="space-y-1.5">
                <div className="h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.min(100, Math.round((summary.thisMonthSpent / budget.monthlyLimit) * 100))}%`,
                      backgroundColor:
                        summary.thisMonthSpent > budget.monthlyLimit
                          ? '#BE123C'
                          : summary.thisMonthSpent / budget.monthlyLimit >= 0.8
                            ? '#D97706'
                            : '#0F766E',
                    }}
                  />
                </div>
                <div className="text-xs text-[#64748B] dark:text-slate-400 tabular-nums">
                  {Math.round((summary.thisMonthSpent / budget.monthlyLimit) * 100)}% of{' '}
                  {formatCurrency(budget.monthlyLimit)} used
                </div>
              </div>
            )}
          </section>

          <section className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-5">
            <div>
              <h2 className="text-base font-semibold text-[#0F172A] dark:text-slate-100">
                Category envelope limits
              </h2>
              <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                Set optional monthly caps per spending category. Leave blank for no limit.
              </p>
            </div>

            <div className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
              {EXPENSE_CATEGORIES.map((cat) => {
                const spent = summary.thisMonthByCategory[cat.name] ?? 0;
                const draftLimit = Number(categoryDrafts[cat.name] || 0);
                const pct = draftLimit > 0 ? Math.round((spent / draftLimit) * 100) : 0;
                const over = draftLimit > 0 && spent > draftLimit;
                return (
                  <div
                    key={cat.name}
                    className="py-3.5 grid grid-cols-1 sm:grid-cols-12 gap-3 items-center"
                  >
                    <div className="sm:col-span-4 flex items-center gap-2.5">
                      <span
                        className="w-2.5 h-2.5 rounded-sm shrink-0"
                        style={{ backgroundColor: cat.color }}
                        aria-hidden="true"
                      />
                      <span className="text-sm font-medium text-[#0F172A] dark:text-slate-100">
                        {cat.name}
                      </span>
                    </div>

                    <div className="sm:col-span-5 space-y-1">
                      <div className="flex items-center justify-between text-xs font-mono tabular-nums text-[#64748B] dark:text-slate-400">
                        <span>Spent {formatCurrency(spent)}</span>
                        {draftLimit > 0 && (
                          <span
                            className={
                              over
                                ? 'text-[#BE123C] dark:text-rose-400 font-semibold'
                                : pct >= 80
                                  ? 'text-[#B45309] dark:text-amber-400 font-semibold'
                                  : ''
                            }
                          >
                            {pct}%
                          </span>
                        )}
                      </div>
                      {draftLimit > 0 && (
                        <div className="h-1.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{
                              width: `${Math.min(100, pct)}%`,
                              backgroundColor: over
                                ? '#BE123C'
                                : pct >= 80
                                  ? '#D97706'
                                  : cat.color,
                            }}
                          />
                        </div>
                      )}
                    </div>

                    <div className="sm:col-span-3">
                      <input
                        type="number"
                        min="0"
                        step="50"
                        placeholder="No limit"
                        aria-label={`${cat.name} monthly limit`}
                        value={categoryDrafts[cat.name] ?? ''}
                        onChange={(e) =>
                          setCategoryDrafts((prev) => ({
                            ...prev,
                            [cat.name]: e.target.value,
                          }))
                        }
                        className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100"
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {budgetError && (
              <p className="text-xs text-[#BE123C] dark:text-rose-400">{budgetError}</p>
            )}

            <div className="flex justify-end pt-2 border-t border-[#E4E7EC] dark:border-slate-800">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-medium text-white bg-[#0F766E] rounded-lg hover:bg-[#0D6B5F] transition-colors cursor-pointer"
              >
                <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                Save all budgets
              </button>
            </div>
          </section>
        </form>
      )}

      {/* 4. Recurring Pocket Money & Subscriptions */}
      {activeSection === 'recurring' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <section className="lg:col-span-7 bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-5 sm:px-6 py-4 border-b border-[#E4E7EC] dark:border-slate-800">
              <h2 className="text-base font-semibold text-[#0F172A] dark:text-slate-100">
                Scheduled rules
              </h2>
              <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                Log repeating pocket money or subscriptions in one tap.
              </p>
            </div>

            {recurring.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#64748B] dark:text-slate-400">
                No recurring rules yet. Add one using the form.
              </div>
            ) : (
              <div className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
                {recurring.map((rule) => {
                  const daysUntil = diffDaysISO(todayISO, rule.nextDueDate);
                  const isDue = rule.active && daysUntil <= 0;
                  return (
                    <div
                      key={rule.id}
                      className="px-5 sm:px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-[#0F172A] dark:text-slate-100 truncate">
                            {rule.title}
                          </span>
                          {!rule.active && (
                            <span className="text-xs text-[#64748B] dark:text-slate-400">
                              · Paused
                            </span>
                          )}
                          {isDue && (
                            <span className="text-xs font-medium text-[#B45309] dark:text-amber-300">
                              · Due now
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5 font-mono tabular-nums">
                          {rule.category} · {rule.frequency} · Next{' '}
                          {formatReadableDate(rule.nextDueDate, true)}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span
                          className={`text-sm font-semibold font-mono tabular-nums mr-1 ${
                            rule.type === 'in'
                              ? 'text-[#15803D] dark:text-emerald-400'
                              : 'text-[#0F172A] dark:text-slate-100'
                          }`}
                        >
                          {rule.type === 'in' ? '+' : '−'}
                          {formatCurrency(rule.amount)}
                        </span>
                        {rule.active && (
                          <button
                            type="button"
                            onClick={() => onLogRecurring(rule)}
                            className="px-2.5 py-1.5 text-xs font-medium text-white bg-[#0F766E] rounded-md hover:bg-[#0D6B5F] whitespace-nowrap cursor-pointer"
                          >
                            Log now
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onToggleRecurring(rule.id)}
                          aria-label={rule.active ? `Pause ${rule.title}` : `Resume ${rule.title}`}
                          className="h-8 w-8 inline-flex items-center justify-center rounded-md text-[#64748B] hover:text-[#0F172A] dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          {rule.active ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteRecurring(rule.id)}
                          aria-label={`Delete ${rule.title}`}
                          className="h-8 w-8 inline-flex items-center justify-center rounded-md text-[#64748B] hover:text-[#BE123C] dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="lg:col-span-5 bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#0F172A] dark:text-slate-100">
              Add recurring item
            </h2>
            <form onSubmit={handleRecurringSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1.5">
                  Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Monthly pocket money or Bus pass"
                  value={recTitle}
                  onChange={(e) => setRecTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                {(['in', 'out'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setRecType(t);
                      setRecCategory(getCategoriesForType(t)[0].name);
                    }}
                    className={`py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      recType === t
                        ? 'bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100 shadow-xs'
                        : 'text-[#64748B] dark:text-slate-400'
                    }`}
                  >
                    {t === 'in' ? 'Income' : 'Expense'}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1.5">
                    Amount (₹)
                  </label>
                  <input
                    type="number"
                    min="1"
                    placeholder="300"
                    value={recAmount}
                    onChange={(e) => setRecAmount(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1.5">
                    Frequency
                  </label>
                  <select
                    value={recFrequency}
                    onChange={(e) => setRecFrequency(e.target.value as RecurringFrequency)}
                    className="w-full px-3 py-2.5 text-sm rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100"
                  >
                    <option value="monthly">Monthly</option>
                    <option value="weekly">Weekly</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1.5">
                    Category
                  </label>
                  <select
                    value={recCategory}
                    onChange={(e) => setRecCategory(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100"
                  >
                    {getCategoriesForType(recType).map((c) => (
                      <option key={c.name} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1.5">
                    Next due date
                  </label>
                  <input
                    type="date"
                    value={recDueDate}
                    onChange={(e) => setRecDueDate(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm font-mono tabular-nums rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100"
                  />
                </div>
              </div>

              {recError && (
                <p className="text-xs text-[#BE123C] dark:text-rose-400">{recError}</p>
              )}

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm font-medium text-white bg-[#0F766E] rounded-lg hover:bg-[#0D6B5F] transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                Save schedule
              </button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
