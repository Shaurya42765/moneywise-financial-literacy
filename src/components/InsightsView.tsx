import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CalendarClock,
  CheckCircle2,
  Circle,
  Compass,
  Database,
  Download,
  FileText,
  Flame,
  FolderArchive,
  Moon,
  PieChart,
  PlayCircle,
  Printer,
  Repeat,
  RotateCcw,
  Sun,
  Trash2,
  TrendingUp,
  Upload,
  Users,
} from 'lucide-react';
import {
  BackupPayload,
  BudgetSettings,
  IOURecord,
  RecurringRule,
  SavingsGoal,
  ThemeMode,
  Transaction,
} from '../types/finance';
import { FinancialSummary, SmartAlert } from '../utils/analytics';
import { formatCurrency } from '../utils/dates';
import { exportFullBackupJSON, parseBackupJSON } from '../utils/storage';
import { MonthlyTrendChart, WeekdayComparisonChart } from './SpendingCharts';

interface InsightsViewProps {
  summary: FinancialSummary;
  transactions: Transaction[];
  goals: SavingsGoal[];
  budget: BudgetSettings;
  recurring: RecurringRule[];
  ious: IOURecord[];
  theme: ThemeMode;
  onChangeTheme: (theme: ThemeMode) => void;
  onImportBackup: (data: Omit<BackupPayload, 'version' | 'exportedAt'>) => void;
  onRestoreSampleData: () => void;
  onClearAllData: () => void;
  onOpenWalkthrough: () => void;
  onStartLiveTour: () => void;
}

function alertStyle(alert: SmartAlert) {
  switch (alert.tone) {
    case 'teal':
      return {
        box: 'bg-[#F0FDFA] dark:bg-teal-950/35 border-[#CCFBF1] dark:border-teal-900/70',
        title: 'text-[#0F766E] dark:text-teal-300',
        icon: alert.kind === 'goal' ? CalendarClock : CheckCircle2,
      };
    case 'amber':
      return {
        box: 'bg-[#FFFBEB] dark:bg-amber-950/30 border-[#FDE68A] dark:border-amber-900/70',
        title: 'text-[#B45309] dark:text-amber-300',
        icon:
          alert.kind === 'category'
            ? PieChart
            : alert.kind === 'recurring'
              ? Repeat
              : AlertTriangle,
      };
    case 'rose':
      return {
        box: 'bg-[#FFF1F2] dark:bg-rose-950/35 border-[#FECDD3] dark:border-rose-900/70',
        title: 'text-[#BE123C] dark:text-rose-300',
        icon: AlertTriangle,
      };
    default:
      return {
        box: 'bg-slate-50 dark:bg-slate-800/50 border-[#E4E7EC] dark:border-slate-700',
        title: 'text-[#0F172A] dark:text-slate-200',
        icon: alert.kind === 'iou' ? Users : TrendingUp,
      };
  }
}

