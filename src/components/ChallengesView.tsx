import React, { useMemo, useState } from 'react';
import { ArrowLeft, Check, ChevronRight, Lock, Plus, Trash2 } from 'lucide-react';
import type {
  BunnyState,
  ChallengeDirection,
  ChallengeFrequency,
  CurrencyCode,
  SavingsChallenge,
  SavingsGoal,
} from '../types';
import {
  computeChallengeSaved,
  computeChallengeSchedule,
  computeChallengeTotal,
  computeStepAmount,
  describeChallengeFormula,
  formatMoney,
  getFrequencyUnit,
  getNextIncompleteIndex,
  toLocalDateISO,
} from '../lib/format';
import { CosmicBunny, StarSpark } from './CosmicBunny';

interface ChallengesViewProps {
  challenges: SavingsChallenge[];
  goals: SavingsGoal[];
  currency: CurrencyCode;
  bunny: BunnyState;
  initialChallengeId?: string | null;
  onClearInitialId?: () => void;
  onToggleStep: (challengeId: string, stepIndex: number) => void;
  onCreateChallenge: (challenge: Omit<SavingsChallenge, 'id' | 'completedIndices' | 'createdAt'>) => string;
  onDeleteChallenge: (challengeId: string) => void;
  onUpdateChallengeMeta: (
    challengeId: string,
    updates: Partial<Pick<SavingsChallenge, 'deductFromAllowance' | 'linkedGoalId'>>
  ) => void;
}

type SubView = 'hub' | 'detail' | 'new';

const PAGE_SIZE = 12;

