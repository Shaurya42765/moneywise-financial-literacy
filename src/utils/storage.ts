import {
  BackupPayload,
  BudgetSettings,
  IOURecord,
  RecurringRule,
  SavingsGoal,
  ThemeMode,
  Transaction,
} from '../types/finance';
import { generateId, isValidDateISO } from './dates';
import {
  createSampleGoals,
  createSampleIOUs,
  createSampleRecurring,
  createSampleTransactions,
  SAMPLE_BUDGET,
} from './sampleData';

const STORAGE_KEYS = {
  transactions: 'moneywise_v1_transactions',
  legacyGoal: 'moneywise_v1_goal',
  goals: 'moneywise_v2_goals',
  budget: 'moneywise_v1_budget',
  recurring: 'moneywise_v2_recurring',
  ious: 'moneywise_v2_ious',
  theme: 'moneywise_v2_theme',
  initialized: 'moneywise_v1_initialized',
  v2Seeded: 'moneywise_v2_seeded',
} as const;

export interface LoadedState {
  transactions: Transaction[];
  goals: SavingsGoal[];
  budget: BudgetSettings;
  recurring: RecurringRule[];
  ious: IOURecord[];
  theme: ThemeMode;
}

function isValidTransaction(item: unknown): item is Transaction {
  if (!item || typeof item !== 'object') return false;
  const c = item as Record<string, unknown>;
  return (
    typeof c.id === 'string' &&
    typeof c.date === 'string' &&
    isValidDateISO(c.date) &&
    (c.type === 'in' || c.type === 'out') &&
    typeof c.category === 'string' &&
    c.category.trim().length > 0 &&
    typeof c.amount === 'number' &&
    Number.isFinite(c.amount) &&
    c.amount > 0 &&
    typeof c.note === 'string' &&
    typeof c.createdAt === 'number'
  );
}

function isValidGoal(item: unknown): item is SavingsGoal {
  if (!item || typeof item !== 'object') return false;
  const c = item as Record<string, unknown>;
  return (
    typeof c.title === 'string' &&
    c.title.trim().length > 0 &&
    typeof c.targetAmount === 'number' &&
    Number.isFinite(c.targetAmount) &&
    c.targetAmount > 0 &&
    typeof c.targetDate === 'string' &&
    isValidDateISO(c.targetDate)
  );
}

function normalizeGoal(item: unknown, fallbackPrimary: boolean): SavingsGoal | null {
  if (!isValidGoal(item)) return null;
  const c = item as SavingsGoal & { id?: string };
  return {
    id: typeof c.id === 'string' && c.id.trim() ? c.id : generateId('goal'),
    title: c.title.trim(),
    targetAmount: c.targetAmount,
    targetDate: c.targetDate,
    isPrimary: typeof c.isPrimary === 'boolean' ? c.isPrimary : fallbackPrimary,
    customSavedOffset:
      typeof c.customSavedOffset === 'number' && Number.isFinite(c.customSavedOffset)
        ? Math.max(0, c.customSavedOffset)
        : undefined,
  };
}

function isValidRecurring(item: unknown): item is RecurringRule {
  if (!item || typeof item !== 'object') return false;
  const c = item as Record<string, unknown>;
  return (
    typeof c.id === 'string' &&
    typeof c.title === 'string' &&
    c.title.trim().length > 0 &&
    (c.type === 'in' || c.type === 'out') &&
    typeof c.category === 'string' &&
    c.category.trim().length > 0 &&
    typeof c.amount === 'number' &&
    Number.isFinite(c.amount) &&
    c.amount > 0 &&
    (c.frequency === 'weekly' || c.frequency === 'monthly') &&
    typeof c.nextDueDate === 'string' &&
    isValidDateISO(c.nextDueDate) &&
    typeof c.active === 'boolean'
  );
}

function isValidIOU(item: unknown): item is IOURecord {
  if (!item || typeof item !== 'object') return false;
  const c = item as Record<string, unknown>;
  return (
    typeof c.id === 'string' &&
    typeof c.person === 'string' &&
    c.person.trim().length > 0 &&
    (c.direction === 'owed_to_me' || c.direction === 'i_owe') &&
    typeof c.amount === 'number' &&
    Number.isFinite(c.amount) &&
    c.amount > 0 &&
    typeof c.date === 'string' &&
    isValidDateISO(c.date) &&
    typeof c.note === 'string' &&
    typeof c.settled === 'boolean'
  );
}

