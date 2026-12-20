import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Calculator, Check, Lock, Pencil, Plus, ScanBarcode } from 'lucide-react';
import type { SavingsChallenge, SavingsGoal, StarhopState, TabId } from '../types';
import {
  addDaysISO,
  computeChallengeSaved,
  computeChallengeTotal,
  computeStepAmount,
  formatFriendlyDate,
  formatMoney,
  getDaysRemainingInWeek,
  getFrequencyUnit,
  getNextIncompleteIndex,
  getStartOfWeekISO,
  toLocalDateISO,
} from '../lib/format';
import { computeStardust, getBunnyLine } from '../lib/bunny';
import { CosmicBunny, StarSpark } from './CosmicBunny';

interface HomeViewProps {
  state: StarhopState;
  onNavigate: (tab: TabId, focusChallengeId?: string) => void;
  onOpenCheck: (mode: 'calc' | 'scan') => void;
  onOpenBunnyRoom: () => void;
  onPetBunny: () => void;
  onUpdateAllowance: (amount: number) => void;
  onToggleChallengeStep: (challengeId: string, stepIndex: number) => void;
}

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const HomeView: React.FC<HomeViewProps> = ({
  state,
  onNavigate,
  onOpenCheck,
  onOpenBunnyRoom,
  onPetBunny,
  onUpdateAllowance,
  onToggleChallengeStep,
}) => {
  const { settings, transactions, goals, challenges, bunny } = state;
  const [now, setNow] = useState(() => new Date());
  const [editingAllowance, setEditingAllowance] = useState(false);
  const [allowanceDraft, setAllowanceDraft] = useState(String(settings.weeklyAllowance));
  const [bunnyBubble, setBunnyBubble] = useState('');
  const stardust = useMemo(() => computeStardust(state), [state]);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const todayISO = toLocalDateISO(now);
  const liveDateLabel = now.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
  const weekStartISO = getStartOfWeekISO(now, settings.weekStartsOn);
  const daysLeft = getDaysRemainingInWeek(now, settings.weekStartsOn);

  const metrics = useMemo(() => {
    const thisWeekTx = transactions.filter((t) => t.date >= weekStartISO && t.date <= todayISO);
    const spentThisWeek = thisWeekTx
      .filter((t) => t.type === 'expense' || t.type === 'savings_deposit')
      .reduce((acc, t) => acc + t.amount, 0);
    const bonusThisWeek = thisWeekTx
      .filter((t) => t.type === 'income')
      .reduce((acc, t) => acc + t.amount, 0);

    const totalBudget = settings.weeklyAllowance + bonusThisWeek;
    const remaining = Math.max(0, totalBudget - spentThisWeek);
    const overspent = Math.max(0, spentThisWeek - totalBudget);
    const safeToday = Math.floor(remaining / daysLeft);
    const dailyCap = totalBudget / 7;
    const spentPercent = totalBudget > 0 ? Math.min(100, (spentThisWeek / totalBudget) * 100) : 0;

    // Total locked savings across goals
    const lockedTotal = goals.reduce((acc, g) => acc + g.saved, 0);

    // Build 7-day weekly constellation tracker
    const weekDays = Array.from({ length: 7 }, (_, i) => {
      const iso = addDaysISO(weekStartISO, i);
      const daySpent = transactions
        .filter((t) => t.date === iso && t.type === 'expense')
        .reduce((acc, t) => acc + t.amount, 0);
      const isFuture = iso > todayISO;
      const isToday = iso === todayISO;
      const [y, m, d] = iso.split('-').map(Number);
      const dt = new Date(y, m - 1, d);
      const weekday = dt.getDay();
      const shortDate = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      const underLimit = !isFuture && totalBudget > 0 && daySpent <= dailyCap;
      return {
        iso,
        label: DAY_LABELS[weekday],
        dayNum: d,
        shortDate,
        daySpent,
        isFuture,
        isToday,
        underLimit,
      };
    });

    const earnedStars = weekDays.filter((d) => d.underLimit).length;

    return {
      spentThisWeek,
      bonusThisWeek,
      totalBudget,
      remaining,
      overspent,
      safeToday,
      dailyCap,
      spentPercent,
      lockedTotal,
      weekDays,
      earnedStars,
    };
  }, [transactions, goals, settings.weeklyAllowance, weekStartISO, todayISO, daysLeft]);

  const recentTx = useMemo(
    () =>
      [...transactions]
        .sort((a, b) => (b.date !== a.date ? b.date.localeCompare(a.date) : b.createdAt - a.createdAt))
        .slice(0, 5),
    [transactions]
  );

  const featuredChallenge: SavingsChallenge | undefined = useMemo(() => {
    if (challenges.length === 0) return undefined;
    return (
      challenges.find((c) => getNextIncompleteIndex(c) !== -1 && c.frequency === 'weekly') ||
      challenges.find((c) => getNextIncompleteIndex(c) !== -1) ||
      challenges[0]
    );
  }, [challenges]);

  const nextStepIdx = featuredChallenge ? getNextIncompleteIndex(featuredChallenge) : -1;
  const featuredNextAmount =
    featuredChallenge && nextStepIdx !== -1
      ? computeStepAmount(
          featuredChallenge.startAmount,
          featuredChallenge.stepAmount,
          featuredChallenge.direction,
          nextStepIdx
        )
      : 0;
  const featuredSaved = featuredChallenge ? computeChallengeSaved(featuredChallenge) : 0;
  const featuredTotal = featuredChallenge ? computeChallengeTotal(featuredChallenge) : 0;
  const featuredPct = featuredTotal > 0 ? Math.min(100, (featuredSaved / featuredTotal) * 100) : 0;

  const topGoal: SavingsGoal | undefined = goals[0];

  const handleSaveAllowance = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(allowanceDraft);
    if (!Number.isNaN(num) && num >= 0) {
      onUpdateAllowance(Math.round(num * 100) / 100);
    }
    setEditingAllowance(false);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-end justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-[#725170] dark:text-[#CDB1BE]">{liveDateLabel}</p>
          <h1 className="text-3xl font-bold tracking-tight text-[#2E1B32] dark:text-[#F8F4E9]">
            Your money
          </h1>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenBunnyRoom}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#F6DBC0] px-3 py-2 text-xs font-semibold text-[#502D55] transition hover:bg-[#EFCDA9] dark:bg-[#43283B] dark:text-[#F6DBC0] soft-card whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
          >
            <StarSpark className="h-3.5 w-3.5 text-[#935073] dark:text-[#F6DBC0]" />
            {bunny.name} · {stardust.available}
          </button>
          <button
            type="button"
            onClick={() => {
              setAllowanceDraft(String(settings.weeklyAllowance));
              setEditingAllowance((v) => !v);
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-white/80 px-3 py-2 text-xs font-semibold text-[#502D55] transition hover:bg-white dark:bg-[#34203A] dark:text-[#F6DBC0] dark:hover:bg-[#3D2643] soft-card whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Pencil className="h-3.5 w-3.5" />
            Allowance
          </button>
        </div>
      </div>

      {editingAllowance && (
        <form
          onSubmit={handleSaveAllowance}
          className="animate-gentle-pop flex flex-wrap items-center gap-3 rounded-2xl bg-white p-4 dark:bg-[#2B1B30] soft-card"
        >
          <label htmlFor="allowance-input" className="text-sm font-medium text-[#533557] dark:text-[#DFC6D1]">
            Weekly allowance
          </label>
          <input
            id="allowance-input"
            type="number"
            min="0"
            step="10"
            value={allowanceDraft}
            onChange={(e) => setAllowanceDraft(e.target.value)}
            className="min-h-[44px] w-32 rounded-xl bg-[#F1E5EA] px-3 text-base font-semibold text-[#2E1B32] tabular-nums outline-none focus:ring-2 focus:ring-[#502D55] dark:bg-[#3B2541] dark:text-white"
          />
          <button
            type="submit"
            className="min-h-[44px] rounded-xl bg-[#502D55] px-4 text-sm font-semibold text-white transition hover:bg-[#3F2243] cursor-pointer whitespace-nowrap"
          >
            Save
          </button>
          <button
            type="button"
            onClick={() => setEditingAllowance(false)}
            className="min-h-[44px] rounded-xl px-3 text-sm font-medium text-[#725170] hover:bg-[#F1E5EA] dark:text-[#CDB1BE] dark:hover:bg-[#3B2541] cursor-pointer"
          >
            Cancel
          </button>
        </form>
      )}

      {/* Main 2-column responsive grid on desktop */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left column: Hero + Locked savings + Constellation */}
        <div className="space-y-4 lg:col-span-7">
          {/* Primary Safe to spend hero card */}
          <section className="relative overflow-hidden rounded-[26px] bg-gradient-to-br from-[#502D55] via-[#502D55] to-[#935073] p-6 text-white hero-card-shadow">
            {/* Soft background stars */}
            <span className="pointer-events-none absolute top-5 right-32 text-white/40">
              <StarSpark className="h-3.5 w-3.5" />
            </span>
            <span className="pointer-events-none absolute bottom-6 right-28 text-[#F6DBC0]/45">
              <StarSpark className="h-3 w-3" />
            </span>

            <div className="relative z-10 flex items-start justify-between gap-3">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium text-white/85">Safe to spend today</p>
                <p className="mt-1 font-display text-5xl font-bold tracking-tight tabular-nums sm:text-6xl">
                  {formatMoney(metrics.safeToday, settings.currency)}
                </p>
                {metrics.overspent > 0 && (
                  <p className="mt-1.5 text-xs font-medium text-[#F6DBC0]">
                    Over weekly pace by {formatMoney(metrics.overspent, settings.currency)}
                  </p>
                )}
              </div>
              <div className="flex flex-col items-end shrink-0">
                <CosmicBunny
                  className="-mr-2 -mt-2 h-24 w-24 shrink-0 sm:h-28 sm:w-28"
                  hat={bunny.hat}
                  charm={bunny.charm}
                  seat={bunny.seat}
                  mood={metrics.overspent > 0 ? 'sleepy' : metrics.earnedStars >= 3 ? 'cheer' : 'happy'}
                  interactive
                  label={`Pet ${bunny.name}`}
                  onPet={() => {
                    onPetBunny();
                    setBunnyBubble(getBunnyLine(bunny.name, 'pet'));
                    window.setTimeout(() => setBunnyBubble(''), 3200);
                  }}
                />
              </div>
            </div>
            {bunnyBubble && (
              <p className="animate-gentle-pop relative z-10 mt-1 text-xs font-semibold text-[#F6DBC0]">
                {bunny.name}: &ldquo;{bunnyBubble}&rdquo;
              </p>
            )}

            <div className="relative z-10 mt-5">
              <div
                className="h-2.5 w-full overflow-hidden rounded-full bg-white/25"
                role="progressbar"
                aria-valuenow={Math.round(metrics.spentPercent)}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Weekly allowance used"
              >
                <div
                  className="h-full rounded-full bg-[#F6DBC0] transition-all duration-300"
                  style={{ width: `${Math.max(4, metrics.spentPercent)}%` }}
                />
              </div>
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-sm text-white/90 tabular-nums">
                <span>
                  {formatMoney(metrics.remaining, settings.currency)} left of{' '}
                  {formatMoney(metrics.totalBudget, settings.currency)} weekly allowance
                </span>
                <span className="text-xs text-white/75">
                  {daysLeft} {daysLeft === 1 ? 'day' : 'days'} left
                </span>
              </div>
            </div>
          </section>

          {/* Locked savings mint card */}
          <button
            type="button"
            onClick={() => onNavigate('goals')}
            className="group flex w-full items-center justify-between gap-4 rounded-[24px] bg-[#F6DBC0] p-5 text-left transition hover:bg-[#F6DBC0] dark:bg-[#382232] dark:hover:bg-[#472A3E] soft-card cursor-pointer"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-sm font-semibold text-[#502D55] dark:text-[#F6DBC0]">
                <Lock className="h-4 w-4 shrink-0" />
                <span>Locked savings</span>
              </div>
              <p className="mt-1 font-display text-4xl font-bold tracking-tight text-[#3D1F42] tabular-nums dark:text-[#F8F4E9]">
                {formatMoney(metrics.lockedTotal, settings.currency)}
              </p>
              <p className="mt-1 text-sm text-[#6C3E5F] dark:text-[#EBC9AC]">
                Kept apart from your spending money
                {topGoal ? ` · ${topGoal.name} at ${Math.min(100, Math.round((topGoal.saved / Math.max(1, topGoal.target)) * 100))}%` : ''}
              </p>
            </div>
            <ArrowRight className="h-5 w-5 shrink-0 text-[#502D55] transition-transform group-hover:translate-x-1 dark:text-[#F6DBC0]" />
          </button>

          {/* Weekly Star Constellation (under-budget days) */}
          <section className="rounded-[24px] bg-white p-5 dark:bg-[#2B1B30] soft-card">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="text-base font-semibold text-[#2E1B32] dark:text-[#F8F4E9]">
                Weekly constellation
              </h2>
              <span className="text-xs font-medium text-[#725170] tabular-nums dark:text-[#CDB1BE]">
                {metrics.weekDays[0]?.shortDate} – {metrics.weekDays[6]?.shortDate} · {metrics.earnedStars}/7
              </span>
            </div>
            <div className="relative mt-4 grid grid-cols-7 gap-1.5 sm:gap-2">
              {/* subtle connecting constellation line */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-[19px] right-6 left-6 h-px bg-[#E6D5DD] dark:bg-[#482D4F]"
              />
              {metrics.weekDays.map((day) => (
                <div key={day.iso} className="relative flex flex-col items-center gap-1">
                  <div
                    className={`relative flex h-10 w-10 items-center justify-center rounded-full text-xs font-bold tabular-nums transition ${
                      day.underLimit
                        ? 'bg-[#F6DBC0] text-[#502D55] dark:bg-[#43283B] dark:text-[#F6DBC0]'
                        : day.isToday
                        ? 'bg-[#EFE3E8] text-[#502D55] ring-2 ring-[#502D55] dark:bg-[#412948] dark:text-[#F6DBC0]'
                        : day.isFuture
                        ? 'bg-[#F4ECE4] text-[#977794] dark:bg-[#36223C] dark:text-[#9C8193]'
                        : 'bg-[#F3D9E1] text-[#8B2F4B] dark:bg-[#431E2D] dark:text-[#F2B6C7]'
                    }`}
                    title={`${day.shortDate}: ${formatMoney(day.daySpent, settings.currency)} spent`}
                  >
                    <span>{day.dayNum}</span>
                    {day.underLimit && (
                      <StarSpark className="absolute -top-1 -right-0.5 h-3.5 w-3.5 text-[#935073] dark:text-[#F6DBC0]" />
                    )}
                  </div>
                  <span
                    className={`text-[11px] font-medium whitespace-nowrap ${
                      day.isToday
                        ? 'font-bold text-[#502D55] dark:text-[#F6DBC0]'
                        : 'text-[#7A5878] dark:text-[#BD9FB0]'
                    }`}
                  >
                    {day.isToday ? 'Today' : day.label}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Right column: Active challenge quick check-in + Recent activity + CTA */}
        <div className="space-y-4 lg:col-span-5">
          {featuredChallenge && (
            <section className="rounded-[24px] bg-white p-5 dark:bg-[#2B1B30] soft-card">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#725170] dark:text-[#CDB1BE]">
                    {featuredChallenge.name}
                    {nextStepIdx !== -1 &&
                      ` · ${getFrequencyUnit(featuredChallenge.frequency).charAt(0).toUpperCase() + getFrequencyUnit(featuredChallenge.frequency).slice(1)} ${nextStepIdx + 1} of ${featuredChallenge.periods}`}
                  </p>
                  <h2 className="mt-1 text-xl font-bold tracking-tight text-[#2E1B32] tabular-nums dark:text-[#F8F4E9]">
                    {nextStepIdx !== -1
                      ? `Save ${formatMoney(featuredNextAmount, settings.currency)}`
                      : 'Challenge complete!'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('challenges', featuredChallenge.id)}
                  className="min-h-[36px] rounded-xl px-2.5 text-xs font-semibold text-[#502D55] transition hover:bg-[#F1E5EA] dark:text-[#E8C3D4] dark:hover:bg-[#3B2541] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Open
                </button>
              </div>

              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#EFE3E8] dark:bg-[#3D2643]">
                <div
                  className="h-full rounded-full bg-[#935073] transition-all duration-300 dark:bg-[#D493B2]"
                  style={{ width: `${Math.max(featuredSaved > 0 ? 4 : 0, featuredPct)}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-[#725170] tabular-nums dark:text-[#CDB1BE]">
                {formatMoney(featuredSaved, settings.currency)} saved of{' '}
                {formatMoney(featuredTotal, settings.currency)}
              </p>

              {nextStepIdx !== -1 && (
                <button
                  type="button"
                  onClick={() => onToggleChallengeStep(featuredChallenge.id, nextStepIdx)}
                  className="mt-4 flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F6DBC0] px-4 text-sm font-semibold text-[#502D55] transition hover:bg-[#EFCDA9] active:scale-[0.98] dark:bg-[#43283B] dark:text-[#F6DBC0] dark:hover:bg-[#4F2E44] cursor-pointer"
                >
                  <Check className="h-4 w-4" />
                  Mark {getFrequencyUnit(featuredChallenge.frequency)} {nextStepIdx + 1} as saved
                </button>
              )}
            </section>
          )}

          {/* Recent activity */}
          <section className="rounded-[24px] bg-white p-5 dark:bg-[#2B1B30] soft-card">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#2E1B32] dark:text-[#F8F4E9]">Recent</h2>
              <button
                type="button"
                onClick={() => onNavigate('history')}
                className="min-h-[36px] rounded-lg px-2 text-xs font-semibold text-[#502D55] transition hover:bg-[#F1E5EA] dark:text-[#E8C3D4] dark:hover:bg-[#3B2541] whitespace-nowrap cursor-pointer"
              >
                See all
              </button>
            </div>

            {recentTx.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm text-[#725170] dark:text-[#CDB1BE]">
                  No activity yet. Add your first expense or allowance below.
                </p>
              </div>
            ) : (
              <ul className="mt-2 divide-y divide-[#EBDFE4] dark:divide-[#3D2643]">
                {recentTx.map((tx) => {
                  const isPositive = tx.type === 'income' || tx.type === 'savings_withdrawal';
                  return (
                    <li
                      key={tx.id}
                      className="flex min-h-[54px] items-center justify-between gap-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[#2E1B32] dark:text-[#F8F4E9]">
                          {tx.note || tx.category}
                        </p>
                        <p className="text-xs text-[#7A5878] dark:text-[#BD9FB0]">
                          {tx.category} · {formatFriendlyDate(tx.date)}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 text-sm font-semibold tabular-nums ${
                          isPositive
                            ? 'text-[#502D55] dark:text-[#F6DBC0]'
                            : 'text-[#2E1B32] dark:text-[#F8F4E9]'
                        }`}
                      >
                        {formatMoney(isPositive ? tx.amount : -tx.amount, settings.currency, {
                          signed: true,
                        })}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Spend Check & Scanner shortcut row */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onOpenCheck('calc')}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-white px-3 text-sm font-semibold text-[#502D55] transition hover:bg-[#F1E5EA] active:scale-[0.98] dark:bg-[#2B1B30] dark:text-[#F6DBC0] soft-card cursor-pointer whitespace-nowrap"
            >
              <Calculator className="h-4 w-4 shrink-0" />
              Check spend
            </button>
            <button
              type="button"
              onClick={() => onOpenCheck('scan')}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[#F6DBC0] px-3 text-sm font-semibold text-[#502D55] transition hover:bg-[#EFCDA9] active:scale-[0.98] dark:bg-[#43283B] dark:text-[#F6DBC0] soft-card cursor-pointer whitespace-nowrap"
            >
              <ScanBarcode className="h-4 w-4 shrink-0" />
              Scan price
            </button>
          </div>

          {/* Primary Add Expense CTA */}
          <button
            type="button"
            onClick={() => onNavigate('add')}
            className="flex min-h-[54px] w-full items-center justify-center gap-2 rounded-2xl bg-[#502D55] px-5 text-base font-semibold text-white transition hover:bg-[#3F2243] active:scale-[0.98] hero-card-shadow cursor-pointer"
          >
            <Plus className="h-5 w-5" />
            Add expense
          </button>
        </div>
      </div>
    </div>
  );
};
