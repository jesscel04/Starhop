import React, { useEffect, useState } from 'react';
import { Delete, Check } from 'lucide-react';
import type {
  CurrencyCode,
  ExpenseCategory,
  SavingsGoal,
  TransactionType,
} from '../types';
import { CURRENCY_SYMBOLS, toLocalDateISO } from '../lib/format';

const CATEGORIES: ExpenseCategory[] = ['Food', 'Transport', 'School', 'Fun', 'Other'];
const QUICK_AMOUNTS = [20, 50, 100, 200];

interface AddExpenseViewProps {
  currency: CurrencyCode;
  goals: SavingsGoal[];
  onSave: (entry: {
    type: TransactionType;
    amount: number;
    category: ExpenseCategory | 'Allowance' | 'Savings';
    note: string;
    date: string;
    goalId?: string;
  }) => void;
  onClose: () => void;
}

export const AddExpenseView: React.FC<AddExpenseViewProps> = ({
  currency,
  goals,
  onSave,
  onClose,
}) => {
  const [mode, setMode] = useState<'expense' | 'income' | 'savings_deposit'>('expense');
  const [rawAmount, setRawAmount] = useState('0');
  const [category, setCategory] = useState<ExpenseCategory>('Food');
  const [goalId, setGoalId] = useState<string>(goals[0]?.id ?? '');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(toLocalDateISO(new Date()));
  const [error, setError] = useState('');

  const symbol = CURRENCY_SYMBOLS[currency] ?? '₱';
  const numericAmount = parseFloat(rawAmount) || 0;

  const appendDigit = (digit: string) => {
    setError('');
    setRawAmount((prev) => {
      if (digit === '.') {
        if (prev.includes('.')) return prev;
        return `${prev}.`;
      }
      if (prev.includes('.')) {
        const [, dec] = prev.split('.');
        if (dec.length >= 2) return prev;
      }
      if (prev === '0') return digit;
      if (prev.replace('.', '').length >= 7) return prev;
      return `${prev}${digit}`;
    });
  };

  const handleBackspace = () => {
    setError('');
    setRawAmount((prev) => (prev.length <= 1 ? '0' : prev.slice(0, -1)));
  };

  const addQuickAmount = (val: number) => {
    setError('');
    const next = Math.min(999999, Math.round(((parseFloat(rawAmount) || 0) + val) * 100) / 100);
    setRawAmount(String(next));
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (/^[0-9]$/.test(e.key)) {
        appendDigit(e.key);
      } else if (e.key === '.') {
        appendDigit('.');
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (numericAmount <= 0) {
      setError('Enter an amount greater than 0.');
      return;
    }
    const finalCategory =
      mode === 'expense' ? category : mode === 'income' ? 'Allowance' : 'Savings';
    onSave({
      type: mode,
      amount: Math.round(numericAmount * 100) / 100,
      category: finalCategory,
      note: note.trim(),
      date: date || toLocalDateISO(new Date()),
      goalId: mode === 'savings_deposit' ? goalId || goals[0]?.id : undefined,
    });
  };

  const formattedDisplay = rawAmount.includes('.')
    ? rawAmount
    : `${parseInt(rawAmount || '0', 10).toLocaleString('en-US')}.00`;

  const ctaLabel =
    mode === 'expense'
      ? 'Save expense'
      : mode === 'income'
      ? 'Add allowance'
      : 'Lock in savings';

  const isMintMode = mode !== 'expense';

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-xl space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-3xl font-bold tracking-tight text-[#2E1B32] dark:text-[#F8F4E9]">
          {mode === 'expense' ? 'Add expense' : mode === 'income' ? 'Add allowance' : 'Lock savings'}
        </h1>
        <button
          type="button"
          onClick={onClose}
          className="min-h-[44px] rounded-xl px-3 text-sm font-medium text-[#725170] transition hover:bg-white/70 dark:text-[#CDB1BE] dark:hover:bg-[#34203A] cursor-pointer"
        >
          Close
        </button>
      </div>

      {/* Mode segmented control */}
      <div className="grid grid-cols-3 gap-1 rounded-2xl bg-[#ECDFE5] p-1 dark:bg-[#34203A]">
        {(
          [
            { id: 'expense', label: 'Expense' },
            { id: 'income', label: 'Allowance' },
            { id: 'savings_deposit', label: 'Save' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              setMode(tab.id);
              setError('');
            }}
            className={`min-h-[42px] rounded-xl px-2 text-sm font-semibold transition whitespace-nowrap cursor-pointer ${
              mode === tab.id
                ? tab.id === 'expense'
                  ? 'bg-[#502D55] text-white shadow-sm'
                  : 'bg-[#935073] text-white shadow-sm'
                : 'text-[#664668] hover:text-[#2E1B32] dark:text-[#C9ACB9] dark:hover:text-white'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Amount display */}
      <div className="py-2 text-center">
        <p className="text-xs font-medium text-[#725170] dark:text-[#CDB1BE]">Amount</p>
        <p
          className={`mt-1 font-display text-5xl font-bold tracking-tight tabular-nums sm:text-6xl ${
            isMintMode
              ? 'text-[#1E7550] dark:text-[#F6DBC0]'
              : 'text-[#502D55] dark:text-[#E3B8CE]'
          }`}
        >
          <span className="mr-1 text-3xl font-semibold opacity-75">{symbol}</span>
          {formattedDisplay}
        </p>
        {error && <p className="mt-2 text-xs font-medium text-[#9A3453] dark:text-[#F2B6C7]">{error}</p>}

        {/* Quick add buttons */}
        <div className="mt-3 flex items-center justify-center gap-2">
          {QUICK_AMOUNTS.map((val) => (
            <button
              key={val}
              type="button"
              onClick={() => addQuickAmount(val)}
              className="min-h-[36px] rounded-xl bg-white/85 px-3 text-xs font-semibold text-[#5C3C60] transition hover:bg-white active:scale-95 dark:bg-[#34203A] dark:text-[#D0C5F0] dark:hover:bg-[#3D2643] soft-card tabular-nums cursor-pointer"
            >
              +{symbol}
              {val}
            </button>
          ))}
        </div>
      </div>

      {/* Category buttons or Goal picker */}
      {mode === 'expense' && (
        <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Expense category">
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`min-h-[44px] rounded-2xl px-4 text-sm font-semibold transition cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#F6DBC0] text-[#502D55] ring-1 ring-[#E2B592] dark:bg-[#43283B] dark:text-[#F6DBC0] dark:ring-[#B0728E]'
                    : 'bg-white text-[#3A233F] hover:bg-[#F1E5EA] dark:bg-[#2B1B30] dark:text-[#F0DCE4] dark:hover:bg-[#3A2440] soft-card'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      )}

      {mode === 'savings_deposit' && goals.length > 0 && (
        <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Select savings goal">
          {goals.map((g) => {
            const active = (goalId || goals[0]?.id) === g.id;
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => setGoalId(g.id)}
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-2xl px-4 text-sm font-semibold transition cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#F6DBC0] text-[#502D55] ring-1 ring-[#E2B592] dark:bg-[#43283B] dark:text-[#F6DBC0] dark:ring-[#B0728E]'
                    : 'bg-white text-[#3A233F] hover:bg-[#F1E5EA] dark:bg-[#2B1B30] dark:text-[#F0DCE4] dark:hover:bg-[#3A2440] soft-card'
                }`}
              >
                {active && <Check className="h-3.5 w-3.5" />}
                {g.name}
              </button>
            );
          })}
        </div>
      )}

      {/* Note & Date row */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={
            mode === 'expense'
              ? 'Add a note (optional)'
              : mode === 'income'
              ? 'e.g. Weekly allowance'
              : 'e.g. Extra saved'
          }
          className="min-h-[48px] rounded-2xl bg-white px-4 text-sm text-[#2E1B32] placeholder-[#977794] outline-none focus:ring-2 focus:ring-[#502D55] sm:col-span-2 dark:bg-[#2B1B30] dark:text-[#F8F4E9] dark:placeholder-[#A78A9C] soft-card"
        />
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          aria-label="Date"
          className="min-h-[48px] rounded-2xl bg-white px-3 text-sm text-[#2E1B32] outline-none focus:ring-2 focus:ring-[#502D55] dark:bg-[#2B1B30] dark:text-[#F8F4E9] soft-card"
        />
      </div>

      {/* Numeric keypad */}
      <div className="grid grid-cols-3 gap-2.5">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '.', '0'].map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => appendDigit(key)}
            className="flex min-h-[54px] items-center justify-center rounded-2xl bg-white text-xl font-semibold text-[#2E1B32] transition hover:bg-[#F1E5EA] active:scale-95 dark:bg-[#2B1B30] dark:text-[#F8F4E9] dark:hover:bg-[#3A2440] soft-card cursor-pointer"
          >
            {key}
          </button>
        ))}
        <button
          type="button"
          onClick={handleBackspace}
          aria-label="Delete digit"
          className="flex min-h-[54px] items-center justify-center gap-1 rounded-2xl bg-white text-base font-semibold text-[#68486B] transition hover:bg-[#F1E5EA] active:scale-95 dark:bg-[#2B1B30] dark:text-[#D6BCC8] dark:hover:bg-[#3A2440] soft-card cursor-pointer"
        >
          <Delete className="h-5 w-5" />
          <span className="sr-only">Del</span>
        </button>
      </div>

      {/* Submit */}
      <button
        type="submit"
        className={`flex min-h-[54px] w-full items-center justify-center rounded-2xl px-6 text-base font-semibold text-white transition active:scale-[0.98] cursor-pointer ${
          isMintMode
            ? 'bg-[#935073] hover:bg-[#502D55] shadow-lg shadow-[#935073]/25'
            : 'bg-[#502D55] hover:bg-[#3F2243] hero-card-shadow'
        }`}
      >
        {ctaLabel}
      </button>
    </form>
  );
};
