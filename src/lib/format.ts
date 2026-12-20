import type { ChallengeDirection, ChallengeFrequency, CurrencyCode, SavingsChallenge } from '../types';

export const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  PHP: '₱',
  USD: '$',
  EUR: '€',
  JPY: '¥',
  GBP: '£',
};

export function formatMoney(
  amount: number,
  currency: CurrencyCode = 'PHP',
  options?: { decimals?: number; signed?: boolean }
): string {
  const symbol = CURRENCY_SYMBOLS[currency] ?? '₱';
  const decimals = options?.decimals ?? (Number.isInteger(amount) ? 0 : 2);
  const abs = Math.abs(amount);
  const formatted = abs.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  if (options?.signed) {
    if (amount < 0) return `-${symbol}${formatted}`;
    if (amount > 0) return `+${symbol}${formatted}`;
  }
  return amount < 0 ? `-${symbol}${formatted}` : `${symbol}${formatted}`;
}

export function toLocalDateISO(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return toLocalDateISO(dt);
}

export function getStartOfWeekISO(date: Date = new Date(), weekStartsOn: 0 | 1 = 1): string {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay();
  const diff = (day - weekStartsOn + 7) % 7;
  d.setDate(d.getDate() - diff);
  return toLocalDateISO(d);
}

export function getDaysRemainingInWeek(date: Date = new Date(), weekStartsOn: 0 | 1 = 1): number {
  const day = date.getDay();
  const offset = (day - weekStartsOn + 7) % 7;
  return Math.max(1, 7 - offset);
}

export function formatFriendlyDate(iso: string): string {
  const today = toLocalDateISO(new Date());
  const yesterday = addDaysISO(today, -1);
  if (iso === today) return 'Today';
  if (iso === yesterday) return 'Yesterday';
  const [y, m, d] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: dt.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
  });
}

export function computeStepAmount(
  startAmount: number,
  stepAmount: number,
  direction: ChallengeDirection,
  index: number
): number {
  if (direction === 'same') return Math.max(0, startAmount);
  if (direction === 'up') return Math.max(0, startAmount + stepAmount * index);
  // Goes down, floored at 0 (or minimum step if positive)
  return Math.max(0, startAmount - stepAmount * index);
}

export function computeChallengeSchedule(challenge: Pick<
  SavingsChallenge,
  'startAmount' | 'stepAmount' | 'direction' | 'periods'
>): number[] {
  const count = Math.max(1, Math.min(365, Math.floor(challenge.periods)));
  return Array.from({ length: count }, (_, idx) =>
    computeStepAmount(challenge.startAmount, challenge.stepAmount, challenge.direction, idx)
  );
}

export function computeChallengeTotal(challenge: Pick<
  SavingsChallenge,
  'startAmount' | 'stepAmount' | 'direction' | 'periods'
>): number {
  return computeChallengeSchedule(challenge).reduce((acc, v) => acc + v, 0);
}

export function computeChallengeSaved(challenge: SavingsChallenge): number {
  const schedule = computeChallengeSchedule(challenge);
  return challenge.completedIndices.reduce((acc, idx) => acc + (schedule[idx] ?? 0), 0);
}

export function getFrequencyUnit(frequency: ChallengeFrequency, plural = false): string {
  if (frequency === 'daily') return plural ? 'days' : 'day';
  if (frequency === 'monthly') return plural ? 'months' : 'month';
  return plural ? 'weeks' : 'week';
}

export function getNextIncompleteIndex(challenge: SavingsChallenge): number {
  const set = new Set(challenge.completedIndices);
  for (let i = 0; i < challenge.periods; i++) {
    if (!set.has(i)) return i;
  }
  return -1;
}

export function describeChallengeFormula(
  startAmount: number,
  stepAmount: number,
  direction: ChallengeDirection,
  periods: number,
  frequency: ChallengeFrequency,
  currency: CurrencyCode
): string {
  const unit = getFrequencyUnit(frequency);
  const unitCap = unit.charAt(0).toUpperCase() + unit.slice(1);
  const endAmount = computeStepAmount(startAmount, stepAmount, direction, Math.max(0, periods - 1));
  if (direction === 'same') {
    return `${formatMoney(startAmount, currency)} each ${unit} for ${periods} ${getFrequencyUnit(frequency, periods !== 1)}`;
  }
  if (direction === 'down') {
    return `${unitCap} 1: ${formatMoney(startAmount, currency)}, then ${formatMoney(stepAmount, currency)} lighter each ${unit}, ending at ${formatMoney(endAmount, currency)}`;
  }
  return `${unitCap} 1: ${formatMoney(startAmount, currency)}, add ${formatMoney(stepAmount, currency)} each ${unit}, ending at ${formatMoney(endAmount, currency)}`;
}

export function makeId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}