function normalizeBudget(raw: unknown): BudgetSettings {
  if (!raw || typeof raw !== 'object') {
    return { monthlyLimit: 0, categoryLimits: {} };
  }
  const b = raw as Record<string, unknown>;
  const monthlyLimit =
    typeof b.monthlyLimit === 'number' && Number.isFinite(b.monthlyLimit) && b.monthlyLimit >= 0
      ? b.monthlyLimit
      : 0;
  const categoryLimits: Record<string, number> = {};
  if (b.categoryLimits && typeof b.categoryLimits === 'object') {
    for (const [key, val] of Object.entries(b.categoryLimits as Record<string, unknown>)) {
      if (typeof val === 'number' && Number.isFinite(val) && val > 0) {
        categoryLimits[key] = val;
      }
    }
  }
  return { monthlyLimit, categoryLimits };
}

export function loadPersistedState(): LoadedState {
  try {
    const themeRaw = localStorage.getItem(STORAGE_KEYS.theme);
    const theme: ThemeMode = themeRaw === 'dark' ? 'dark' : 'light';

    const initialized = localStorage.getItem(STORAGE_KEYS.initialized);
    if (!initialized) {
      const sampleTx = createSampleTransactions();
      const sampleGoals = createSampleGoals();
      const sampleRecurring = createSampleRecurring();
      const sampleIOUs = createSampleIOUs();
      localStorage.setItem(STORAGE_KEYS.transactions, JSON.stringify(sampleTx));
      localStorage.setItem(STORAGE_KEYS.goals, JSON.stringify(sampleGoals));
      localStorage.setItem(STORAGE_KEYS.budget, JSON.stringify(SAMPLE_BUDGET));
      localStorage.setItem(STORAGE_KEYS.recurring, JSON.stringify(sampleRecurring));
      localStorage.setItem(STORAGE_KEYS.ious, JSON.stringify(sampleIOUs));
      localStorage.setItem(STORAGE_KEYS.initialized, 'true');
      localStorage.setItem(STORAGE_KEYS.v2Seeded, 'true');
      return {
        transactions: sampleTx,
        goals: sampleGoals,
        budget: SAMPLE_BUDGET,
        recurring: sampleRecurring,
        ious: sampleIOUs,
        theme,
      };
    }

    const rawTx = localStorage.getItem(STORAGE_KEYS.transactions);
    const parsedTx = rawTx ? JSON.parse(rawTx) : [];
    const transactions = Array.isArray(parsedTx) ? parsedTx.filter(isValidTransaction) : [];

    // Seamless migration from v1 single goal to v2 goals array
    const rawGoalsV2 = localStorage.getItem(STORAGE_KEYS.goals);
    let goals: SavingsGoal[] = [];
    if (rawGoalsV2) {
      const parsed = JSON.parse(rawGoalsV2);
      if (Array.isArray(parsed)) {
        goals = parsed
          .map((item, idx) => normalizeGoal(item, idx === 0))
          .filter((g): g is SavingsGoal => g !== null);
      }
    } else {
      const rawLegacy = localStorage.getItem(STORAGE_KEYS.legacyGoal);
      if (rawLegacy) {
        const legacy = normalizeGoal(JSON.parse(rawLegacy), true);
        if (legacy) goals = [legacy];
      }
    }

    // Ensure at most one primary goal if goals exist
    if (goals.length > 0 && !goals.some((g) => g.isPrimary)) {
      goals[0] = { ...goals[0], isPrimary: true };
    }

    const rawBudget = localStorage.getItem(STORAGE_KEYS.budget);
    const budget = normalizeBudget(rawBudget ? JSON.parse(rawBudget) : null);

    // Seed v2 recurring & IOUs once if upgrading from an older v1 session
    const v2Seeded = localStorage.getItem(STORAGE_KEYS.v2Seeded);
    let recurring: RecurringRule[] = [];
    let ious: IOURecord[] = [];
    if (!v2Seeded) {
      recurring = createSampleRecurring();
      ious = createSampleIOUs();
      if (Object.keys(budget.categoryLimits).length === 0) {
        budget.categoryLimits = { ...SAMPLE_BUDGET.categoryLimits };
      }
      localStorage.setItem(STORAGE_KEYS.recurring, JSON.stringify(recurring));
      localStorage.setItem(STORAGE_KEYS.ious, JSON.stringify(ious));
      localStorage.setItem(STORAGE_KEYS.budget, JSON.stringify(budget));
      localStorage.setItem(STORAGE_KEYS.v2Seeded, 'true');
    } else {
      const rawRec = localStorage.getItem(STORAGE_KEYS.recurring);
      const parsedRec = rawRec ? JSON.parse(rawRec) : [];
      recurring = Array.isArray(parsedRec) ? parsedRec.filter(isValidRecurring) : [];

      const rawIOU = localStorage.getItem(STORAGE_KEYS.ious);
      const parsedIOU = rawIOU ? JSON.parse(rawIOU) : [];
      ious = Array.isArray(parsedIOU) ? parsedIOU.filter(isValidIOU) : [];
    }

    return { transactions, goals, budget, recurring, ious, theme };
  } catch {
    return {
      transactions: createSampleTransactions(),
      goals: createSampleGoals(),
      budget: SAMPLE_BUDGET,
      recurring: createSampleRecurring(),
      ious: createSampleIOUs(),
      theme: 'light',
    };
  }
}

