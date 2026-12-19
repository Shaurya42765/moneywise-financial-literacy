import React, { useEffect, useState } from 'react';
import { X, ArrowDownLeft, ArrowUpRight, AlertCircle } from 'lucide-react';
import {
  getCategoriesForType,
  PAYMENT_METHODS,
  PaymentMethod,
  QUICK_ENTRY_PRESETS,
  QuickPreset,
  Transaction,
  TransactionType,
} from '../types/finance';
import { getTodayISO, validateTransactionInput } from '../utils/dates';

interface EntryModalProps {
  isOpen: boolean;
  editingTransaction: Transaction | null;
  defaultType?: TransactionType;
  initialDate?: string;
  onClose: () => void;
  onSave: (data: Omit<Transaction, 'id' | 'createdAt'>, existingId?: string) => void;
}

export function EntryModal({
  isOpen,
  editingTransaction,
  defaultType = 'out',
  initialDate,
  onClose,
  onSave,
}: EntryModalProps) {
  const [type, setType] = useState<TransactionType>(defaultType);
  const [date, setDate] = useState<string>(getTodayISO());
  const [category, setCategory] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [note, setNote] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [errors, setErrors] = useState<{
    date?: string;
    category?: string;
    amount?: string;
    note?: string;
  }>({});
  const [touched, setTouched] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingTransaction) {
      setType(editingTransaction.type);
      setDate(editingTransaction.date);
      setCategory(editingTransaction.category);
      setAmount(String(editingTransaction.amount));
      setNote(editingTransaction.note);
      setPaymentMethod(editingTransaction.paymentMethod ?? 'upi');
    } else {
      const initialType = defaultType;
      const cats = getCategoriesForType(initialType);
      setType(initialType);
      setDate(initialDate || getTodayISO());
      setCategory(cats[0]?.name ?? '');
      setAmount('');
      setNote('');
      setPaymentMethod('upi');
    }
    setErrors({});
    setTouched(false);
  }, [isOpen, editingTransaction, defaultType, initialDate]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const categories = getCategoriesForType(type);

  const handleTypeSwitch = (nextType: TransactionType) => {
    if (nextType === type) return;
    setType(nextType);
    const nextCategories = getCategoriesForType(nextType);
    setCategory(nextCategories[0]?.name ?? '');
    if (touched) {
      setErrors((prev) => ({ ...prev, category: undefined }));
    }
  };

  const applyPreset = (preset: QuickPreset) => {
    setType(preset.type);
    setCategory(preset.category);
    setAmount(String(preset.amount));
    setNote(preset.note);
    setErrors({});
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    const validation = validateTransactionInput({ date, category, amount, note });
    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    onSave(
      {
        date,
        type,
        category,
        amount: Math.round(Number(amount) * 100) / 100,
        note: note.trim(),
        paymentMethod,
      },
      editingTransaction?.id
    );
    onClose();
  };

  const liveValidateField = (field: 'date' | 'category' | 'amount' | 'note', value: string) => {
    if (!touched) return;
    const next = { date, category, amount, note, [field]: value };
    setErrors(validateTransactionInput(next).errors);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="entry-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="animate-modal-in w-full sm:max-w-lg bg-white dark:bg-[#111827] rounded-t-2xl sm:rounded-2xl border border-[#E4E7EC] dark:border-slate-800 max-h-[92vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4E7EC] dark:border-slate-800">
          <div>
            <h2
              id="entry-modal-title"
              className="text-lg font-semibold text-[#0F172A] dark:text-slate-100 tracking-tight"
            >
              {editingTransaction ? 'Edit entry' : 'Log money entry'}
            </h2>
            <p className="text-xs text-[#64748B] dark:text-slate-400 mt-0.5">
              Saved directly in your browser. Press Esc to close.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close entry form"
            className="h-9 w-9 flex items-center justify-center rounded-lg text-[#475569] dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#0F172A] dark:hover:text-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-5">
          {/* Quick-add student presets (only when creating a new record) */}
          {!editingTransaction && (
            <div>
              <div className="text-xs font-medium text-[#64748B] dark:text-slate-400 mb-2">
                Quick fill
              </div>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_ENTRY_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => applyPreset(preset)}
                    className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-[#E4E7EC] dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-[#334155] dark:text-slate-200 hover:border-[#0F766E] dark:hover:border-teal-400 hover:text-[#0F766E] dark:hover:text-teal-300 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Money in / out segmented toggle */}
          <div>
            <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-2">
              Entry type
            </label>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => handleTypeSwitch('in')}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  type === 'in'
                    ? 'bg-white dark:bg-slate-900 text-[#15803D] dark:text-emerald-400 shadow-xs'
                    : 'text-[#475569] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100'
                }`}
              >
                <ArrowDownLeft className="w-4 h-4 shrink-0" />
                Money received
              </button>
              <button
                type="button"
                onClick={() => handleTypeSwitch('out')}
                className={`flex items-center justify-center gap-2 py-2.5 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  type === 'out'
                    ? 'bg-white dark:bg-slate-900 text-[#BE123C] dark:text-rose-400 shadow-xs'
                    : 'text-[#475569] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100'
                }`}
              >
                <ArrowUpRight className="w-4 h-4 shrink-0" />
                Money spent
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Amount */}
            <div>
              <label
                htmlFor="entry-amount"
                className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1.5"
              >
                Amount (₹) <span className="text-[#BE123C] dark:text-rose-400">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-medium text-[#64748B] dark:text-slate-400 select-none">
                  ₹
                </span>
                <input
                  id="entry-amount"
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0.01"
                  placeholder="0"
                  value={amount}
                  onChange={(e) => {
                    setAmount(e.target.value);
                    liveValidateField('amount', e.target.value);
                  }}
                  aria-invalid={Boolean(errors.amount)}
                  className={`w-full pl-8 pr-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100 transition-colors ${
                    errors.amount
                      ? 'border-[#BE123C] bg-rose-50/40 dark:bg-rose-950/30'
                      : 'border-[#CBD5E1] dark:border-slate-700 hover:border-[#94A3B8] focus:border-[#0F766E]'
                  }`}
                />
              </div>
              {errors.amount && (
                <p className="mt-1.5 flex items-center gap-1 text-xs text-[#BE123C] dark:text-rose-400">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{errors.amount}</span>
                </p>
              )}
            </div>

            {/* Date */}
            <div>
              <label
                htmlFor="entry-date"
                className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1.5"
              >
                Date <span className="text-[#BE123C] dark:text-rose-400">*</span>
              </label>
              <input
                id="entry-date"
                type="date"
                max={getTodayISO()}
                min="2000-01-01"
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  liveValidateField('date', e.target.value);
                }}
                aria-invalid={Boolean(errors.date)}
                className={`w-full px-3.5 py-2.5 text-sm font-mono tabular-nums rounded-lg border bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100 transition-colors ${
                  errors.date
                    ? 'border-[#BE123C] bg-rose-50/40 dark:bg-rose-950/30'
                    : 'border-[#CBD5E1] dark:border-slate-700 hover:border-[#94A3B8] focus:border-[#0F766E]'
                }`}
              />
              {errors.date && (
                <p className="mt-1.5 flex items-center gap-1 text-xs text-[#BE123C] dark:text-rose-400">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{errors.date}</span>
                </p>
              )}
            </div>
          </div>

          {/* Payment method */}
          <div>
            <label className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-2">
              Payment mode
            </label>
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              {PAYMENT_METHODS.map((pm) => (
                <button
                  key={pm.id}
                  type="button"
                  onClick={() => setPaymentMethod(pm.id)}
                  className={`py-2 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    paymentMethod === pm.id
                      ? 'bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100 shadow-xs'
                      : 'text-[#475569] dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-100'
                  }`}
                >
                  {pm.label}
                </button>
              ))}
            </div>
          </div>

          {/* Category */}
          <div>
            <label
              htmlFor="entry-category"
              className="block text-xs font-medium text-[#475569] dark:text-slate-300 mb-1.5"
            >
              Category <span className="text-[#BE123C] dark:text-rose-400">*</span>
            </label>
            <select
              id="entry-category"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                liveValidateField('category', e.target.value);
              }}
              aria-invalid={Boolean(errors.category)}
              className={`w-full px-3.5 py-2.5 text-sm rounded-lg border bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100 transition-colors cursor-pointer ${
                errors.category
                  ? 'border-[#BE123C] bg-rose-50/40 dark:bg-rose-950/30'
                  : 'border-[#CBD5E1] dark:border-slate-700 hover:border-[#94A3B8] focus:border-[#0F766E]'
              }`}
            >
              {categories.map((cat) => (
                <option key={cat.name} value={cat.name}>
                  {cat.name}
                </option>
              ))}
            </select>
            {errors.category && (
              <p className="mt-1.5 flex items-center gap-1 text-xs text-[#BE123C] dark:text-rose-400">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{errors.category}</span>
              </p>
            )}
          </div>

          {/* Note */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                htmlFor="entry-note"
                className="text-xs font-medium text-[#475569] dark:text-slate-300"
              >
                Note (optional)
              </label>
              <span className="text-xs text-[#64748B] dark:text-slate-400 tabular-nums">
                {note.length}/120
              </span>
            </div>
            <input
              id="entry-note"
              type="text"
              maxLength={120}
              placeholder={
                type === 'in'
                  ? 'e.g. Monthly pocket money or tuition help'
                  : 'e.g. Canteen sandwich and cold coffee'
              }
              value={note}
              onChange={(e) => {
                setNote(e.target.value);
                liveValidateField('note', e.target.value);
              }}
              aria-invalid={Boolean(errors.note)}
              className={`w-full px-3.5 py-2.5 text-sm rounded-lg border bg-white dark:bg-slate-900 text-[#0F172A] dark:text-slate-100 placeholder:text-[#94A3B8] dark:placeholder:text-slate-500 transition-colors ${
                errors.note
                  ? 'border-[#BE123C] bg-rose-50/40 dark:bg-rose-950/30'
                  : 'border-[#CBD5E1] dark:border-slate-700 hover:border-[#94A3B8] focus:border-[#0F766E]'
              }`}
            />
            {errors.note && (
              <p className="mt-1.5 flex items-center gap-1 text-xs text-[#BE123C] dark:text-rose-400">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{errors.note}</span>
              </p>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#E4E7EC] dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 text-sm font-medium text-[#475569] dark:text-slate-300 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#0F172A] dark:hover:text-slate-100 transition-colors whitespace-nowrap cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2.5 text-sm font-medium text-white bg-[#0F766E] rounded-lg hover:bg-[#0D6B5F] transition-colors whitespace-nowrap cursor-pointer"
            >
              {editingTransaction ? 'Save changes' : 'Save entry'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