export function InsightsView({
  summary,
  transactions,
  goals,
  budget,
  recurring,
  ious,
  theme,
  onChangeTheme,
  onImportBackup,
  onRestoreSampleData,
  onClearAllData,
  onOpenWalkthrough,
  onStartLiveTour,
}: InsightsViewProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<Omit<
    BackupPayload,
    'version' | 'exportedAt'
  > | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const unlockedCount = summary.milestones.filter((m) => m.achieved).length;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = parseBackupJSON(String(reader.result ?? ''));
      if (!result.ok || !result.data) {
        setImportError(result.error ?? 'Could not parse backup file.');
        setPendingImport(null);
      } else {
        setImportError(null);
        setPendingImport(result.data);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A] dark:text-slate-100 tracking-tight">
            Insights and tools
          </h1>
          <p className="text-sm text-[#475569] dark:text-slate-400 mt-1">
            Smart alerts, spending patterns, personalized saving tips, appearance, and full backups.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
          <button
            type="button"
            onClick={onStartLiveTour}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-sm font-medium text-white bg-[#0F766E] rounded-lg hover:bg-[#0D6B5F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <PlayCircle className="w-4 h-4" aria-hidden="true" />
            3-min live AI tour
          </button>
          <button
            type="button"
            onClick={onOpenWalkthrough}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-sm font-medium text-[#0F172A] dark:text-slate-100 bg-white dark:bg-[#111827] border border-[#CBD5E1] dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Export video
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-sm font-medium text-[#0F172A] dark:text-slate-100 bg-white dark:bg-[#111827] border border-[#CBD5E1] dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="w-4 h-4" aria-hidden="true" />
            Print
          </button>
        </div>
      </div>

      {/* All Smart Alerts */}
      <section data-tour="insights-alerts" className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-[#0F172A] dark:text-slate-100 tracking-tight">
            Smart alerts
          </h2>
          <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
            Automatically recalculated whenever your transactions, goals, budgets, recurring rules, or IOUs change.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {summary.smartAlerts.map((alert) => {
            const st = alertStyle(alert);
            const Icon = st.icon;
            return (
              <div
                key={alert.id}
                className={`border rounded-xl p-4 flex items-start gap-3 ${st.box}`}
              >
                <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${st.title}`} aria-hidden="true" />
                <div>
                  <div className={`text-xs font-semibold ${st.title}`}>{alert.title}</div>
                  <p className="text-sm text-[#0F172A] dark:text-slate-100 mt-1 leading-snug">
                    {alert.message}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Personalized Action Plan (Coach Insights) */}
      {summary.coachTips.length > 0 && (
        <section className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-[#0F766E] dark:text-teal-400" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[#0F172A] dark:text-slate-100 tracking-tight">
              Practical next steps
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {summary.coachTips.map((tip) => (
              <div
                key={tip.id}
                className="border border-[#E4E7EC] dark:border-slate-800 rounded-lg p-4 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                    {tip.title}
                  </h3>
                  <span className="text-xs font-mono tabular-nums font-medium text-[#0F766E] dark:text-teal-400 whitespace-nowrap">
                    {tip.impactLabel}
                  </span>
                </div>
                <p className="text-xs text-[#475569] dark:text-slate-400 leading-relaxed">
                  {tip.detail}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Monthly Trend Chart */}
      <section className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A] dark:text-slate-100">
              Monthly income vs spending
            </h2>
            <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
              Compare how much you received, spent, and kept across months
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-[#475569] dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#0F766E] dark:bg-teal-500" />
              Received
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#E11D48]" />
              Spent
            </span>
          </div>
        </div>
        <MonthlyTrendChart data={summary.monthlyTrend} isDark={theme === 'dark'} />
      </section>

      {/* Weekday vs Weekend + No-Spend Streak */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A] dark:text-slate-100">
              Weekday vs weekend spending
            </h2>
            <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
              Average spending on active days
            </p>
          </div>
          <WeekdayComparisonChart
            data={summary.weekdayVsWeekend}
            isDark={theme === 'dark'}
          />
        </section>

        <section className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-slate-800 rounded-xl p-5 sm:p-6 flex flex-col justify-between gap-5">
          <div className="space-y-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A] dark:text-slate-100">
              <Flame className="w-4 h-4 text-[#D97706]" aria-hidden="true" />
              <h2>No-spend streak & pace</h2>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <div className="text-xs text-[#64748B] dark:text-slate-400">Current streak</div>
                <div className="mt-1 text-3xl font-semibold font-mono tabular-nums text-[#0F172A] dark:text-slate-100">
                  {summary.currentNoSpendStreak}{' '}
                  <span className="text-sm font-sans font-normal text-[#64748B] dark:text-slate-400">
                    {summary.currentNoSpendStreak === 1 ? 'day' : 'days'}
                  </span>
                </div>
              </div>
              <div>
                <div className="text-xs text-[#64748B] dark:text-slate-400">Best streak</div>
                <div className="mt-1 text-3xl font-semibold font-mono tabular-nums text-[#0F766E] dark:text-teal-400">
                  {summary.bestNoSpendStreak}{' '}
                  <span className="text-sm font-sans font-normal text-[#64748B] dark:text-slate-400">
                    {summary.bestNoSpendStreak === 1 ? 'day' : 'days'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-[#F1F5F9] dark:border-slate-800 grid grid-cols-2 gap-4 text-xs tabular-nums">
            <div>
              <div className="text-[#64748B] dark:text-slate-400">Last 7 days</div>
              <div className="mt-1 font-mono text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                {formatCurrency(summary.thisWeekSpent)}
              </div>
            </div>
            <div>
              <div className="text-[#64748B] dark:text-slate-400">Previous 7 days</div>
              <div className="mt-1 font-mono text-sm font-semibold text-[#475569] dark:text-slate-300">
                {formatCurrency(summary.prevWeekSpent)}
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Savings Milestones */}
      <section className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-slate-800 rounded-xl overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-[#E4E7EC] dark:border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Award className="w-4 h-4 text-[#0F766E] dark:text-teal-400" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[#0F172A] dark:text-slate-100 tracking-tight">
              Savings milestones
            </h2>
          </div>
          <span className="text-xs font-mono tabular-nums text-[#475569] dark:text-slate-400">
            {unlockedCount} of {summary.milestones.length} unlocked
          </span>
        </div>

        <div className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
          {summary.milestones.map((m) => (
            <div
              key={m.id}
              className="px-5 sm:px-6 py-4 flex items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3 min-w-0">
                {m.achieved ? (
                  <CheckCircle2
                    className="w-5 h-5 text-[#15803D] dark:text-emerald-400 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                ) : (
                  <Circle
                    className="w-5 h-5 text-[#CBD5E1] dark:text-slate-600 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                )}
                <div className="min-w-0">
                  <div
                    className={`text-sm font-medium ${
                      m.achieved
                        ? 'text-[#0F172A] dark:text-slate-100'
                        : 'text-[#475569] dark:text-slate-400'
                    }`}
                  >
                    {m.title}
                  </div>
                  <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
                    {m.description}
                  </p>
                </div>
              </div>
              <div
                className={`text-xs font-mono tabular-nums shrink-0 ${
                  m.achieved
                    ? 'text-[#15803D] dark:text-emerald-400 font-medium'
                    : 'text-[#64748B] dark:text-slate-400'
                }`}
              >
                {m.achieved ? 'Unlocked' : m.progressLabel}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Appearance & Full JSON Backup / Restore */}
      <section className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-6 no-print">
        {/* Theme toggle */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#F1F5F9] dark:border-slate-800">
          <div>
            <h2 className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
              Appearance
            </h2>
            <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
              Choose light or dark mode. Saved automatically in your browser.
            </p>
          </div>
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg w-fit">
            <button
              type="button"
              onClick={() => onChangeTheme('light')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                theme === 'light'
                  ? 'bg-white text-[#0F172A] shadow-xs'
                  : 'text-[#475569] dark:text-slate-400'
              }`}
            >
              <Sun className="w-3.5 h-3.5" aria-hidden="true" />
              Light
            </button>
            <button
              type="button"
              onClick={() => onChangeTheme('dark')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                theme === 'dark'
                  ? 'bg-slate-900 text-slate-100 shadow-xs'
                  : 'text-[#475569] dark:text-slate-400'
              }`}
            >
              <Moon className="w-3.5 h-3.5" aria-hidden="true" />
              Dark
            </button>
          </div>
        </div>

        {/* Backup / Restore / Reset */}
        <div className="flex flex-col gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#0F172A] dark:text-slate-100">
                <Database className="w-4 h-4 text-[#475569] dark:text-slate-400" aria-hidden="true" />
                <h2>Browser backup & data controls</h2>
              </div>
              <p className="text-xs text-[#64748B] dark:text-slate-400 max-w-xl">
                Export your entire MoneyWise workspace (entries, goals, budgets, recurring rules, and IOUs) as JSON, restore it on another device, or reset to sample data.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  exportFullBackupJSON({ transactions, goals, budget, recurring, ious })
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0F172A] dark:text-slate-100 border border-[#CBD5E1] dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                Backup JSON
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0F172A] dark:text-slate-100 border border-[#CBD5E1] dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                Restore JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json,.json"
                onChange={handleFileChange}
                className="hidden"
              />

              <button
                type="button"
                onClick={() => {
                  onRestoreSampleData();
                  setConfirmClear(false);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0F172A] dark:text-slate-100 border border-[#CBD5E1] dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Load sample
              </button>

              {confirmClear ? (
                <div className="inline-flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="px-3 py-2 text-xs font-medium text-[#475569] dark:text-slate-200 bg-slate-100 dark:bg-slate-800 rounded-lg cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClearAllData();
                      setConfirmClear(false);
                    }}
                    className="px-3 py-2 text-xs font-medium text-white bg-[#BE123C] rounded-lg hover:bg-[#9F1239] cursor-pointer"
                  >
                    Confirm clear
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#BE123C] dark:text-rose-400 border border-[#FECDD3] dark:border-rose-900 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 whitespace-nowrap cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Clear all
                </button>
              )}
            </div>
          </div>

          {importError && (
            <p className="text-xs text-[#BE123C] dark:text-rose-400">{importError}</p>
          )}

          {pendingImport && (
            <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-lg border border-[#CCFBF1] dark:border-teal-900 bg-[#F0FDFA] dark:bg-teal-950/35 text-xs">
              <div className="text-[#0F172A] dark:text-slate-100 tabular-nums">
                Ready to restore{' '}
                <strong>{pendingImport.transactions.length} entries</strong>,{' '}
                <strong>{pendingImport.goals.length} goals</strong>,{' '}
                <strong>{pendingImport.recurring.length} recurring rules</strong>, and{' '}
                <strong>{pendingImport.ious.length} IOUs</strong>. This replaces your current browser data.
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPendingImport(null)}
                  className="px-3 py-1.5 rounded-md bg-white dark:bg-slate-900 text-[#475569] dark:text-slate-300 border border-[#E4E7EC] dark:border-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onImportBackup(pendingImport);
                    setPendingImport(null);
                  }}
                  className="px-3 py-1.5 rounded-md bg-[#0F766E] text-white font-medium hover:bg-[#0D6B5F] cursor-pointer"
                >
                  Apply backup
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Project Files & Submission Downloads */}
      <section className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-slate-800 rounded-xl p-5 sm:p-6 no-print">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-[#0F172A] dark:text-slate-100">
              Submission files & MP4 video
            </h2>
            <p className="text-xs text-[#64748B] dark:text-slate-400 max-w-xl">
              Download the entire MoneyWise source code inside one clean folder (<span className="font-mono">MoneyWise/</span>, no secrets included), grab the standalone <span className="font-mono">README.md</span>, or export the 3:00 demo video as universal <strong>.mp4</strong>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href="/api/download/source-zip"
              download="MoneyWise-source-code.zip"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0F172A] dark:text-slate-100 border border-[#CBD5E1] dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <FolderArchive className="w-3.5 h-3.5 text-[#0F766E] dark:text-teal-400" aria-hidden="true" />
              Code folder (.zip)
            </a>
            <a
              href="/api/download/readme"
              download="README.md"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0F172A] dark:text-slate-100 border border-[#CBD5E1] dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5 text-[#0F766E] dark:text-teal-400" aria-hidden="true" />
              README.md
            </a>
            <button
              type="button"
              onClick={onStartLiveTour}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-[#0F766E] rounded-lg hover:bg-[#0D6B5F] whitespace-nowrap cursor-pointer"
            >
              <PlayCircle className="w-3.5 h-3.5" aria-hidden="true" />
              Export 3:00 MP4
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
