import React, { useMemo, useState } from 'react';
import { Download, Search, Trash2 } from 'lucide-react';
import type { BunnyState, CurrencyCode, ExpenseCategory, Transaction } from '../types';
import {
  formatFriendlyDate,
  formatMoney,
  getStartOfWeekISO,
  toLocalDateISO,
} from '../lib/format';
import { CosmicBunny } from './CosmicBunny';

interface HistoryViewProps {
  transactions: Transaction[];
  currency: CurrencyCode;
  weekStartsOn: 0 | 1;
  bunny: BunnyState;
  onDeleteTransaction: (txId: string) => void;
  onExportCSV: () => void;
}

const EXPENSE_CATEGORIES: ExpenseCategory[] = ['Food', 'Transport', 'School', 'Fun', 'Other'];

export const HistoryView: React.FC<HistoryViewProps> = ({
  transactions,
  currency,
  weekStartsOn,
  bunny,
  onDeleteTransaction,
  onExportCSV,
}) => {
  const [range, setRange] = useState<'week' | 'month' | 'all'>('week');
  const [typeFilter, setTypeFilter] = useState<'all' | 'expense' | 'savings' | 'income'>('all');
  const [query, setQuery] = useState('');

  const todayISO = toLocalDateISO(new Date());
  const weekStartISO = getStartOfWeekISO(new Date(), weekStartsOn);
  const monthStartISO = `${todayISO.slice(0, 7)}-01`;

  const rangeTransactions = useMemo(() => {
    return transactions.filter((tx) => {
      if (range === 'week') return tx.date >= weekStartISO && tx.date <= todayISO;
      if (range === 'month') return tx.date >= monthStartISO && tx.date <= todayISO;
      return true;
    });
  }, [transactions, range, weekStartISO, monthStartISO, todayISO]);

  const categoryTotals = useMemo(() => {
    const totals: Record<string, number> = {};
    for (const tx of rangeTransactions) {
      if (tx.type === 'expense') {
        totals[tx.category] = (totals[tx.category] ?? 0) + tx.amount;
      }
    }
    return EXPENSE_CATEGORIES.map((cat) => ({ category: cat, amount: totals[cat] ?? 0 }))
      .filter((item) => item.amount > 0)
      .sort((a, b) => b.amount - a.amount);
  }, [rangeTransactions]);

  const maxCategoryAmount = categoryTotals[0]?.amount ?? 1;
  const totalExpenses = categoryTotals.reduce((acc, c) => acc + c.amount, 0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rangeTransactions
      .filter((tx) => {
        if (typeFilter === 'expense' && tx.type !== 'expense') return false;
        if (typeFilter === 'income' && tx.type !== 'income') return false;
        if (
          typeFilter === 'savings' &&
          tx.type !== 'savings_deposit' &&
          tx.type !== 'savings_withdrawal'
        ) {
          return false;
        }
        if (!q) return true;
        return (
          (tx.note || '').toLowerCase().includes(q) ||
          tx.category.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (b.date !== a.date ? b.date.localeCompare(a.date) : b.createdAt - a.createdAt));
  }, [rangeTransactions, typeFilter, query]);

  const grouped = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    for (const tx of filtered) {
      const list = map.get(tx.date) ?? [];
      list.push(tx);
      map.set(tx.date, list);
    }
    return Array.from(map.entries());
  }, [filtered]);

  const rangeLabel =
    range === 'week' ? 'this week' : range === 'month' ? 'this month' : 'overall';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-3xl font-bold tracking-tight text-[#2E1B32] dark:text-[#F8F4E9]">
          History
        </h1>
        <button
          type="button"
          onClick={onExportCSV}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white px-3.5 text-xs font-semibold text-[#502D55] transition hover:bg-[#F1E5EA] dark:bg-[#2B1B30] dark:text-[#F6DBC0] dark:hover:bg-[#3A2440] soft-card cursor-pointer whitespace-nowrap"
        >
          <Download className="h-3.5 w-3.5" />
          Export CSV
        </button>
      </div>

      {/* Range selector */}
      <div className="grid max-w-sm grid-cols-3 gap-1 rounded-2xl bg-[#ECDFE5] p-1 dark:bg-[#34203A]">
        {(
          [
            { id: 'week', label: 'This week' },
            { id: 'month', label: 'This month' },
            { id: 'all', label: 'All time' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setRange(item.id)}
            className={`min-h-[38px] rounded-xl px-2 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
              range === item.id
                ? 'bg-white text-[#2E1B32] shadow-sm dark:bg-[#502D55] dark:text-white'
                : 'text-[#664668] hover:text-[#2E1B32] dark:text-[#C9ACB9] dark:hover:text-white'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Category breakdown */}
        <section className="h-fit rounded-[26px] bg-white p-5 dark:bg-[#2B1B30] soft-card lg:col-span-5">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-base font-bold text-[#2E1B32] dark:text-[#F8F4E9]">
              Spent {rangeLabel} by category
            </h2>
            <span className="text-sm font-bold text-[#502D55] tabular-nums dark:text-[#E3B8CE]">
              {formatMoney(totalExpenses, currency)}
            </span>
          </div>

          {categoryTotals.length === 0 ? (
            <p className="mt-4 text-sm text-[#725170] dark:text-[#CDB1BE]">
              No expenses recorded {rangeLabel}.
            </p>
          ) : (
            <div className="mt-4 space-y-3.5">
              {categoryTotals.map((item, idx) => {
                const widthPct = Math.max(8, (item.amount / maxCategoryAmount) * 100);
                const isPurple = idx % 2 === 0;
                return (
                  <div key={item.category} className="grid grid-cols-[84px_1fr_auto] items-center gap-3">
                    <span className="truncate text-sm font-medium text-[#4A2F4F] dark:text-[#EED8E1]">
                      {item.category}
                    </span>
                    <div className="h-3.5 w-full overflow-hidden rounded-full bg-[#F3E9EC] dark:bg-[#3A2440]">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          isPurple
                            ? 'bg-[#502D55] dark:bg-[#C47EA1]'
                            : 'bg-[#935073] dark:bg-[#935073]'
                        }`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                    <span className="min-w-[54px] text-right text-sm font-semibold text-[#2E1B32] tabular-nums dark:text-[#F8F4E9]">
                      {formatMoney(item.amount, currency)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Transaction list */}
        <section className="rounded-[26px] bg-white p-5 dark:bg-[#2B1B30] soft-card lg:col-span-7">
          {/* Search + Type filters */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#977794]" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search notes or category"
                className="min-h-[42px] w-full rounded-xl bg-[#F3E9EC] pr-3 pl-9 text-sm text-[#2E1B32] placeholder-[#977794] outline-none focus:ring-2 focus:ring-[#502D55] dark:bg-[#3A2440] dark:text-white dark:placeholder-[#A78A9C]"
              />
            </div>
            <div className="flex gap-1 overflow-x-auto">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'expense', label: 'Spent' },
                  { id: 'savings', label: 'Savings' },
                  { id: 'income', label: 'Added' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setTypeFilter(f.id)}
                  className={`min-h-[38px] shrink-0 rounded-xl px-3 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                    typeFilter === f.id
                      ? 'bg-[#502D55] text-white'
                      : 'bg-[#F3E9EC] text-[#664668] hover:bg-[#E6D5DD] dark:bg-[#3A2440] dark:text-[#D6BCC8]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          {grouped.length === 0 ? (
            <div className="flex flex-col items-center py-10 text-center">
              <CosmicBunny
                className="h-20 w-20"
                mood="sleepy"
                hat={bunny.hat}
                charm={bunny.charm}
                seat={bunny.seat}
                interactive
              />
              <p className="mt-2 text-sm text-[#725170] dark:text-[#CDB1BE]">
                No entries match your filter.
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-5">
              {grouped.map(([dateISO, items]) => (
                <div key={dateISO}>
                  <h3 className="text-xs font-semibold text-[#7A5878] dark:text-[#BD9FB0]">
                    {formatFriendlyDate(dateISO)}
                  </h3>
                  <ul className="mt-1 divide-y divide-[#EBDFE4] dark:divide-[#3D2643]">
                    {items.map((tx) => {
                      const isPositive = tx.type === 'income' || tx.type === 'savings_withdrawal';
                      const typeLabel =
                        tx.type === 'savings_deposit'
                          ? 'Locked savings'
                          : tx.type === 'savings_withdrawal'
                          ? 'From vault'
                          : tx.type === 'income'
                          ? 'Allowance'
                          : tx.category;
                      return (
                        <li
                          key={tx.id}
                          className="flex min-h-[54px] items-center justify-between gap-3 py-2"
                        >
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-medium text-[#2E1B32] dark:text-[#F8F4E9]">
                              {tx.note || tx.category}
                            </p>
                            <p className="text-xs text-[#7A5878] dark:text-[#BD9FB0]">{typeLabel}</p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`text-sm font-semibold tabular-nums ${
                                isPositive
                                  ? 'text-[#502D55] dark:text-[#F6DBC0]'
                                  : 'text-[#2E1B32] dark:text-[#F8F4E9]'
                              }`}
                            >
                              {formatMoney(isPositive ? tx.amount : -tx.amount, currency, {
                                signed: true,
                              })}
                            </span>
                            <button
                              type="button"
                              onClick={() => onDeleteTransaction(tx.id)}
                              aria-label={`Delete ${tx.note || tx.category}`}
                              className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-[#A98AA5] transition hover:bg-[#F3D9E1] hover:text-[#8B2F4B] dark:hover:bg-[#431E2D] dark:hover:text-[#F2B6C7] cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