export const ChallengesView: React.FC<ChallengesViewProps> = ({
  challenges,
  goals,
  currency,
  bunny,
  initialChallengeId,
  onClearInitialId,
  onToggleStep,
  onCreateChallenge,
  onDeleteChallenge,
  onUpdateChallengeMeta,
}) => {
  const [subView, setSubView] = useState<SubView>(initialChallengeId ? 'detail' : 'hub');
  const [selectedId, setSelectedId] = useState<string | null>(
    initialChallengeId ?? challenges[0]?.id ?? null
  );
  const [page, setPage] = useState(0);

  // Builder form state
  const [name, setName] = useState('Reverse 52-week');
  const [frequency, setFrequency] = useState<ChallengeFrequency>('weekly');
  const [startAmount, setStartAmount] = useState('520');
  const [stepAmount, setStepAmount] = useState('10');
  const [direction, setDirection] = useState<ChallengeDirection>('down');
  const [periods, setPeriods] = useState('52');
  const [startDate, setStartDate] = useState(toLocalDateISO(new Date()));
  const [deductFromAllowance, setDeductFromAllowance] = useState(true);
  const [linkedGoalId, setLinkedGoalId] = useState<string>(goals[0]?.id ?? '');
  const [formError, setFormError] = useState('');

  React.useEffect(() => {
    if (initialChallengeId) {
      setSelectedId(initialChallengeId);
      setPage(0);
      setSubView('detail');
      onClearInitialId?.();
    }
  }, [initialChallengeId, onClearInitialId]);

  const activeChallenge = useMemo(
    () => challenges.find((c) => c.id === selectedId) ?? challenges[0],
    [challenges, selectedId]
  );

  const openBuilderWithTemplate = (template: 'daily' | 'weekly_up' | 'weekly_down' | 'monthly') => {
    setFormError('');
    if (template === 'daily') {
      setName('Daily coin hop');
      setFrequency('daily');
      setStartAmount('20');
      setStepAmount('0');
      setDirection('same');
      setPeriods('30');
    } else if (template === 'weekly_up') {
      setName('Classic 52-week');
      setFrequency('weekly');
      setStartAmount('10');
      setStepAmount('10');
      setDirection('up');
      setPeriods('52');
    } else if (template === 'monthly') {
      setName('Monthly star jar');
      setFrequency('monthly');
      setStartAmount('500');
      setStepAmount('50');
      setDirection('up');
      setPeriods('12');
    } else {
      setName('Reverse 52-week');
      setFrequency('weekly');
      setStartAmount('520');
      setStepAmount('10');
      setDirection('down');
      setPeriods('52');
    }
    setStartDate(toLocalDateISO(new Date()));
    setDeductFromAllowance(true);
    setLinkedGoalId(goals[0]?.id ?? '');
    setSubView('new');
  };

  // Builder preview math
  const parsedStart = Math.max(0, Number(startAmount) || 0);
  const parsedStep = Math.max(0, Number(stepAmount) || 0);
  const parsedPeriods = Math.max(1, Math.min(365, Math.floor(Number(periods) || 1)));
  const previewTotal = computeChallengeTotal({
    startAmount: parsedStart,
    stepAmount: parsedStep,
    direction,
    periods: parsedPeriods,
  });
  const previewFormula = describeChallengeFormula(
    parsedStart,
    parsedStep,
    direction,
    parsedPeriods,
    frequency,
    currency
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError('Give your challenge a name.');
      return;
    }
    if (parsedStart <= 0 && direction !== 'up') {
      setFormError('Starting amount must be greater than 0.');
      return;
    }
    if (parsedPeriods < 1 || parsedPeriods > 365) {
      setFormError('Choose between 1 and 365 periods.');
      return;
    }
    const newId = onCreateChallenge({
      name: name.trim(),
      frequency,
      startAmount: parsedStart,
      stepAmount: direction === 'same' ? 0 : parsedStep,
      direction,
      periods: parsedPeriods,
      startDate: startDate || toLocalDateISO(new Date()),
      deductFromAllowance,
      linkedGoalId: linkedGoalId || undefined,
    });
    setSelectedId(newId);
    setPage(0);
    setSubView('detail');
  };

  // ---------------- SUBVIEW: NEW CHALLENGE BUILDER ----------------
  if (subView === 'new') {
    const unitPlural = getFrequencyUnit(frequency, true);
    const unitPluralCap = unitPlural.charAt(0).toUpperCase() + unitPlural.slice(1);

    return (
      <form onSubmit={handleCreate} className="mx-auto max-w-xl space-y-5">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-3xl font-bold tracking-tight text-[#2E1B32] dark:text-[#F8F4E9]">
            New challenge
          </h1>
          <button
            type="button"
            onClick={() => setSubView('hub')}
            className="min-h-[44px] rounded-xl px-3 text-sm font-medium text-[#725170] transition hover:bg-white/70 dark:text-[#CDB1BE] dark:hover:bg-[#34203A] cursor-pointer"
          >
            Close
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label htmlFor="ch-name" className="mb-1.5 block text-sm font-semibold text-[#4A2F4F] dark:text-[#D5CDEA]">
              Name
            </label>
            <input
              id="ch-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setFormError('');
              }}
              placeholder="e.g. Reverse 52-week"
              className="min-h-[48px] w-full rounded-2xl bg-white px-4 text-sm font-medium text-[#2E1B32] outline-none focus:ring-2 focus:ring-[#502D55] dark:bg-[#2B1B30] dark:text-[#F8F4E9] soft-card"
            />
          </div>

          <div>
            <span className="mb-1.5 block text-sm font-semibold text-[#4A2F4F] dark:text-[#D5CDEA]">
              Repeats
            </span>
            <div className="grid grid-cols-3 gap-1 rounded-2xl bg-[#ECDFE5] p-1 dark:bg-[#34203A]">
              {(['daily', 'weekly', 'monthly'] as ChallengeFrequency[]).map((freq) => (
                <button
                  key={freq}
                  type="button"
                  onClick={() => setFrequency(freq)}
                  className={`min-h-[42px] rounded-xl text-sm font-semibold capitalize transition cursor-pointer ${
                    frequency === freq
                      ? 'bg-[#502D55] text-white shadow-sm'
                      : 'text-[#664668] hover:text-[#2E1B32] dark:text-[#C9ACB9] dark:hover:text-white'
                  }`}
                >
                  {freq}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="ch-start" className="mb-1.5 block text-sm font-semibold text-[#4A2F4F] dark:text-[#D5CDEA]">
                Starting amount
              </label>
              <input
                id="ch-start"
                type="number"
                min="0"
                step="1"
                value={startAmount}
                onChange={(e) => setStartAmount(e.target.value)}
                className="min-h-[48px] w-full rounded-2xl bg-white px-4 text-base font-semibold text-[#2E1B32] tabular-nums outline-none focus:ring-2 focus:ring-[#502D55] dark:bg-[#2B1B30] dark:text-[#F8F4E9] soft-card"
              />
            </div>
            <div>
              <label htmlFor="ch-step" className="mb-1.5 block text-sm font-semibold text-[#4A2F4F] dark:text-[#D5CDEA]">
                Change each time
              </label>
              <input
                id="ch-step"
                type="number"
                min="0"
                step="1"
                disabled={direction === 'same'}
                value={direction === 'same' ? '0' : stepAmount}
                onChange={(e) => setStepAmount(e.target.value)}
                className="min-h-[48px] w-full rounded-2xl bg-white px-4 text-base font-semibold text-[#2E1B32] tabular-nums outline-none focus:ring-2 focus:ring-[#502D55] disabled:opacity-50 dark:bg-[#2B1B30] dark:text-[#F8F4E9] soft-card"
              />
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-sm font-semibold text-[#4A2F4F] dark:text-[#D5CDEA]">
              Direction
            </span>
            <div className="grid grid-cols-3 gap-1 rounded-2xl bg-[#ECDFE5] p-1 dark:bg-[#34203A]">
              {(
                [
                  { id: 'down', label: 'Goes down' },
                  { id: 'up', label: 'Goes up' },
                  { id: 'same', label: 'Same' },
                ] as const
              ).map((dir) => (
                <button
                  key={dir.id}
                  type="button"
                  onClick={() => setDirection(dir.id)}
                  className={`min-h-[42px] rounded-xl px-2 text-sm font-semibold transition whitespace-nowrap cursor-pointer ${
                    direction === dir.id
                      ? 'bg-[#502D55] text-white shadow-sm'
                      : 'text-[#664668] hover:text-[#2E1B32] dark:text-[#C9ACB9] dark:hover:text-white'
                  }`}
                >
                  {dir.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="ch-periods" className="mb-1.5 block text-sm font-semibold text-[#4A2F4F] dark:text-[#D5CDEA]">
                Number of {unitPluralCap.toLowerCase()}
              </label>
              <input
                id="ch-periods"
                type="number"
                min="1"
                max="365"
                value={periods}
                onChange={(e) => setPeriods(e.target.value)}
                className="min-h-[48px] w-full rounded-2xl bg-white px-4 text-base font-semibold text-[#2E1B32] tabular-nums outline-none focus:ring-2 focus:ring-[#502D55] dark:bg-[#2B1B30] dark:text-[#F8F4E9] soft-card"
              />
            </div>
            <div>
              <label htmlFor="ch-date" className="mb-1.5 block text-sm font-semibold text-[#4A2F4F] dark:text-[#D5CDEA]">
                Start date
              </label>
              <input
                id="ch-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="min-h-[48px] w-full rounded-2xl bg-white px-3 text-sm font-medium text-[#2E1B32] outline-none focus:ring-2 focus:ring-[#502D55] dark:bg-[#2B1B30] dark:text-[#F8F4E9] soft-card"
              />
            </div>
          </div>

          {/* Link to goal + allowance toggle */}
          <div className="space-y-3 rounded-2xl bg-white p-4 dark:bg-[#2B1B30] soft-card">
            {goals.length > 0 && (
              <div className="flex items-center justify-between gap-3">
                <label htmlFor="ch-goal" className="text-sm font-medium text-[#4A2F4F] dark:text-[#D5CDEA]">
                  Link to savings goal
                </label>
                <select
                  id="ch-goal"
                  value={linkedGoalId}
                  onChange={(e) => setLinkedGoalId(e.target.value)}
                  className="min-h-[40px] rounded-xl bg-[#F1E5EA] px-3 text-sm font-medium text-[#2E1B32] outline-none dark:bg-[#3B2541] dark:text-white"
                >
                  <option value="">None (standalone)</option>
                  {goals.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <label className="flex min-h-[40px] cursor-pointer items-center justify-between gap-3">
              <span className="text-sm font-medium text-[#4A2F4F] dark:text-[#D5CDEA]">
                Deduct saved steps from spending money
              </span>
              <input
                type="checkbox"
                checked={deductFromAllowance}
                onChange={(e) => setDeductFromAllowance(e.target.checked)}
                className="h-5 w-5 accent-[#502D55]"
              />
            </label>
          </div>

          {/* Live Mint Preview Card */}
          <section className="rounded-[24px] bg-[#F6DBC0] p-5 dark:bg-[#382232] soft-card">
            <p className="text-sm font-semibold text-[#502D55] dark:text-[#F6DBC0]">Preview</p>
            <p className="mt-1 text-sm text-[#6C3E5F] dark:text-[#F6DBC0]">{previewFormula}</p>
            <p className="mt-2 font-display text-3xl font-bold text-[#3D1F42] tabular-nums dark:text-[#F8F4E9]">
              Total: {formatMoney(previewTotal, currency)}
            </p>
          </section>

          {formError && (
            <p className="text-sm font-medium text-[#9A3453] dark:text-[#F2B6C7]">{formError}</p>
          )}
        </div>

        <button
          type="submit"
          className="flex min-h-[54px] w-full items-center justify-center rounded-2xl bg-[#502D55] px-6 text-base font-semibold text-white transition hover:bg-[#3F2243] active:scale-[0.98] hero-card-shadow cursor-pointer"
        >
          Create challenge
        </button>
      </form>
    );
  }

  // ---------------- SUBVIEW: CHALLENGE DETAIL (Reverse 52-week grid) ----------------
  if (subView === 'detail' && activeChallenge) {
    const schedule = computeChallengeSchedule(activeChallenge);
    const completedSet = new Set(activeChallenge.completedIndices);
    const saved = computeChallengeSaved(activeChallenge);
    const total = computeChallengeTotal(activeChallenge);
    const pct = total > 0 ? Math.min(100, (saved / total) * 100) : 0;
    const nextIdx = getNextIncompleteIndex(activeChallenge);
    const unit = getFrequencyUnit(activeChallenge.frequency);
    const unitCap = unit.charAt(0).toUpperCase() + unit.slice(1);
    const unitShort = activeChallenge.frequency === 'daily' ? 'Day' : activeChallenge.frequency === 'monthly' ? 'Mo' : 'Wk';

    const totalPages = Math.max(1, Math.ceil(schedule.length / PAGE_SIZE));
    const safePage = Math.min(page, totalPages - 1);
    const startIdx = safePage * PAGE_SIZE;
    const pageItems = schedule.slice(startIdx, startIdx + PAGE_SIZE);
    const linkedGoal = goals.find((g) => g.id === activeChallenge.linkedGoalId);

    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setSubView('hub')}
              aria-label="Back to challenges"
              className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl bg-white text-[#2E1B32] transition hover:bg-[#F1E5EA] dark:bg-[#2B1B30] dark:text-[#F8F4E9] dark:hover:bg-[#3A2440] soft-card cursor-pointer"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <h1 className="truncate text-2xl font-bold tracking-tight text-[#2E1B32] sm:text-3xl dark:text-[#F8F4E9]">
              {activeChallenge.name}
            </h1>
          </div>
          <button
            type="button"
            onClick={() => {
              onDeleteChallenge(activeChallenge.id);
              setSubView('hub');
            }}
            aria-label={`Delete ${activeChallenge.name}`}
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[#92728F] transition hover:bg-[#F3D9E1] hover:text-[#8B2F4B] dark:hover:bg-[#431E2D] dark:hover:text-[#F2B6C7] cursor-pointer"
          >
            <Trash2 className="h-4.5 w-4.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Hero column */}
          <div className="space-y-4 lg:col-span-5">
            <section className="relative overflow-hidden rounded-[26px] bg-gradient-to-br from-[#502D55] via-[#502D55] to-[#935073] p-6 text-white hero-card-shadow">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-medium text-white/85">
                    {nextIdx !== -1
                      ? `${unitCap} ${nextIdx + 1} of ${activeChallenge.periods}`
                      : `All ${activeChallenge.periods} completed`}
                  </p>
                  <h2 className="mt-1 font-display text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
                    {nextIdx !== -1
                      ? `Save ${formatMoney(schedule[nextIdx], currency)} this ${unit}`
                      : 'Constellation complete!'}
                  </h2>
                </div>
                {nextIdx === -1 && (
                  <CosmicBunny
                    mood="cheer"
                    hat={bunny.hat}
                    charm={bunny.charm}
                    seat={bunny.seat}
                    interactive
                    className="h-20 w-20 shrink-0"
                  />
                )}
              </div>

              <div className="mt-5 h-2.5 w-full overflow-hidden rounded-full bg-white/25">
                <div
                  className="h-full rounded-full bg-[#F6DBC0] transition-all duration-300"
                  style={{ width: `${Math.max(saved > 0 ? 4 : 0, pct)}%` }}
                />
              </div>
              <p className="mt-2.5 text-sm text-white/90 tabular-nums">
                {formatMoney(saved, currency)} saved of {formatMoney(total, currency)}
              </p>

              {nextIdx !== -1 && (
                <button
                  type="button"
                  onClick={() => onToggleStep(activeChallenge.id, nextIdx)}
                  className="mt-5 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F6DBC0] px-4 text-sm font-semibold text-[#502D55] transition hover:bg-[#EFCDA9] active:scale-[0.98] cursor-pointer"
                >
                  <Check className="h-4 w-4" />
                  Mark {unit} {nextIdx + 1} as saved
                </button>
              )}
            </section>

            {/* Locked savings explanation card */}
            <section className="rounded-[24px] bg-[#F6DBC0] p-5 dark:bg-[#382232] soft-card">
              <div className="flex items-start gap-2.5">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#502D55] dark:text-[#F6DBC0]" />
                <div>
                  <h3 className="text-sm font-bold text-[#502D55] dark:text-[#F6DBC0]">
                    Saved money goes to {linkedGoal ? linkedGoal.name : 'Locked savings'}
                  </h3>
                  <p className="mt-1 text-sm text-[#6C3E5F] dark:text-[#EBC9AC]">
                    {activeChallenge.deductFromAllowance
                      ? `Marking a ${unit} moves that amount out of your spending money.`
                      : `Marking a ${unit} tracks fresh savings without reducing your weekly allowance.`}
                  </p>
                </div>
              </div>
              <div className="mt-4 space-y-2.5 border-t border-[#E5C1A0] pt-3 dark:border-[#553349]">
                <label className="flex cursor-pointer items-center justify-between gap-2 text-xs font-medium text-[#502D55] dark:text-[#F6DBC0]">
                  <span>Deduct from spending allowance</span>
                  <input
                    type="checkbox"
                    checked={activeChallenge.deductFromAllowance}
                    onChange={(e) =>
                      onUpdateChallengeMeta(activeChallenge.id, {
                        deductFromAllowance: e.target.checked,
                      })
                    }
                    className="h-4 w-4 accent-[#502D55]"
                  />
                </label>
                {goals.length > 0 && (
                  <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#502D55] dark:text-[#F6DBC0]">
                    <span>Goal vault</span>
                    <select
                      value={activeChallenge.linkedGoalId ?? ''}
                      onChange={(e) =>
                        onUpdateChallengeMeta(activeChallenge.id, {
                          linkedGoalId: e.target.value || undefined,
                        })
                      }
                      className="rounded-lg bg-white/80 px-2.5 py-1.5 text-xs font-semibold text-[#502D55] outline-none dark:bg-[#4C2E43] dark:text-[#F8F4E9]"
                    >
                      <option value="">Standalone</option>
                      {goals.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* Interactive step grid */}
          <section className="rounded-[26px] bg-white p-5 dark:bg-[#2B1B30] soft-card lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold text-[#2E1B32] dark:text-[#F8F4E9]">
                {unitCap}s {startIdx + 1} to {startIdx + pageItems.length}
              </h2>
              <span className="text-xs font-medium text-[#725170] tabular-nums dark:text-[#CDB1BE]">
                {activeChallenge.completedIndices.length} of {schedule.length} saved
              </span>
            </div>

            {totalPages > 1 && (
              <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
                {Array.from({ length: totalPages }, (_, i) => {
                  const pStart = i * PAGE_SIZE + 1;
                  const pEnd = Math.min(schedule.length, (i + 1) * PAGE_SIZE);
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setPage(i)}
                      className={`min-h-[36px] shrink-0 rounded-xl px-3 text-xs font-semibold tabular-nums transition cursor-pointer whitespace-nowrap ${
                        safePage === i
                          ? 'bg-[#502D55] text-white'
                          : 'bg-[#F1E5EA] text-[#664668] hover:bg-[#E6D5DD] dark:bg-[#3A2440] dark:text-[#D6BCC8]'
                      }`}
                    >
                      {pStart}–{pEnd}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="mt-4 grid grid-cols-3 gap-2.5 sm:grid-cols-4">
              {pageItems.map((amt, offset) => {
                const idx = startIdx + offset;
                const isDone = completedSet.has(idx);
                const isCurrent = idx === nextIdx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => onToggleStep(activeChallenge.id, idx)}
                    aria-pressed={isDone}
                    className={`flex min-h-[68px] flex-col items-center justify-center rounded-2xl px-2 py-2.5 transition active:scale-95 cursor-pointer ${
                      isDone
                        ? 'bg-[#F6DBC0] text-[#502D55] dark:bg-[#43283B] dark:text-[#F6DBC0]'
                        : isCurrent
                        ? 'bg-white text-[#502D55] ring-2 ring-[#502D55] dark:bg-[#3A2440] dark:text-[#F6DBC0] dark:ring-[#B87196]'
                        : 'bg-[#F3E9EC] text-[#2E1B32] hover:bg-[#EADBE1] dark:bg-[#34213A] dark:text-[#F0DCE4] dark:hover:bg-[#442B4B]'
                    }`}
                  >
                    <span className="flex items-center gap-1 text-[11px] font-medium opacity-80">
                      {isDone && <StarSpark className="h-2.5 w-2.5" />}
                      {unitShort} {idx + 1}
                    </span>
                    <span className="mt-0.5 text-base font-bold tabular-nums">
                      {formatMoney(amt, currency)}
                    </span>
                  </button>
                );
              })}
            </div>

            <p className="mt-4 text-xs text-[#725170] dark:text-[#CDB1BE]">
              {describeChallengeFormula(
                activeChallenge.startAmount,
                activeChallenge.stepAmount,
                activeChallenge.direction,
                activeChallenge.periods,
                activeChallenge.frequency,
                currency
              )}
              . Tap any tile to mark or undo.
            </p>
          </section>
        </div>
      </div>
    );
  }

  // ---------------- SUBVIEW: CHALLENGES HUB ----------------
  const featured = challenges.find((c) => getNextIncompleteIndex(c) !== -1) ?? challenges[0];
  const featNextIdx = featured ? getNextIncompleteIndex(featured) : -1;
  const featNextAmt = featured && featNextIdx !== -1
    ? computeStepAmount(featured.startAmount, featured.stepAmount, featured.direction, featNextIdx)
    : 0;
  const featSaved = featured ? computeChallengeSaved(featured) : 0;
  const featTotal = featured ? computeChallengeTotal(featured) : 0;
  const featPct = featTotal > 0 ? Math.min(100, (featSaved / featTotal) * 100) : 0;

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-4">
        <h1 className="text-3xl font-bold tracking-tight text-[#2E1B32] dark:text-[#F8F4E9]">
          Challenges
        </h1>
        <button
          type="button"
          onClick={() => openBuilderWithTemplate('weekly_down')}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#502D55] px-4 text-sm font-semibold text-white transition hover:bg-[#3F2243] cursor-pointer whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          New challenge
        </button>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-7">
          {featured ? (
            <section className="relative overflow-hidden rounded-[26px] bg-gradient-to-br from-[#502D55] via-[#502D55] to-[#935073] p-6 text-white hero-card-shadow">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-white/85">
                    {featured.name}
                    {featNextIdx !== -1 &&
                      ` · ${getFrequencyUnit(featured.frequency).charAt(0).toUpperCase() + getFrequencyUnit(featured.frequency).slice(1)} ${featNextIdx + 1} of ${featured.periods}`}
                  </p>
                  <h2 className="mt-1 font-display text-3xl font-bold leading-tight tracking-tight sm:text-4xl">
                    {featNextIdx !== -1
                      ? `Save ${formatMoney(featNextAmt, currency)} this ${getFrequencyUnit(featured.frequency)}`
                      : 'All steps completed!'}
                  </h2>
                </div>
                <CosmicBunny
                  className="h-20 w-20 shrink-0"
                  hat={bunny.hat}
                  charm={bunny.charm}
                  seat={bunny.seat}
                  interactive
                  mood={featNextIdx === -1 ? 'cheer' : 'happy'}
                />
              </div>

              <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-white/25">
                <div
                  className="h-full rounded-full bg-[#F6DBC0] transition-all duration-300"
                  style={{ width: `${Math.max(featSaved > 0 ? 4 : 0, featPct)}%` }}
                />
              </div>
              <p className="mt-2 text-sm text-white/90 tabular-nums">
                {formatMoney(featSaved, currency)} saved of {formatMoney(featTotal, currency)}
              </p>

              <div className="mt-5 flex flex-wrap gap-2.5">
                {featNextIdx !== -1 && (
                  <button
                    type="button"
                    onClick={() => onToggleStep(featured.id, featNextIdx)}
                    className="flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-2xl bg-[#F6DBC0] px-4 text-sm font-semibold text-[#502D55] transition hover:bg-[#EFCDA9] active:scale-[0.98] cursor-pointer whitespace-nowrap"
                  >
                    <Check className="h-4 w-4" />
                    Mark {getFrequencyUnit(featured.frequency)} {featNextIdx + 1} as saved
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedId(featured.id);
                    setPage(0);
                    setSubView('detail');
                  }}
                  className="min-h-[48px] rounded-2xl bg-white/15 px-4 text-sm font-semibold text-white transition hover:bg-white/25 cursor-pointer whitespace-nowrap"
                >
                  View grid
                </button>
              </div>
            </section>
          ) : (
            <section className="flex flex-col items-center rounded-[26px] bg-white p-8 text-center dark:bg-[#2B1B30] soft-card">
              <CosmicBunny
                className="h-24 w-24"
                hat={bunny.hat}
                charm={bunny.charm}
                seat={bunny.seat}
                interactive
              />
              <h2 className="mt-3 text-xl font-bold text-[#2E1B32] dark:text-[#F8F4E9]">
                Start your first challenge
              </h2>
              <p className="mt-1 max-w-sm text-sm text-[#725170] dark:text-[#CDB1BE]">
                Try the Reverse 52-week challenge — start big while you have extra allowance and finish light at {formatMoney(10, currency)}.
              </p>
              <button
                type="button"
                onClick={() => openBuilderWithTemplate('weekly_down')}
                className="mt-4 min-h-[48px] rounded-2xl bg-[#502D55] px-5 text-sm font-semibold text-white transition hover:bg-[#3F2243] cursor-pointer"
              >
                Create Reverse 52-week
              </button>
            </section>
          )}

          {/* Your active challenges list */}
          {challenges.length > 0 && (
            <section className="rounded-[24px] bg-white p-5 dark:bg-[#2B1B30] soft-card">
              <h2 className="text-base font-bold text-[#2E1B32] dark:text-[#F8F4E9]">
                Your challenges
              </h2>
              <div className="mt-2 divide-y divide-[#EBDFE4] dark:divide-[#3D2643]">
                {challenges.map((ch) => {
                  const chSaved = computeChallengeSaved(ch);
                  const chTotal = computeChallengeTotal(ch);
                  const chPct = chTotal > 0 ? Math.min(100, Math.round((chSaved / chTotal) * 100)) : 0;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => {
                        setSelectedId(ch.id);
                        setPage(0);
                        setSubView('detail');
                      }}
                      className="flex min-h-[66px] w-full items-center justify-between gap-3 py-3 text-left transition hover:opacity-85 cursor-pointer"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-sm font-semibold text-[#2E1B32] dark:text-[#F8F4E9]">
                            {ch.name}
                          </span>
                          <span className="text-xs font-semibold text-[#502D55] tabular-nums dark:text-[#F6DBC0]">
                            {chPct}%
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-[#725170] tabular-nums dark:text-[#CDB1BE]">
                          {formatMoney(chSaved, currency)} of {formatMoney(chTotal, currency)} ·{' '}
                          {ch.completedIndices.length}/{ch.periods} {getFrequencyUnit(ch.frequency, true)}
                        </p>
                        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#EFE3E8] dark:bg-[#3D2643]">
                          <div
                            className="h-full rounded-full bg-[#935073] dark:bg-[#D493B2]"
                            style={{ width: `${chPct}%` }}
                          />
                        </div>
                      </div>
                      <ChevronRight className="h-4.5 w-4.5 shrink-0 text-[#A1819E]" />
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        {/* Right column: Templates + custom highlight */}
        <div className="space-y-4 lg:col-span-5">
          <section className="rounded-[24px] bg-white p-5 dark:bg-[#2B1B30] soft-card">
            <h2 className="text-base font-bold text-[#2E1B32] dark:text-[#F8F4E9]">
              Start a challenge
            </h2>
            <div className="mt-2 divide-y divide-[#EBDFE4] dark:divide-[#3D2643]">
              {(
                [
                  { id: 'weekly_down', title: 'Reverse 52-week', desc: 'Start at 520, go down by 10' },
                  { id: 'daily', title: 'Daily', desc: 'Same amount each day' },
                  { id: 'weekly_up', title: 'Weekly', desc: 'Add a bit more each week' },
                  { id: 'monthly', title: 'Monthly', desc: 'One target per month' },
                ] as const
              ).map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => openBuilderWithTemplate(tpl.id)}
                  className="flex min-h-[54px] w-full items-center justify-between gap-3 py-2.5 text-left transition hover:text-[#502D55] cursor-pointer"
                >
                  <span className="text-sm font-semibold text-[#2E1B32] dark:text-[#F8F4E9]">
                    {tpl.title}
                  </span>
                  <span className="text-xs text-[#725170] dark:text-[#CDB1BE]">{tpl.desc}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-[24px] bg-[#F6DBC0] p-5 dark:bg-[#382232] soft-card">
            <h3 className="text-base font-bold text-[#502D55] dark:text-[#F6DBC0]">
              Custom challenge
            </h3>
            <p className="mt-1 text-sm text-[#6C3E5F] dark:text-[#EBC9AC]">
              Start at {formatMoney(520, currency)}, drop {formatMoney(10, currency)} every week, for 52 weeks
            </p>
            <p className="mt-2 font-display text-2xl font-bold text-[#3D1F42] tabular-nums dark:text-[#F8F4E9]">
              Total: {formatMoney(13780, currency)}
            </p>
          </section>

          <button
            type="button"
            onClick={() => openBuilderWithTemplate('weekly_down')}
            className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#502D55] px-5 text-base font-semibold text-white transition hover:bg-[#3F2243] active:scale-[0.98] hero-card-shadow cursor-pointer"
          >
            <Plus className="h-5 w-5" />
            New challenge
          </button>
        </div>
      </div>
    </div>
  );
};
