export type TransactionType = 'in' | 'out';

export type PaymentMethod = 'upi' | 'cash' | 'card';

export interface PaymentMethodMeta {
  id: PaymentMethod;
  label: string;
  shortLabel: string;
  color: string;
}

export const PAYMENT_METHODS: PaymentMethodMeta[] = [
  { id: 'upi', label: 'UPI / GPay', shortLabel: 'UPI', color: '#0F766E' },
  { id: 'cash', label: 'Cash', shortLabel: 'Cash', color: '#D97706' },
  { id: 'card', label: 'Card / Bank', shortLabel: 'Card', color: '#2563EB' },
];

export function getPaymentMethodLabel(method?: PaymentMethod): string {
  const found = PAYMENT_METHODS.find((m) => m.id === (method ?? 'upi'));
  return found ? found.shortLabel : 'UPI';
}

export type ThemeMode = 'light' | 'dark';

export interface Transaction {
  id: string;
  date: string; // YYYY-MM-DD local date
  type: TransactionType;
  category: string;
  amount: number; // positive finite rupees
  note: string;
  paymentMethod?: PaymentMethod;
  createdAt: number;
}

export interface SavingsGoal {
  id: string;
  title: string;
  targetAmount: number;
  targetDate: string; // YYYY-MM-DD
  isPrimary?: boolean;
  customSavedOffset?: number; // optional manual contribution reserved for this goal
}

export interface BudgetSettings {
  monthlyLimit: number; // 0 means disabled / not set
  categoryLimits: Record<string, number>; // category name -> monthly limit in ₹
}

export type RecurringFrequency = 'weekly' | 'monthly';

export interface RecurringRule {
  id: string;
  title: string;
  type: TransactionType;
  category: string;
  amount: number;
  frequency: RecurringFrequency;
  nextDueDate: string; // YYYY-MM-DD
  active: boolean;
  lastLoggedDate?: string;
}

export type IOUDirection = 'owed_to_me' | 'i_owe';

export interface IOURecord {
  id: string;
  person: string;
  direction: IOUDirection;
  amount: number;
  date: string; // YYYY-MM-DD
  note: string;
  settled: boolean;
  settledDate?: string;
}

export interface BackupPayload {
  version: 2;
  exportedAt: string;
  transactions: Transaction[];
  goals: SavingsGoal[];
  budget: BudgetSettings;
  recurring: RecurringRule[];
  ious: IOURecord[];
}

export type AppTab = 'dashboard' | 'history' | 'plan' | 'calendar' | 'insights';

export type DateRangePreset = 'all' | 'week' | 'month' | 'custom';

export type SortOrder = 'newest' | 'oldest' | 'amount_desc' | 'amount_asc';

export interface CategoryMeta {
  name: string;
  type: TransactionType;
  color: string;
  shortLabel: string;
}

export const INCOME_CATEGORIES: CategoryMeta[] = [
  { name: 'Pocket money', type: 'in', color: '#0F766E', shortLabel: 'Pocket money' },
  { name: 'Gift & bonus', type: 'in', color: '#059669', shortLabel: 'Gift' },
  { name: 'Part-time work', type: 'in', color: '#0891B2', shortLabel: 'Work' },
  { name: 'Scholarship & refund', type: 'in', color: '#2563EB', shortLabel: 'Refund' },
  { name: 'Other income', type: 'in', color: '#64748B', shortLabel: 'Other' },
];

export const EXPENSE_CATEGORIES: CategoryMeta[] = [
  { name: 'Food & snacks', type: 'out', color: '#0F766E', shortLabel: 'Snacks' },
  { name: 'Travel', type: 'out', color: '#D97706', shortLabel: 'Travel' },
  { name: 'Books & study', type: 'out', color: '#2563EB', shortLabel: 'Books' },
  { name: 'Entertainment', type: 'out', color: '#BE123C', shortLabel: 'Fun' },
  { name: 'Shopping', type: 'out', color: '#7C3AED', shortLabel: 'Shopping' },
  { name: 'Health & essentials', type: 'out', color: '#0891B2', shortLabel: 'Essentials' },
  { name: 'Other expense', type: 'out', color: '#64748B', shortLabel: 'Other' },
];

export const ALL_CATEGORIES: CategoryMeta[] = [
  ...INCOME_CATEGORIES,
  ...EXPENSE_CATEGORIES,
];

export interface QuickPreset {
  label: string;
  type: TransactionType;
  category: string;
  amount: number;
  note: string;
}

export const QUICK_ENTRY_PRESETS: QuickPreset[] = [
  { label: 'Snack ₹50', type: 'out', category: 'Food & snacks', amount: 50, note: 'Canteen snack' },
  { label: 'Metro/Bus ₹40', type: 'out', category: 'Travel', amount: 40, note: 'Daily commute' },
  { label: 'Lunch ₹120', type: 'out', category: 'Food & snacks', amount: 120, note: 'College lunch' },
  { label: 'Pocket money ₹500', type: 'in', category: 'Pocket money', amount: 500, note: 'Pocket money' },
];

export function getCategoriesForType(type: TransactionType): CategoryMeta[] {
  return type === 'in' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
}

export function getCategoryColor(name: string): string {
  const found = ALL_CATEGORIES.find((c) => c.name === name);
  return found ? found.color : '#64748B';
}

export function getCategoryShortLabel(name: string): string {
  const found = ALL_CATEGORIES.find((c) => c.name === name);
  return found ? found.shortLabel : name;
}
