import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  LayoutDashboard,
  Lightbulb,
  List,
  Plus,
  Target,
} from 'lucide-react';
import {
  AppTab,
  BackupPayload,
  BudgetSettings,
  IOURecord,
  PaymentMethod,
  RecurringRule,
  SavingsGoal,
  ThemeMode,
  Transaction,
} from './types/finance';
import { computeFinancialSummary } from './utils/analytics';
import { advanceRecurringDate, generateId, getTodayISO } from './utils/dates';
import {
  loadPersistedState,
  saveBudget,
  saveGoals,
  saveIOUs,
  saveRecurring,
  saveTheme,
  saveTransactions,
} from './utils/storage';
import {
  createSampleGoals,
  createSampleIOUs,
  createSampleRecurring,
  createSampleTransactions,
  SAMPLE_BUDGET,
} from './utils/sampleData';
import { DashboardView } from './components/DashboardView';
import { HistoryView } from './components/HistoryView';
import { PlanView } from './components/PlanView';
import { CalendarView } from './components/CalendarView';
import { InsightsView } from './components/InsightsView';
import { EntryModal } from './components/EntryModal';
import { WalkthroughModal } from './components/WalkthroughModal';
import { GuidedTourOverlay } from './components/GuidedTourOverlay';

const NAV_ITEMS: {
  id: AppTab;
  label: string;
  mobileLabel: string;
  icon: typeof LayoutDashboard;
}[] = [
  { id: 'dashboard', label: 'Dashboard', mobileLabel: 'Home', icon: LayoutDashboard },
  { id: 'history', label: 'History', mobileLabel: 'History', icon: List },
  { id: 'plan', label: 'Goals & Plan', mobileLabel: 'Plan', icon: Target },
  { id: 'calendar', label: 'Calendar', mobileLabel: 'Calendar', icon: CalendarDays },
  { id: 'insights', label: 'Insights', mobileLabel: 'Insights', icon: Lightbulb },
];

