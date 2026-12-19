import {
  BudgetSettings,
  IOURecord,
  RecurringRule,
  SavingsGoal,
  Transaction,
} from '../types/finance';
import { addDaysISO, getTodayISO } from './dates';

/**
 * Fictional sample workspace inspired by Kabir's student savings journey.
 * Dates are anchored dynamically relative to today so "This week" (last 7 days),
 * category shares (~45% snacks), recurring due items, calendar heatmap,
 * weekday vs weekend charts, and daily goal targets always stay live.
 */
export function createSampleGoals(todayISO: string = getTodayISO()): SavingsGoal[] {
  return [
    {
      id: 'goal-headphones',
      title: 'Studio Headphones',
      targetAmount: 2000,
      targetDate: addDaysISO(todayISO, 43), // Jan 31 when opened on Dec 19
      isPrimary: true,
    },
    {
      id: 'goal-calculator',
      title: 'Scientific Calculator',
      targetAmount: 1200,
      targetDate: addDaysISO(todayISO, 28),
      isPrimary: false,
    },
    {
      id: 'goal-trip',
      title: 'Weekend College Trip',
      targetAmount: 4500,
      targetDate: addDaysISO(todayISO, 75),
      isPrimary: false,
    },
  ];
}

export const SAMPLE_BUDGET: BudgetSettings = {
  monthlyLimit: 1800,
  categoryLimits: {
    'Food & snacks': 750,
    Travel: 400,
    'Books & study': 500,
    Entertainment: 350,
  },
};

export function createSampleRecurring(todayISO: string = getTodayISO()): RecurringRule[] {
  return [
    {
      id: 'rec-pocket-money',
      title: 'Monthly pocket money',
      type: 'in',
      category: 'Pocket money',
      amount: 1500,
      frequency: 'monthly',
      nextDueDate: addDaysISO(todayISO, 15),
      active: true,
      lastLoggedDate: addDaysISO(todayISO, -15),
    },
    {
      id: 'rec-music',
      title: 'Student music plan',
      type: 'out',
      category: 'Entertainment',
      amount: 119,
      frequency: 'monthly',
      nextDueDate: todayISO, // Demonstrates due-today alert & one-click Log now
      active: true,
    },
    {
      id: 'rec-metro',
      title: 'Metro pass top-up',
      type: 'out',
      category: 'Travel',
      amount: 300,
      frequency: 'monthly',
      nextDueDate: addDaysISO(todayISO, 4),
      active: true,
    },
  ];
}

export function createSampleIOUs(todayISO: string = getTodayISO()): IOURecord[] {
  return [
    {
      id: 'iou-arjun',
      person: 'Arjun Mehta',
      direction: 'owed_to_me',
      amount: 180,
      date: addDaysISO(todayISO, -3),
      note: 'Split canteen lunch bill',
      settled: false,
    },
    {
      id: 'iou-priya',
      person: 'Priya Nair',
      direction: 'i_owe',
      amount: 120,
      date: addDaysISO(todayISO, -6),
      note: 'Chemistry lab printout & binding',
      settled: false,
    },
    {
      id: 'iou-rohan',
      person: 'Rohan Das',
      direction: 'owed_to_me',
      amount: 90,
      date: addDaysISO(todayISO, -14),
      note: 'Shared auto ride to station',
      settled: true,
      settledDate: addDaysISO(todayISO, -11),
    },
  ];
}

export function createSampleTransactions(todayISO: string = getTodayISO()): Transaction[] {
  const now = Date.now();
  const make = (
    offsetDays: number,
    index: number,
    type: 'in' | 'out',
    category: string,
    amount: number,
    note: string,
    paymentMethod: 'upi' | 'cash' | 'card'
  ): Transaction => ({
    id: `sample-${index}-${offsetDays}`,
    date: addDaysISO(todayISO, -offsetDays),
    type,
    category,
    amount,
    note,
    paymentMethod,
    createdAt: now - offsetDays * 86_400_000 - index * 1000,
  });

  // Income = ₹4,200 | Spent = ₹3,000 | Balance = ₹1,200 (60% of ₹2,000 goal)
  // Food & snacks = ₹1,340 (45% of total spending)
  return [
    make(1, 1, 'in', 'Part-time work', 400, 'Helped junior batch with algebra notes', 'upi'),
    make(2, 2, 'out', 'Food & snacks', 110, 'Canteen samosa and cold coffee', 'cash'),
    make(3, 3, 'out', 'Travel', 60, 'Metro card recharge for college', 'upi'),
    make(4, 4, 'out', 'Food & snacks', 120, 'Lunch bowl with classmates', 'upi'),
    make(5, 5, 'out', 'Entertainment', 200, 'Weekend movie ticket', 'card'),
    make(6, 6, 'in', 'Gift & bonus', 500, 'Gift from aunt after exam results', 'cash'),
    make(8, 7, 'out', 'Food & snacks', 140, 'Bakery sandwich after lab', 'upi'),
    make(10, 8, 'out', 'Travel', 80, 'Bus pass top-up', 'cash'),
    make(11, 9, 'out', 'Books & study', 220, 'Physics workbook and highlighters', 'card'),
    make(13, 10, 'out', 'Food & snacks', 180, 'Pizza slice with study group', 'upi'),
    make(14, 11, 'out', 'Travel', 90, 'Auto ride on rainy morning', 'cash'),
    make(15, 12, 'in', 'Pocket money', 1500, 'Monthly pocket money from home', 'upi'),
    make(18, 13, 'out', 'Food & snacks', 95, 'Evening chai and biscuits', 'cash'),
    make(19, 14, 'out', 'Entertainment', 180, 'Bowling outing with friends', 'upi'),
    make(21, 15, 'out', 'Food & snacks', 130, 'Canteen dosa after sports', 'cash'),
    make(24, 16, 'out', 'Travel', 120, 'Metro rides for library week', 'card'),
    make(25, 17, 'out', 'Food & snacks', 150, 'Burger combo near campus', 'upi'),
    make(28, 18, 'in', 'Part-time work', 300, 'Helped prepare club presentation slides', 'upi'),
    make(29, 19, 'out', 'Books & study', 260, 'Organic chemistry reference guide', 'card'),
    make(31, 20, 'out', 'Food & snacks', 160, 'Sunday cafe cold brew and muffin', 'upi'),
    make(33, 21, 'out', 'Entertainment', 220, 'Concert livestream pass', 'card'),
    make(35, 22, 'out', 'Travel', 110, 'City bus rides for project survey', 'cash'),
    make(37, 23, 'out', 'Food & snacks', 115, 'Wrap and lime soda', 'cash'),
    make(39, 24, 'out', 'Books & study', 120, 'Graph notebooks and pens', 'upi'),
    make(40, 25, 'out', 'Food & snacks', 140, 'Sandwich box for mock exam day', 'upi'),
    make(42, 26, 'in', 'Pocket money', 1500, 'Previous month pocket money', 'card'),
  ];
}
