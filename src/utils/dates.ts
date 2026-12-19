/**
 * Local calendar date helpers using YYYY-MM-DD strings.
 * Avoids timezone drift and strictly validates real calendar dates (e.g. rejects 2026-02-30).
 */

export function formatDateISO(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTodayISO(): string {
  return formatDateISO(new Date());
}

export function parseLocalDate(iso: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [yStr, mStr, dStr] = iso.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return null;
  }
  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) {
    return null;
  }
  const date = new Date(year, month - 1, day);
  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }
  return date;
}

export function isValidDateISO(iso: string): boolean {
  return parseLocalDate(iso) !== null;
}

export function addDaysISO(iso: string, deltaDays: number): string {
  const parsed = parseLocalDate(iso);
  if (!parsed) return getTodayISO();
  parsed.setDate(parsed.getDate() + deltaDays);
  return formatDateISO(parsed);
}

export function addMonthsISO(iso: string, deltaMonths: number): string {
  const parsed = parseLocalDate(iso);
  if (!parsed) return getTodayISO();
  const targetDay = parsed.getDate();
  const result = new Date(parsed.getFullYear(), parsed.getMonth() + deltaMonths, 1);
  const maxDayInMonth = new Date(result.getFullYear(), result.getMonth() + 1, 0).getDate();
  result.setDate(Math.min(targetDay, maxDayInMonth));
  return formatDateISO(result);
}

export function advanceRecurringDate(iso: string, frequency: 'weekly' | 'monthly'): string {
  return frequency === 'weekly' ? addDaysISO(iso, 7) : addMonthsISO(iso, 1);
}

export function diffDaysISO(baseISO: string, targetISO: string): number {
  const base = parseLocalDate(baseISO);
  const target = parseLocalDate(targetISO);
  if (!base || !target) return 0;
  const baseUTC = Date.UTC(base.getFullYear(), base.getMonth(), base.getDate());
  const targetUTC = Date.UTC(target.getFullYear(), target.getMonth(), target.getDate());
  return Math.round((targetUTC - baseUTC) / 86_400_000);
}

export function isWeekendISO(iso: string): boolean {
  const parsed = parseLocalDate(iso);
  if (!parsed) return false;
  const day = parsed.getDay();
  return day === 0 || day === 6;
}

/**
 * Problem statement definition:
 * "This week" means the last 7 days, including today and the 6 days before it.
 */
export function getThisWeekRange(todayISO: string = getTodayISO()): { start: string; end: string } {
  return {
    start: addDaysISO(todayISO, -6),
    end: todayISO,
  };
}

export function getPreviousWeekRange(todayISO: string = getTodayISO()): { start: string; end: string } {
  return {
    start: addDaysISO(todayISO, -13),
    end: addDaysISO(todayISO, -7),
  };
}

export function getThisMonthRange(todayISO: string = getTodayISO()): { start: string; end: string } {
  const parsed = parseLocalDate(todayISO) ?? new Date();
  const start = new Date(parsed.getFullYear(), parsed.getMonth(), 1);
  return {
    start: formatDateISO(start),
    end: todayISO,
  };
}

export function getDaysLeftInMonthISO(todayISO: string = getTodayISO()): number {
  const parsed = parseLocalDate(todayISO) ?? new Date();
  const lastDay = new Date(parsed.getFullYear(), parsed.getMonth() + 1, 0).getDate();
  return Math.max(1, lastDay - parsed.getDate() + 1);
}

export function getMonthKey(iso: string): string {
  return iso.slice(0, 7); // YYYY-MM
}

export function formatShortMonth(monthKey: string): string {
  const [yStr, mStr] = monthKey.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  if (!Number.isInteger(year) || !Number.isInteger(month)) return monthKey;
  return new Date(year, month - 1, 1).toLocaleDateString('en-IN', {
    month: 'short',
    year: '2-digit',
  });
}

export function formatReadableDate(iso: string, includeYear = false): string {
  const date = parseLocalDate(iso);
  if (!date) return iso;
  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    ...(includeYear ? { year: 'numeric' } : {}),
  });
}

export function formatMonthYear(year: number, monthIndex: number): string {
  return new Date(year, monthIndex, 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
}

export function formatShortWeekday(iso: string): string {
  const date = parseLocalDate(iso);
  if (!date) return '';
  return date.toLocaleDateString('en-IN', { weekday: 'short' });
}

export function formatCurrency(amount: number, showDecimals = false): string {
  const isWhole = Math.abs(amount - Math.round(amount)) < 0.005;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals && !isWhole ? 2 : 0,
    maximumFractionDigits: isWhole ? 0 : 2,
  }).format(amount);
}

export function formatSignedCurrency(amount: number): string {
  if (amount < 0) return `−${formatCurrency(Math.abs(amount))}`;
  return formatCurrency(amount);
}

export function generateId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export interface TransactionValidationResult {
  valid: boolean;
  errors: {
    date?: string;
    category?: string;
    amount?: string;
    note?: string;
  };
}

export function validateTransactionInput(input: {
  date: string;
  category: string;
  amount: string;
  note: string;
}): TransactionValidationResult {
  const errors: TransactionValidationResult['errors'] = {};
  const today = getTodayISO();

  if (!input.date.trim()) {
    errors.date = 'Please pick a transaction date.';
  } else if (!isValidDateISO(input.date)) {
    errors.date = 'Enter a valid calendar date between 2000 and 2100.';
  } else if (diffDaysISO(today, input.date) > 0) {
    errors.date = 'Future dates cannot be logged. Choose today or an earlier date.';
  }

  if (!input.category.trim()) {
    errors.category = 'Choose a category for this record.';
  }

  const trimmedAmount = input.amount.trim();
  if (!trimmedAmount) {
    errors.amount = 'Enter an amount in rupees.';
  } else {
    const numeric = Number(trimmedAmount);
    if (!Number.isFinite(numeric)) {
      errors.amount = 'Amount must be a valid number.';
    } else if (numeric <= 0) {
      errors.amount = 'Amount must be greater than ₹0.';
    } else if (numeric > 10_00_000) {
      errors.amount = 'Enter a realistic student amount under ₹10,00,000.';
    } else if (!/^\d+(\.\d{1,2})?$/.test(trimmedAmount)) {
      errors.amount = 'Use at most two decimal places.';
    }
  }

  if (input.note.trim().length > 120) {
    errors.note = 'Keep the note under 120 characters.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export interface GoalValidationResult {
  valid: boolean;
  errors: {
    title?: string;
    targetAmount?: string;
    targetDate?: string;
  };
}

export function validateGoalInput(input: {
  title: string;
  targetAmount: string;
  targetDate: string;
}): GoalValidationResult {
  const errors: GoalValidationResult['errors'] = {};

  if (!input.title.trim()) {
    errors.title = 'Give your savings goal a short name.';
  } else if (input.title.trim().length > 60) {
    errors.title = 'Keep the goal name under 60 characters.';
  }

  const trimmedAmount = input.targetAmount.trim();
  if (!trimmedAmount) {
    errors.targetAmount = 'Enter a target amount in rupees.';
  } else {
    const numeric = Number(trimmedAmount);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      errors.targetAmount = 'Target amount must be greater than ₹0.';
    } else if (numeric > 10_00_000) {
      errors.targetAmount = 'Enter a realistic goal under ₹10,00,000.';
    }
  }

  if (!input.targetDate.trim()) {
    errors.targetDate = 'Choose a target date for your goal.';
  } else if (!isValidDateISO(input.targetDate)) {
    errors.targetDate = 'Enter a valid calendar date.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}