export function saveTransactions(transactions: Transaction[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.transactions, JSON.stringify(transactions));
    localStorage.setItem(STORAGE_KEYS.initialized, 'true');
  } catch {
    // Ignore quota errors gracefully
  }
}

export function saveGoals(goals: SavingsGoal[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.goals, JSON.stringify(goals));
    localStorage.setItem(STORAGE_KEYS.initialized, 'true');
  } catch {
    // Ignore quota errors gracefully
  }
}

export function saveBudget(budget: BudgetSettings): void {
  try {
    localStorage.setItem(STORAGE_KEYS.budget, JSON.stringify(budget));
    localStorage.setItem(STORAGE_KEYS.initialized, 'true');
  } catch {
    // Ignore quota errors gracefully
  }
}

export function saveRecurring(recurring: RecurringRule[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.recurring, JSON.stringify(recurring));
    localStorage.setItem(STORAGE_KEYS.v2Seeded, 'true');
  } catch {
    // Ignore quota errors gracefully
  }
}

export function saveIOUs(ious: IOURecord[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.ious, JSON.stringify(ious));
    localStorage.setItem(STORAGE_KEYS.v2Seeded, 'true');
  } catch {
    // Ignore quota errors gracefully
  }
}

export function saveTheme(theme: ThemeMode): void {
  try {
    localStorage.setItem(STORAGE_KEYS.theme, theme);
  } catch {
    // Ignore quota errors gracefully
  }
}

export function exportTransactionsCSV(transactions: Transaction[]): void {
  const escapeCSV = (value: string) => {
    const clean = value.replace(/"/g, '""');
    const prefixed = /^[=+\-@\t\r]/.test(clean) ? `'${clean}` : clean;
    return `"${prefixed}"`;
  };

  const headers = ['Date', 'Type', 'Payment Method', 'Category', 'Amount (INR)', 'Note'];
  const rows = transactions.map((t) => [
    t.date,
    t.type === 'in' ? 'Money received' : 'Money spent',
    escapeCSV((t.paymentMethod ?? 'upi').toUpperCase()),
    escapeCSV(t.category),
    t.amount.toFixed(2),
    escapeCSV(t.note),
  ]);

  const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `moneywise-history-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportFullBackupJSON(payload: Omit<BackupPayload, 'version' | 'exportedAt'>): void {
  const full: BackupPayload = {
    version: 2,
    exportedAt: new Date().toISOString(),
    ...payload,
  };
  const blob = new Blob([JSON.stringify(full, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `moneywise-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export interface BackupParseResult {
  ok: boolean;
  error?: string;
  data?: Omit<BackupPayload, 'version' | 'exportedAt'>;
}

export function parseBackupJSON(rawText: string): BackupParseResult {
  try {
    const parsed = JSON.parse(rawText) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') {
      return { ok: false, error: 'The selected file is not a valid MoneyWise backup.' };
    }
    if (!Array.isArray(parsed.transactions)) {
      return { ok: false, error: 'Backup file is missing the transactions list.' };
    }
    const transactions = parsed.transactions.filter(isValidTransaction);
    const goalsRaw = Array.isArray(parsed.goals) ? parsed.goals : [];
    const goals = goalsRaw
      .map((item, idx) => normalizeGoal(item, idx === 0))
      .filter((g): g is SavingsGoal => g !== null);
    if (goals.length > 0 && !goals.some((g) => g.isPrimary)) {
      goals[0] = { ...goals[0], isPrimary: true };
    }
    const budget = normalizeBudget(parsed.budget);
    const recurring = Array.isArray(parsed.recurring)
      ? parsed.recurring.filter(isValidRecurring)
      : [];
    const ious = Array.isArray(parsed.ious) ? parsed.ious.filter(isValidIOU) : [];

    return {
      ok: true,
      data: { transactions, goals, budget, recurring, ious },
    };
  } catch {
    return { ok: false, error: 'Could not read JSON file. Please choose a valid MoneyWise backup.' };
  }
}