export default function App() {
  const initialState = useMemo(() => loadPersistedState(), []);
  const [transactions, setTransactions] = useState<Transaction[]>(initialState.transactions);
  const [goals, setGoals] = useState<SavingsGoal[]>(initialState.goals);
  const [budget, setBudget] = useState<BudgetSettings>(initialState.budget);
  const [recurring, setRecurring] = useState<RecurringRule[]>(initialState.recurring);
  const [ious, setIOUs] = useState<IOURecord[]>(initialState.ious);
  const [theme, setTheme] = useState<ThemeMode>(initialState.theme);

  const [activeTab, setActiveTab] = useState<AppTab>('dashboard');
  const [historyCategoryPreset, setHistoryCategoryPreset] = useState<string>('all');
  const [historyResetKey, setHistoryResetKey] = useState(0);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [modalInitialDate, setModalInitialDate] = useState<string | undefined>(undefined);
  const [isWalkthroughOpen, setIsWalkthroughOpen] = useState(false);
  const [isTourOpen, setIsTourOpen] = useState(false);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [lastDeletedTx, setLastDeletedTx] = useState<Transaction | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string, deletedRecord?: Transaction) => {
    setToastMessage(message);
    setLastDeletedTx(deletedRecord ?? null);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      setLastDeletedTx(null);
    }, deletedRecord ? 5000 : 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Sync Tailwind v4 .dark class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    saveTheme(theme);
  }, [theme]);

  // Persist workspace to localStorage
  useEffect(() => {
    saveTransactions(transactions);
  }, [transactions]);

  useEffect(() => {
    saveGoals(goals);
  }, [goals]);

  useEffect(() => {
    saveBudget(budget);
  }, [budget]);

  useEffect(() => {
    saveRecurring(recurring);
  }, [recurring]);

  useEffect(() => {
    saveIOUs(ious);
  }, [ious]);

  // Keyboard shortcut: press 'N' outside form inputs to log a new entry
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isModalOpen || isTourOpen || isWalkthroughOpen || e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        setEditingTx(null);
        setModalInitialDate(undefined);
        setIsModalOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isModalOpen, isTourOpen, isWalkthroughOpen]);

  const summary = useMemo(
    () => computeFinancialSummary(transactions, goals, budget, recurring, ious),
    [transactions, goals, budget, recurring, ious]
  );

  const handleOpenAdd = (dateISO?: string) => {
    setEditingTx(null);
    setModalInitialDate(dateISO);
    setIsModalOpen(true);
  };

  const handleOpenEdit = (tx: Transaction) => {
    setEditingTx(tx);
    setModalInitialDate(undefined);
    setIsModalOpen(true);
  };

  const handleSaveEntry = (
    data: Omit<Transaction, 'id' | 'createdAt'>,
    existingId?: string
  ) => {
    if (existingId) {
      setTransactions((prev) =>
        prev.map((item) => (item.id === existingId ? { ...item, ...data } : item))
      );
      showToast('Entry updated.');
    } else {
      const next: Transaction = {
        ...data,
        id: generateId('tx'),
        createdAt: Date.now(),
      };
      setTransactions((prev) => [next, ...prev]);
      showToast('Entry saved.');
    }
  };

  const handleDuplicateEntry = (tx: Transaction) => {
    const clone: Transaction = {
      id: generateId('tx'),
      date: getTodayISO(),
      type: tx.type,
      category: tx.category,
      amount: tx.amount,
      note: tx.note,
      paymentMethod: tx.paymentMethod ?? 'upi',
      createdAt: Date.now(),
    };
    setTransactions((prev) => [clone, ...prev]);
    showToast('Entry repeated for today.');
  };

  const handleDeleteEntry = (id: string) => {
    const target = transactions.find((item) => item.id === id);
    setTransactions((prev) => prev.filter((item) => item.id !== id));
    showToast('Entry deleted.', target);
  };

  const handleUndoDelete = () => {
    if (!lastDeletedTx) return;
    setTransactions((prev) => [lastDeletedTx, ...prev]);
    setLastDeletedTx(null);
    setToastMessage('Entry restored.');
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToastMessage(null), 2000);
  };

  // Multi-goal handlers
  const handleAddGoal = (goal: SavingsGoal) => {
    setGoals((prev) => {
      if (goal.isPrimary) {
        return [...prev.map((g) => ({ ...g, isPrimary: false })), goal];
      }
      return [...prev, goal];
    });
    showToast('Savings goal added.');
  };

  const handleUpdateGoal = (updated: SavingsGoal) => {
    setGoals((prev) => prev.map((g) => (g.id === updated.id ? updated : g)));
    showToast('Savings goal updated.');
  };

  const handleDeleteGoal = (id: string) => {
    setGoals((prev) => {
      const next = prev.filter((g) => g.id !== id);
      if (next.length > 0 && !next.some((g) => g.isPrimary)) {
        next[0] = { ...next[0], isPrimary: true };
      }
      return next;
    });
    showToast('Goal removed.');
  };

  const handleSetPrimaryGoal = (id: string) => {
    setGoals((prev) => prev.map((g) => ({ ...g, isPrimary: g.id === id })));
    showToast('Primary dashboard goal updated.');
  };

  // Budget handler
  const handleSaveBudget = (nextBudget: BudgetSettings) => {
    setBudget(nextBudget);
    showToast('Budgets saved.');
  };

  // Recurring handlers
  const handleAddRecurring = (rule: RecurringRule) => {
    setRecurring((prev) => [...prev, rule]);
    showToast('Recurring rule saved.');
  };

  const handleToggleRecurring = (id: string) => {
    setRecurring((prev) =>
      prev.map((r) => (r.id === id ? { ...r, active: !r.active } : r))
    );
  };

  const handleDeleteRecurring = (id: string) => {
    setRecurring((prev) => prev.filter((r) => r.id !== id));
    showToast('Recurring rule deleted.');
  };

  const handleLogRecurring = (rule: RecurringRule) => {
    const today = getTodayISO();
    const entry: Transaction = {
      id: generateId('tx'),
      date: today,
      type: rule.type,
      category: rule.category,
      amount: rule.amount,
      note: `${rule.title} (recurring)`,
      paymentMethod: 'upi',
      createdAt: Date.now(),
    };
    setTransactions((prev) => [entry, ...prev]);
    setRecurring((prev) =>
      prev.map((r) =>
        r.id === rule.id
          ? {
              ...r,
              lastLoggedDate: today,
              nextDueDate: advanceRecurringDate(
                r.nextDueDate < today ? today : r.nextDueDate,
                r.frequency
              ),
            }
          : r
      )
    );
    showToast(`Logged ${rule.title}.`);
  };

  // IOU handlers
  const handleAddIOU = (iou: IOURecord) => {
    setIOUs((prev) => [iou, ...prev]);
    showToast('Split record saved.');
  };

  const handleSettleIOU = (iou: IOURecord, logToHistory: boolean) => {
    const today = getTodayISO();
    setIOUs((prev) =>
      prev.map((item) =>
        item.id === iou.id ? { ...item, settled: true, settledDate: today } : item
      )
    );
    if (logToHistory) {
      const entry: Transaction = {
        id: generateId('tx'),
        date: today,
        type: iou.direction === 'owed_to_me' ? 'in' : 'out',
        category: iou.direction === 'owed_to_me' ? 'Scholarship & refund' : 'Other expense',
        amount: iou.amount,
        note: `Settled with ${iou.person}${iou.note ? ` (${iou.note})` : ''}`,
        paymentMethod: 'upi',
        createdAt: Date.now(),
      };
      setTransactions((prev) => [entry, ...prev]);
      showToast(`Settled & logged for ${iou.person}.`);
    } else {
      showToast(`Marked settled with ${iou.person}.`);
    }
  };

  const handleLogSplitBill = (payload: {
    title: string;
    myShare: number;
    friendNames: string[];
    perFriend: number;
    paymentMethod: PaymentMethod;
  }) => {
    const today = getTodayISO();
    const myEntry: Transaction = {
      id: generateId('tx'),
      date: today,
      type: 'out',
      category: 'Food & snacks',
      amount: payload.myShare,
      note: `${payload.title} (my share)`,
      paymentMethod: payload.paymentMethod,
      createdAt: Date.now(),
    };
    const newIOUs: IOURecord[] = payload.friendNames.map((friend, idx) => ({
      id: generateId(`iou-${idx}`),
      person: friend,
      direction: 'owed_to_me',
      amount: payload.perFriend,
      date: today,
      note: payload.title,
      settled: false,
    }));
    setTransactions((prev) => [myEntry, ...prev]);
    setIOUs((prev) => [...newIOUs, ...prev]);
    showToast(`Logged your share & ${newIOUs.length} friend ${newIOUs.length === 1 ? 'IOU' : 'IOUs'}.`);
  };

  const handleDeleteIOU = (id: string) => {
    setIOUs((prev) => prev.filter((item) => item.id !== id));
    showToast('Split record removed.');
  };

  // Navigation helpers
  const handleOpenHistory = (categoryFilter?: string) => {
    setHistoryCategoryPreset(categoryFilter ?? 'all');
    setHistoryResetKey((k) => k + 1);
    setActiveTab('history');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTabChange = useCallback((tab: AppTab) => {
    if (tab === 'history' && activeTab !== 'history') {
      setHistoryCategoryPreset('all');
      setHistoryResetKey((k) => k + 1);
    }
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [activeTab]);

  const handleCloseTour = useCallback(() => {
    setIsTourOpen(false);
  }, []);

  const handleSetTourModalOpen = useCallback((open: boolean) => {
    setEditingTx(null);
    setModalInitialDate(undefined);
    setIsModalOpen(open);
  }, []);

  const handleStartLiveTour = useCallback(() => {
    setIsWalkthroughOpen(false);
    setIsModalOpen(false);
    setEditingTx(null);
    setModalInitialDate(undefined);
    setActiveTab('dashboard');
    setIsTourOpen(true);
  }, []);

  // Backup / Reset handlers
  const handleImportBackup = (data: Omit<BackupPayload, 'version' | 'exportedAt'>) => {
    setTransactions(data.transactions);
    setGoals(data.goals);
    setBudget(data.budget);
    setRecurring(data.recurring);
    setIOUs(data.ious);
    showToast('Backup restored.');
  };

  const handleRestoreSampleData = () => {
    setTransactions(createSampleTransactions());
    setGoals(createSampleGoals());
    setBudget(SAMPLE_BUDGET);
    setRecurring(createSampleRecurring());
    setIOUs(createSampleIOUs());
    showToast('Sample workspace restored.');
  };

  const handleClearAllData = () => {
    setTransactions([]);
    setGoals([]);
    setBudget({ monthlyLimit: 0, categoryLimits: {} });
    setRecurring([]);
    setIOUs([]);
    showToast('All browser data cleared.');
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA] dark:bg-[#0B1120] text-[#0F172A] dark:text-slate-100 flex flex-col transition-colors">
      {/* Top Bar — strict 3-zone contract */}
      <header className="sticky top-0 z-30 h-14 md:h-16 bg-white/95 dark:bg-[#111827]/95 backdrop-blur-sm border-b border-[#E4E7EC] dark:border-slate-800">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single wordmark */}
          <button
            type="button"
            onClick={() => handleTabChange('dashboard')}
            className="font-display text-lg font-bold tracking-tight text-[#0F172A] dark:text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
          >
            MoneyWise
          </button>

          {/* Zone 2: 5 single-line text nav links (desktop) */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleTabChange(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 cursor-pointer ${
                    isActive
                      ? 'text-[#0F172A] dark:text-slate-100 border-[#0F766E] dark:border-teal-400'
                      : 'text-[#64748B] dark:text-slate-400 border-transparent hover:text-[#0F172A] dark:hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <button
            type="button"
            data-tour="add-entry-btn"
            onClick={() => handleOpenAdd()}
            title="Shortcut: N"
            className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#0F766E] rounded-lg hover:bg-[#0D6B5F] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
            Add entry
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-24 md:pb-12">
        {activeTab === 'dashboard' && (
          <DashboardView
            summary={summary}
            isDark={theme === 'dark'}
            onAddEntry={() => handleOpenAdd()}
            onEditEntry={handleOpenEdit}
            onOpenPlan={() => handleTabChange('plan')}
            onOpenCalendar={() => handleTabChange('calendar')}
            onOpenHistory={handleOpenHistory}
            onSelectPrimaryGoal={handleSetPrimaryGoal}
            onLogRecurring={handleLogRecurring}
          />
        )}
        {activeTab === 'history' && (
          <HistoryView
            key={historyResetKey}
            transactions={transactions}
            initialCategoryFilter={historyCategoryPreset}
            onAddEntry={() => handleOpenAdd()}
            onEditEntry={handleOpenEdit}
            onDuplicateEntry={handleDuplicateEntry}
            onDeleteEntry={handleDeleteEntry}
          />
        )}
        {activeTab === 'plan' && (
          <PlanView
            goals={goals}
            budget={budget}
            recurring={recurring}
            summary={summary}
            isDark={theme === 'dark'}
            onAddGoal={handleAddGoal}
            onUpdateGoal={handleUpdateGoal}
            onDeleteGoal={handleDeleteGoal}
            onSetPrimaryGoal={handleSetPrimaryGoal}
            onSaveBudget={handleSaveBudget}
            onAddRecurring={handleAddRecurring}
            onToggleRecurring={handleToggleRecurring}
            onDeleteRecurring={handleDeleteRecurring}
            onLogRecurring={handleLogRecurring}
          />
        )}
        {activeTab === 'calendar' && (
          <CalendarView
            summary={summary}
            transactions={transactions}
            ious={ious}
            onAddEntryOnDate={(dateISO) => handleOpenAdd(dateISO)}
            onAddIOU={handleAddIOU}
            onSettleIOU={handleSettleIOU}
            onDeleteIOU={handleDeleteIOU}
            onLogSplitBill={handleLogSplitBill}
          />
        )}
        {activeTab === 'insights' && (
          <InsightsView
            summary={summary}
            transactions={transactions}
            goals={goals}
            budget={budget}
            recurring={recurring}
            ious={ious}
            theme={theme}
            onChangeTheme={setTheme}
            onImportBackup={handleImportBackup}
            onRestoreSampleData={handleRestoreSampleData}
            onClearAllData={handleClearAllData}
            onOpenWalkthrough={() => setIsWalkthroughOpen(true)}
            onStartLiveTour={handleStartLiveTour}
          />
        )}
      </main>

      {/* Quiet Footer (desktop only) */}
      <footer className="hidden md:block border-t border-[#E4E7EC] dark:border-slate-800 bg-white dark:bg-[#111827]">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between gap-4 text-xs text-[#64748B] dark:text-slate-400">
          <span>MoneyWise · Student pocket money and savings tracker</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={handleStartLiveTour}
              className="hover:text-[#0F766E] dark:hover:text-teal-400 transition-colors cursor-pointer"
            >
              Start 3-min live tour
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setIsWalkthroughOpen(true)}
              className="hover:text-[#0F766E] dark:hover:text-teal-400 transition-colors cursor-pointer"
            >
              Watch 3:00 walkthrough
            </button>
            <span aria-hidden="true">·</span>
            <span>Press N to add entry</span>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              className="hover:text-[#0F172A] dark:hover:text-slate-100 transition-colors cursor-pointer"
            >
              Switch to {theme === 'dark' ? 'light' : 'dark'} mode
            </button>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Navigation (56px; combined sticky height 112px < 15% of mobile viewport) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 h-14 bg-white/95 dark:bg-[#111827]/95 backdrop-blur-sm border-t border-[#E4E7EC] dark:border-slate-800 grid grid-cols-5"
      >
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleTabChange(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors cursor-pointer ${
                isActive
                  ? 'text-[#0F766E] dark:text-teal-400'
                  : 'text-[#64748B] dark:text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4" aria-hidden="true" />
              <span className="whitespace-nowrap">{item.mobileLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Add / Edit Entry Modal */}
      <EntryModal
        isOpen={isModalOpen}
        editingTransaction={editingTx}
        initialDate={modalInitialDate}
        onClose={() => {
          setIsModalOpen(false);
          setEditingTx(null);
          setModalInitialDate(undefined);
        }}
        onSave={handleSaveEntry}
      />

      {/* Walkthrough Studio Modal */}
      <WalkthroughModal
        isOpen={isWalkthroughOpen}
        summary={summary}
        onClose={() => setIsWalkthroughOpen(false)}
      />

      {/* Live 3-Minute AI Guided Clicking Tour */}
      <GuidedTourOverlay
        isOpen={isTourOpen}
        summary={summary}
        onClose={handleCloseTour}
        onSwitchTab={handleTabChange}
        onSetModalOpen={handleSetTourModalOpen}
      />

      {/* Toast notification with optional Undo */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-18 md:bottom-6 right-4 sm:right-6 z-50 inline-flex items-center gap-3 px-4 py-2.5 bg-[#0F172A] dark:bg-slate-800 text-white text-sm font-medium rounded-lg shadow-md border border-transparent dark:border-slate-700 animate-modal-in"
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#5EEAD4] shrink-0" aria-hidden="true" />
            <span>{toastMessage}</span>
          </span>
          {lastDeletedTx && (
            <button
              type="button"
              onClick={handleUndoDelete}
              className="text-xs font-semibold text-[#5EEAD4] hover:underline cursor-pointer"
            >
              Undo
            </button>
          )}
        </div>
      )}
    </div>
  );
}
