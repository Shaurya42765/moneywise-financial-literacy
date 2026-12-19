import { useMemo, useState } from 'react';
import {
  Copy,
  Download,
  Pencil,
  RotateCcw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  ALL_CATEGORIES,
  DateRangePreset,
  getPaymentMethodLabel,
  PAYMENT_METHODS,
  PaymentMethod,
  SortOrder,
  Transaction,
} from '../types/finance';
import {
  formatCurrency,
  formatReadableDate,
  getThisMonthRange,
  getThisWeekRange,
  getTodayISO,
} from '../utils/dates';
import { exportTransactionsCSV } from '../utils/storage';

interface HistoryViewProps {
  transactions: Transaction[];
  initialCategoryFilter?: string;
  onAddEntry: () => void;
  onEditEntry: (tx: Transaction) => void;
  onDuplicateEntry: (tx: Transaction) => void;
  onDeleteEntry: (id: string) => void;
}

export function HistoryView({
  transactions,
  initialCategoryFilter = 'all',
  onAddEntry,
  onEditEntry,
  onDuplicateEntry,
  onDeleteEntry,
}: HistoryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'in' | 'out'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>(initialCategoryFilter);
  const [paymentFilter, setPaymentFilter] = useState<'all' | PaymentMethod>('all');
  const [datePreset, setDatePreset] = useState<DateRangePreset>('all');
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest');
  const [customStart, setCustomStart] = useState<string>(getThisWeekRange().start);
  const [customEnd, setCustomEnd] = useState<string>(getTodayISO());
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const availableCategories = useMemo(() => {
    const names = new Set<string>(ALL_CATEGORIES.map((c) => c.name));
    for (const t of transactions) names.add(t.category);
    return Array.from(names);
  }, [transactions]);

  const filtered = useMemo(() => {
    const today = getTodayISO();
    const thisWeek = getThisWeekRange(today);
    const thisMonth = getThisMonthRange(today);
    const q = searchQuery.trim().toLowerCase();

    const list = transactions.filter((tx) => {
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (categoryFilter !== 'all' && tx.category !== categoryFilter) return false;
      if (paymentFilter !== 'all' && (tx.paymentMethod ?? 'upi') !== paymentFilter) return false;

      if (datePreset === 'week') {
        if (tx.date < thisWeek.start || tx.date > thisWeek.end) return false;
      } else if (datePreset === 'month') {
        if (tx.date < thisMonth.start || tx.date > thisMonth.end) return false;
      } else if (datePreset === 'custom') {
        if (customStart && tx.date < customStart) return false;
        if (customEnd && tx.date > customEnd) return false;
      }

      if (q) {
        const hay = `${tx.note} ${tx.category} ${tx.date} ${tx.amount}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      return true;
    });

    return [...list].sort((a, b) => {
      if (sortOrder === 'oldest') {
        if (a.date !== b.date) return a.date.localeCompare(b.date);
        return a.createdAt - b.createdAt;
      }
      if (sortOrder === 'amount_desc') {
        if (b.amount !== a.amount) return b.amount - a.amount;
        return b.date.localeCompare(a.date);
      }
      if (sortOrder === 'amount_asc') {
        if (a.amount !== b.amount) return a.amount - b.amount;
        return b.date.localeCompare(a.date);
      }
      // newest first default
      if (b.date !== a.date) return b.date.localeCompare(a.date);
      return b.createdAt - a.createdAt;
    });
  }, [
    transactions,
    typeFilter,
    categoryFilter,
    paymentFilter,
    datePreset,
    customStart,
    customEnd,
    searchQuery,
    sortOrder,
  ]);

  const filteredTotals = useMemo(() => {
    let received = 0;
    let spent = 0;
    for (const tx of filtered) {
      if (tx.type === 'in') received += tx.amount;
      else spent += tx.amount;
    }
    return { received, spent, net: received - spent };
  }, [filtered]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    typeFilter !== 'all' ||
    categoryFilter !== 'all' ||
    paymentFilter !== 'all' ||
    datePreset !== 'all' ||
    sortOrder !== 'newest';

  const resetFilters = () => {
    setSearchQuery('');
    setTypeFilter('all');
    setCategoryFilter('all');
    setPaymentFilter('all');
    setDatePreset('all');
    setSortOrder('newest');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A] dark:text-slate-100 tracking-tight">
            Saved history
          </h1>
          <p className="text-sm text-[#475569] dark:text-slate-400 mt-1">
            Search, filter, sort, duplicate, edit, or delete any saved record.
          </p>
        </div>

        <button
          type="button"
          onClick={() => exportTransactionsCSV(filtered)}
          disabled={filtered.length === 0}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-sm font-medium text-[#0F172A] dark:text-slate-100 bg-white dark:bg-[#111827] border border-[#CBD5E1] dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer no-print"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          Export CSV
        </button>
      </div>

      {/* Filters toolbar */}
      <section
        data-tour="history-filters"
        aria-label="Filter transactions"
        className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-slate-800 rounded-xl p-4 sm:p-5 space-y-4 no-print"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          {/* Search box */}
          <div className="md:col-span-4 relative">
            <Search
              className="w-4 h-4 text-[#64748B] dark:text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search notes, category, amount..."
              aria-label="Search transactions"
              className="w-full pl-10 pr-9 py-2.5 text-sm rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100 placeholder:text-[#94A3B8] dark:placeholder:text-slate-500 hover:border-[#94A3B8] focus:border-[#0F766E] transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#0F172A] dark:hover:text-slate-100 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Category dropdown */}
          <div className="md:col-span-3">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter by category"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100 hover:border-[#94A3B8] focus:border-[#0F766E] transition-colors cursor-pointer"
            >
              <option value="all">All categories</option>
              {availableCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Sort dropdown */}
          <div className="md:col-span-2">
            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as SortOrder)}
              aria-label="Sort transactions"
              className="w-full px-3 py-2.5 text-sm rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100 hover:border-[#94A3B8] focus:border-[#0F766E] transition-colors cursor-pointer"
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="amount_desc">Highest ₹</option>
              <option value="amount_asc">Lowest ₹</option>
            </select>
          </div>

          {/* Money in/out toggle */}
          <div className="md:col-span-3 flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {(['all', 'in', 'out'] as const).map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => setTypeFilter(val)}
                className={`flex-1 py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  typeFilter === val
                    ? 'bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100 shadow-xs'
                    : 'text-[#475569] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100'
                }`}
              >
                {val === 'all' ? 'All' : val === 'in' ? 'In' : 'Out'}
              </button>
            ))}
          </div>
        </div>

        {/* Date range presets */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'All time' },
                { id: 'week', label: 'This week (7 days)' },
                { id: 'month', label: 'This month' },
                { id: 'custom', label: 'Custom range' },
              ] as const
            ).map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => setDatePreset(preset.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                  datePreset === preset.id
                    ? 'bg-[#0F766E] text-white border-[#0F766E]'
                    : 'bg-white dark:bg-slate-900 text-[#475569] dark:text-slate-300 border-[#E4E7EC] dark:border-slate-700 hover:border-[#CBD5E1] dark:hover:border-slate-600'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          {(['all', ...PAYMENT_METHODS.map((m) => m.id)] as const).length > 0 && (
            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value as 'all' | PaymentMethod)}
              aria-label="Filter by payment mode"
              className="px-3 py-1.5 text-xs font-medium rounded-md border border-[#E4E7EC] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#475569] dark:text-slate-300 cursor-pointer"
            >
              <option value="all">All payment modes</option>
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm.id} value={pm.id}>
                  {pm.label}
                </option>
              ))}
            </select>
          )}

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F766E] dark:text-teal-400 hover:underline whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Reset filters
            </button>
          )}
        </div>

        {datePreset === 'custom' && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#F1F5F9] dark:border-slate-800">
            <div>
              <label
                htmlFor="filter-from"
                className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1"
              >
                From date
              </label>
              <input
                id="filter-from"
                type="date"
                value={customStart}
                max={customEnd || getTodayISO()}
                onChange={(e) => setCustomStart(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100"
              />
            </div>
            <div>
              <label
                htmlFor="filter-to"
                className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1"
              >
                To date
              </label>
              <input
                id="filter-to"
                type="date"
                value={customEnd}
                min={customStart}
                max={getTodayISO()}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100"
              />
            </div>
          </div>
        )}
      </section>

      {/* Filtered summary row */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[#475569] dark:text-slate-400 tabular-nums">
        <span>
          Showing{' '}
          <strong className="font-semibold text-[#0F172A] dark:text-slate-100">
            {filtered.length}
          </strong>{' '}
          of {transactions.length} {transactions.length === 1 ? 'record' : 'records'}
        </span>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono">
          <span className="text-[#15803D] dark:text-emerald-400">
            In {formatCurrency(filteredTotals.received)}
          </span>
          <span className="text-[#BE123C] dark:text-rose-400">
            Out {formatCurrency(filteredTotals.spent)}
          </span>
          <span className="text-[#0F172A] dark:text-slate-100 font-medium">
            Net {filteredTotals.net < 0 ? '−' : ''}
            {formatCurrency(Math.abs(filteredTotals.net))}
          </span>
        </div>
      </div>

      {/* Ledger list */}
      <section data-tour="history-ledger" className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-slate-800 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-[#0F172A] dark:text-slate-100">
              {transactions.length === 0
                ? 'No entries saved yet'
                : 'No entries match your filters'}
            </p>
            <p className="text-xs text-[#64748B] dark:text-slate-400 mt-1">
              {transactions.length === 0
                ? 'Add your first pocket money or expense entry to build your history.'
                : 'Try adjusting your search query, category, or date range.'}
            </p>
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 px-4 py-2 text-sm font-medium text-[#0F172A] dark:text-slate-100 border border-[#CBD5E1] dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Reset filters
              </button>
            ) : (
              <button
                type="button"
                onClick={onAddEntry}
                className="mt-4 px-4 py-2 text-sm font-medium text-white bg-[#0F766E] rounded-lg hover:bg-[#0D6B5F] transition-colors cursor-pointer"
              >
                Log first entry
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E4E7EC] dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 text-xs font-medium text-[#64748B] dark:text-slate-400">
                    <th className="py-3 px-5">Date</th>
                    <th className="py-3 px-5">Type</th>
                    <th className="py-3 px-5">Category</th>
                    <th className="py-3 px-5">Note</th>
                    <th className="py-3 px-5 text-right">Amount</th>
                    <th className="py-3 px-5 text-right no-print">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9] dark:divide-slate-800 text-sm">
                  {filtered.map((tx) => {
                    const isConfirming = pendingDeleteId === tx.id;
                    return (
                      <tr
                        key={tx.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-3.5 px-5 font-mono tabular-nums text-xs text-[#475569] dark:text-slate-400 whitespace-nowrap">
                          {formatReadableDate(tx.date, true)}
                        </td>
                        <td className="py-3.5 px-5 whitespace-nowrap">
                          <span
                            className={`text-xs font-medium ${
                              tx.type === 'in'
                                ? 'text-[#15803D] dark:text-emerald-400'
                                : 'text-[#BE123C] dark:text-rose-400'
                            }`}
                          >
                            {tx.type === 'in' ? 'Received' : 'Spent'}
                          </span>
                        </td>
                        <td className="py-3.5 px-5 text-[#0F172A] dark:text-slate-100 font-medium whitespace-nowrap">
                          {tx.category}
                          <span className="text-xs font-normal text-[#64748B] dark:text-slate-400">
                            {' '}· {getPaymentMethodLabel(tx.paymentMethod)}
                          </span>
                        </td>
                        <td className="py-3.5 px-5 text-[#475569] dark:text-slate-400 max-w-xs truncate">
                          {tx.note || <span className="text-[#94A3B8]">—</span>}
                        </td>
                        <td
                          className={`py-3.5 px-5 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                            tx.type === 'in'
                              ? 'text-[#15803D] dark:text-emerald-400'
                              : 'text-[#0F172A] dark:text-slate-100'
                          }`}
                        >
                          {tx.type === 'in' ? '+' : '−'}
                          {formatCurrency(tx.amount)}
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap no-print">
                          {isConfirming ? (
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setPendingDeleteId(null)}
                                className="px-2.5 py-1 text-xs font-medium text-[#475569] dark:text-slate-300 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  onDeleteEntry(tx.id);
                                  setPendingDeleteId(null);
                                }}
                                className="px-2.5 py-1 text-xs font-medium text-white bg-[#BE123C] rounded hover:bg-[#9F1239] cursor-pointer"
                              >
                                Delete
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => onDuplicateEntry(tx)}
                                title="Duplicate entry for today"
                                aria-label={`Duplicate ${tx.note || tx.category}`}
                                className="h-8 w-8 inline-flex items-center justify-center rounded-md text-[#64748B] dark:text-slate-400 hover:text-[#0F766E] dark:hover:text-teal-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onEditEntry(tx)}
                                aria-label={`Edit ${tx.note || tx.category}`}
                                className="h-8 w-8 inline-flex items-center justify-center rounded-md text-[#64748B] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setPendingDeleteId(tx.id)}
                                aria-label={`Delete ${tx.note || tx.category}`}
                                className="h-8 w-8 inline-flex items-center justify-center rounded-md text-[#64748B] dark:text-slate-400 hover:text-[#BE123C] dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile stacked rows */}
            <div className="md:hidden divide-y divide-[#F1F5F9] dark:divide-slate-800">
              {filtered.map((tx) => {
                const isConfirming = pendingDeleteId === tx.id;
                return (
                  <div key={tx.id} className="p-4 space-y-2.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#0F172A] dark:text-slate-100">
                          {tx.note || tx.category}
                        </div>
                        <div className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5 flex flex-wrap items-center gap-x-1.5">
                          <span>{tx.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {formatReadableDate(tx.date, true)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              tx.type === 'in'
                                ? 'text-[#15803D] dark:text-emerald-400'
                                : 'text-[#BE123C] dark:text-rose-400'
                            }
                          >
                            {tx.type === 'in' ? 'Received' : 'Spent'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{getPaymentMethodLabel(tx.paymentMethod)}</span>
                        </div>
                      </div>
                      <span
                        className={`text-sm font-semibold font-mono tabular-nums shrink-0 ${
                          tx.type === 'in'
                            ? 'text-[#15803D] dark:text-emerald-400'
                            : 'text-[#0F172A] dark:text-slate-100'
                        }`}
                      >
                        {tx.type === 'in' ? '+' : '−'}
                        {formatCurrency(tx.amount)}
                      </span>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-1 no-print">
                      {isConfirming ? (
                        <>
                          <span className="text-xs text-[#64748B] dark:text-slate-400 mr-auto">
                            Delete this record?
                          </span>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteId(null)}
                            className="px-3 py-2 text-xs font-medium text-[#475569] dark:text-slate-200 bg-slate-100 dark:bg-slate-800 rounded-lg cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteEntry(tx.id);
                              setPendingDeleteId(null);
                            }}
                            className="px-3 py-2 text-xs font-medium text-white bg-[#BE123C] rounded-lg cursor-pointer"
                          >
                            Confirm delete
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => onDuplicateEntry(tx)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#475569] dark:text-slate-300 border border-[#E4E7EC] dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                            Repeat
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditEntry(tx)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#475569] dark:text-slate-300 border border-[#E4E7EC] dark:border-slate-700 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteId(tx.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#BE123C] dark:text-rose-400 border border-[#FECDD3] dark:border-rose-900 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            Delete
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
