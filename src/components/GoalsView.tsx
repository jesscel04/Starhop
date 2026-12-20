import React, { useEffect, useState } from 'react';
import { Lock, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import type { BunnyState, CurrencyCode, SavingsGoal } from '../types';
import { formatMoney } from '../lib/format';
import { CosmicBunny } from './CosmicBunny';

interface GoalsViewProps {
  goals: SavingsGoal[];
  currency: CurrencyCode;
  bunny: BunnyState;
  onImpulseResist: () => void;
  onAddGoal: (goal: { name: string; target: number; saved: number; weeklyPace: number }) => void;
  onDeleteGoal: (goalId: string) => void;
  onDepositToGoal: (goalId: string, amount: number, note: string) => void;
  onWithdrawFromGoal: (goalId: string, amount: number, reason: string) => void;
}

export const GoalsView: React.FC<GoalsViewProps> = ({
  goals,
  currency,
  bunny,
  onImpulseResist,
  onAddGoal,
  onDeleteGoal,
  onDepositToGoal,
  onWithdrawFromGoal,
}) => {
  const [showNewGoal, setShowNewGoal] = useState(false);
  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState('');
  const [goalPace, setGoalPace] = useState('250');

  // Quick deposit state
  const [depositGoalId, setDepositGoalId] = useState<string | null>(null);
  const [depositAmount, setDepositAmount] = useState('');

  // Impulse guard withdrawal state
  const [withdrawGoalId, setWithdrawGoalId] = useState<string>(goals[0]?.id ?? '');
  const [withdrawAmount, setWithdrawAmount] = useState('500');
  const [withdrawReason, setWithdrawReason] = useState('');
  const [countdown, setCountdown] = useState<number | null>(null);
  const [unlocked, setUnlocked] = useState(false);
  const [keptMessage, setKeptMessage] = useState('');

  useEffect(() => {
    if (!goals.find((g) => g.id === withdrawGoalId)) {
      setWithdrawGoalId(goals[0]?.id ?? '');
    }
  }, [goals, withdrawGoalId]);

  useEffect(() => {
    if (countdown === null) return;
    if (countdown <= 0) {
      setCountdown(null);
      setUnlocked(true);
      return;
    }
    const timer = window.setTimeout(() => setCountdown((c) => (c !== null ? c - 1 : null)), 1000);
    return () => window.clearTimeout(timer);
  }, [countdown]);

  const selectedWithdrawGoal = goals.find((g) => g.id === withdrawGoalId) ?? goals[0];
  const parsedWithdraw = Math.max(0, Number(withdrawAmount) || 0);
  const weeksSetback =
    selectedWithdrawGoal && selectedWithdrawGoal.weeklyPace > 0
      ? Math.max(1, Math.round(parsedWithdraw / selectedWithdrawGoal.weeklyPace))
      : 1;

  const totalLocked = goals.reduce((acc, g) => acc + g.saved, 0);
  const totalTarget = goals.reduce((acc, g) => acc + g.target, 0);

  const handleCreateGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const targetNum = Math.max(1, Number(goalTarget) || 0);
    if (!goalName.trim() || targetNum <= 0) return;
    onAddGoal({
      name: goalName.trim(),
      target: targetNum,
      saved: 0,
      weeklyPace: Math.max(10, Number(goalPace) || Math.round(targetNum / 20)),
    });
    setGoalName('');
    setGoalTarget('');
    setShowNewGoal(false);
  };

  const handleQuickDeposit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(depositAmount);
    if (!depositGoalId || Number.isNaN(amt) || amt <= 0) return;
    onDepositToGoal(depositGoalId, Math.round(amt * 100) / 100, 'Added to goal');
    setDepositGoalId(null);
    setDepositAmount('');
  };

  const handleStartPause = () => {
    setKeptMessage('');
    if (!selectedWithdrawGoal || parsedWithdraw <= 0) return;
    if (unlocked) {
      const clamped = Math.min(selectedWithdrawGoal.saved, parsedWithdraw);
      onWithdrawFromGoal(
        selectedWithdrawGoal.id,
        clamped,
        withdrawReason.trim() || 'Withdrew from savings'
      );
      setWithdrawReason('');
      setUnlocked(false);
      setCountdown(null);
      return;
    }
    setCountdown(5);
  };

  const handleKeepSaving = () => {
    setCountdown(null);
    setUnlocked(false);
    setWithdrawReason('');
    onImpulseResist();
    setKeptMessage(`Nice pause! ${bunny.name} saved your goal (+5 stardust).`);
    window.setTimeout(() => setKeptMessage(''), 3800);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-[#725170] dark:text-[#CDB1BE] tabular-nums">
            {formatMoney(totalLocked, currency)} locked
            {totalTarget > 0 ? ` of ${formatMoney(totalTarget, currency)}` : ''}
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-[#2E1B32] dark:text-[#F8F4E9]">
            Savings goals
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setShowNewGoal((v) => !v)}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#502D55] px-4 text-sm font-semibold text-white transition hover:bg-[#3F2243] cursor-pointer whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          New goal
        </button>
      </div>

      {showNewGoal && (
        <form
          onSubmit={handleCreateGoal}
          className="animate-gentle-pop grid grid-cols-1 gap-3 rounded-[24px] bg-white p-5 sm:grid-cols-4 dark:bg-[#2B1B30] soft-card"
        >
          <input
            type="text"
            value={goalName}
            onChange={(e) => setGoalName(e.target.value)}
            placeholder="Goal name (e.g. Concert tickets)"
            className="min-h-[46px] rounded-xl bg-[#F3E9EC] px-3.5 text-sm text-[#2E1B32] outline-none focus:ring-2 focus:ring-[#502D55] sm:col-span-2 dark:bg-[#3A2440] dark:text-white"
            required
          />
          <input
            type="number"
            min="1"
            value={goalTarget}
            onChange={(e) => setGoalTarget(e.target.value)}
            placeholder="Target amount"
            className="min-h-[46px] rounded-xl bg-[#F3E9EC] px-3.5 text-sm tabular-nums text-[#2E1B32] outline-none focus:ring-2 focus:ring-[#502D55] dark:bg-[#3A2440] dark:text-white"
            required
          />
          <input
            type="number"
            min="10"
            value={goalPace}
            onChange={(e) => setGoalPace(e.target.value)}
            placeholder="Weekly pace"
            aria-label="Weekly saving pace"
            className="min-h-[46px] rounded-xl bg-[#F3E9EC] px-3.5 text-sm tabular-nums text-[#2E1B32] outline-none focus:ring-2 focus:ring-[#502D55] dark:bg-[#3A2440] dark:text-white"
          />
          <div className="flex justify-end gap-2 sm:col-span-4">
            <button
              type="button"
              onClick={() => setShowNewGoal(false)}
              className="min-h-[42px] rounded-xl px-4 text-sm font-medium text-[#725170] hover:bg-[#F3E9EC] dark:text-[#CDB1BE] dark:hover:bg-[#3A2440] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[42px] rounded-xl bg-[#502D55] px-5 text-sm font-semibold text-white hover:bg-[#3F2243] cursor-pointer"
            >
              Save goal
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Goal cards */}
        <div className="space-y-4 lg:col-span-7">
          {goals.length === 0 ? (
            <section className="flex flex-col items-center rounded-[26px] bg-white p-8 text-center dark:bg-[#2B1B30] soft-card">
              <CosmicBunny
                className="h-24 w-24"
                hat={bunny.hat}
                charm={bunny.charm}
                seat={bunny.seat}
                interactive
              />
              <h2 className="mt-3 text-lg font-bold text-[#2E1B32] dark:text-[#F8F4E9]">
                No savings goals yet
              </h2>
              <p className="mt-1 max-w-xs text-sm text-[#725170] dark:text-[#CDB1BE]">
                Create a locked goal to keep your savings separate from daily pocket money.
              </p>
            </section>
          ) : (
            goals.map((goal) => {
              const pct = goal.target > 0 ? Math.min(100, Math.round((goal.saved / goal.target) * 100)) : 0;
              const isDepositing = depositGoalId === goal.id;
              return (
                <section
                  key={goal.id}
                  className="rounded-[24px] bg-white p-5 dark:bg-[#2B1B30] soft-card"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="truncate text-lg font-bold text-[#2E1B32] dark:text-[#F8F4E9]">
                        {goal.name}
                      </h2>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-lg font-bold text-[#2E1B32] tabular-nums dark:text-[#F8F4E9]">
                        {pct}%
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteGoal(goal.id)}
                        aria-label={`Delete ${goal.name}`}
                        className="flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-[#A1819E] transition hover:bg-[#F3D9E1] hover:text-[#8B2F4B] dark:hover:bg-[#431E2D] dark:hover:text-[#F2B6C7] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#ECDFE5] dark:bg-[#3D2643]">
                    <div
                      className="h-full rounded-full bg-[#935073] transition-all duration-300 dark:bg-[#D493B2]"
                      style={{ width: `${Math.max(goal.saved > 0 ? 3 : 0, pct)}%` }}
                    />
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm text-[#725170] tabular-nums dark:text-[#CDB1BE]">
                      {formatMoney(goal.saved, currency)} of {formatMoney(goal.target, currency)} locked
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setDepositGoalId(isDepositing ? null : goal.id);
                        setDepositAmount('');
                      }}
                      className="min-h-[36px] rounded-xl bg-[#F6DBC0] px-3 text-xs font-semibold text-[#502D55] transition hover:bg-[#EFCDA9] dark:bg-[#43283B] dark:text-[#F6DBC0] cursor-pointer whitespace-nowrap"
                    >
                      {isDepositing ? 'Cancel' : '+ Add money'}
                    </button>
                  </div>

                  {isDepositing && (
                    <form
                      onSubmit={handleQuickDeposit}
                      className="animate-gentle-pop mt-3 flex gap-2 border-t border-[#EBDFE4] pt-3 dark:border-[#3D2643]"
                    >
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={depositAmount}
                        onChange={(e) => setDepositAmount(e.target.value)}
                        placeholder="Amount to lock"
                        autoFocus
                        className="min-h-[42px] flex-1 rounded-xl bg-[#F3E9EC] px-3 text-sm font-semibold tabular-nums text-[#2E1B32] outline-none focus:ring-2 focus:ring-[#935073] dark:bg-[#3A2440] dark:text-white"
                      />
                      <button
                        type="submit"
                        className="min-h-[42px] rounded-xl bg-[#935073] px-4 text-sm font-semibold text-white hover:bg-[#502D55] cursor-pointer"
                      >
                        Lock
                      </button>
                    </form>
                  )}
                </section>
              );
            })
          )}
        </div>

        {/* Right: Impulse-pause withdrawal friction card */}
        <div className="lg:col-span-5">
          <section className="rounded-[26px] bg-[#EFE3E8] p-5 dark:bg-[#311E37] soft-card">
            <div className="flex items-start gap-2.5">
              <Lock className="mt-1 h-5 w-5 shrink-0 text-[#502D55] dark:text-[#E3B8CE]" />
              <div>
                <h2 className="text-lg font-bold text-[#2E1B32] dark:text-[#F8F4E9]">
                  Take money out of savings?
                </h2>
                <p className="mt-1 text-sm text-[#68486B] dark:text-[#D1B5C2]">
                  {selectedWithdrawGoal
                    ? `This sets ${selectedWithdrawGoal.name} back by about ${weeksSetback} ${weeksSetback === 1 ? 'week' : 'weeks'}.`
                    : 'Add a savings goal first to use the vault cooldown.'}
                </p>
              </div>
            </div>

            {selectedWithdrawGoal && (
              <div className="mt-4 space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label htmlFor="wd-goal" className="mb-1 block text-xs font-medium text-[#68486B] dark:text-[#D1B5C2]">
                      From goal
                    </label>
                    <select
                      id="wd-goal"
                      value={selectedWithdrawGoal.id}
                      onChange={(e) => {
                        setWithdrawGoalId(e.target.value);
                        setCountdown(null);
                        setUnlocked(false);
                      }}
                      className="min-h-[44px] w-full rounded-xl bg-white px-3 text-sm font-medium text-[#2E1B32] outline-none focus:ring-2 focus:ring-[#502D55] dark:bg-[#241529] dark:text-white"
                    >
                      {goals.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="wd-amount" className="mb-1 block text-xs font-medium text-[#68486B] dark:text-[#D1B5C2]">
                      Amount
                    </label>
                    <input
                      id="wd-amount"
                      type="number"
                      min="1"
                      max={Math.max(1, selectedWithdrawGoal.saved)}
                      value={withdrawAmount}
                      onChange={(e) => {
                        setWithdrawAmount(e.target.value);
                        setUnlocked(false);
                      }}
                      className="min-h-[44px] w-full rounded-xl bg-white px-3 text-sm font-semibold tabular-nums text-[#2E1B32] outline-none focus:ring-2 focus:ring-[#502D55] dark:bg-[#241529] dark:text-white"
                    />
                  </div>
                </div>

                <input
                  type="text"
                  value={withdrawReason}
                  onChange={(e) => setWithdrawReason(e.target.value)}
                  placeholder="Why do you need it?"
                  aria-label="Reason for withdrawal"
                  className="min-h-[48px] w-full rounded-2xl bg-white px-4 text-sm text-[#2E1B32] placeholder-[#977794] outline-none focus:ring-2 focus:ring-[#502D55] dark:bg-[#241529] dark:text-white dark:placeholder-[#A78A9C]"
                />

                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={handleKeepSaving}
                    className="flex min-h-[48px] items-center justify-center rounded-2xl bg-[#F6DBC0] px-3 text-sm font-semibold text-[#502D55] transition hover:bg-[#EFCDA9] active:scale-[0.98] dark:bg-[#43283B] dark:text-[#F6DBC0] cursor-pointer whitespace-nowrap"
                  >
                    Keep saving
                  </button>
                  <button
                    type="button"
                    disabled={countdown !== null || selectedWithdrawGoal.saved <= 0 || parsedWithdraw <= 0}
                    onClick={handleStartPause}
                    className={`flex min-h-[48px] items-center justify-center rounded-2xl px-3 text-sm font-semibold transition tabular-nums cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                      unlocked
                        ? 'bg-[#9A3453] text-white hover:bg-[#7F2540]'
                        : 'bg-white text-[#56385A] hover:bg-[#F8F4E9] dark:bg-[#241529] dark:text-[#EBD4DF]'
                    }`}
                  >
                    {countdown !== null
                      ? `Wait ${countdown}s`
                      : unlocked
                      ? `Withdraw ${formatMoney(Math.min(selectedWithdrawGoal.saved, parsedWithdraw), currency)}`
                      : 'Wait 5s'}
                  </button>
                </div>

                {keptMessage && (
                  <p className="animate-gentle-pop flex items-center gap-1.5 text-xs font-semibold text-[#502D55] dark:text-[#F6DBC0]">
                    <ShieldCheck className="h-4 w-4 shrink-0" />
                    {keptMessage}
                  </p>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
