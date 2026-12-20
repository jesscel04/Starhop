import type { CurrencyCode, SavingsGoal, StarhopState } from '../types';
import {
  formatMoney,
  getDaysRemainingInWeek,
  getStartOfWeekISO,
  toLocalDateISO,
} from './format';

export interface SpendBudgetContext {
  safeToday: number;
  remainingWeek: number;
  totalBudget: number;
  spentThisWeek: number;
  daysLeft: number;
  topGoal?: SavingsGoal;
}

export function getBudgetContext(state: StarhopState): SpendBudgetContext {
  const todayISO = toLocalDateISO(new Date());
  const weekStartISO = getStartOfWeekISO(new Date(), state.settings.weekStartsOn);
  const daysLeft = getDaysRemainingInWeek(new Date(), state.settings.weekStartsOn);

  const thisWeekTx = state.transactions.filter((t) => t.date >= weekStartISO && t.date <= todayISO);
  const spentThisWeek = thisWeekTx
    .filter((t) => t.type === 'expense' || t.type === 'savings_deposit')
    .reduce((acc, t) => acc + t.amount, 0);
  const bonusThisWeek = thisWeekTx
    .filter((t) => t.type === 'income')
    .reduce((acc, t) => acc + t.amount, 0);

  const totalBudget = state.settings.weeklyAllowance + bonusThisWeek;
  const remainingWeek = Math.max(0, totalBudget - spentThisWeek);
  const safeToday = Math.floor(remainingWeek / daysLeft);

  return {
    safeToday,
    remainingWeek,
    totalBudget,
    spentThisWeek,
    daysLeft,
    topGoal: state.goals[0],
  };
}

export type VerdictLevel = 'safe' | 'stretch' | 'over';

export interface SpendVerdict {
  level: VerdictLevel;
  title: string;
  subtitle: string;
  detail: string;
  afterToday: number;
  afterWeek: number;
  newDailyPace: number;
}

export function evaluateSpend(
  amount: number,
  budget: SpendBudgetContext,
  currency: CurrencyCode
): SpendVerdict {
  const cleanAmount = Math.max(0, amount);
  const afterToday = budget.safeToday - cleanAmount;
  const afterWeek = budget.remainingWeek - cleanAmount;
  const remainingDays = Math.max(1, budget.daysLeft - 1);
  const newDailyPace =
    afterWeek <= 0
      ? 0
      : budget.daysLeft > 1
      ? Math.floor(afterWeek / remainingDays)
      : Math.floor(afterWeek);

  if (cleanAmount <= budget.safeToday) {
    return {
      level: 'safe',
      title: 'Okay to spend',
      subtitle: `Fits comfortably in today's ${formatMoney(budget.safeToday, currency)} safe budget.`,
      detail: `Left today: ${formatMoney(afterToday, currency)} · Left this week: ${formatMoney(afterWeek, currency)}`,
      afterToday,
      afterWeek,
      newDailyPace: budget.daysLeft > 1 ? Math.floor(Math.max(0, afterWeek) / remainingDays) : Math.floor(Math.max(0, afterWeek)),
    };
  }

  if (cleanAmount <= budget.remainingWeek) {
    const overToday = cleanAmount - budget.safeToday;
    return {
      level: 'stretch',
      title: 'Proceed carefully',
      subtitle: `That is ${formatMoney(overToday, currency)} above today's pace, though still within your weekly allowance.`,
      detail:
        budget.daysLeft > 1
          ? `Your safe pace drops to ${formatMoney(newDailyPace, currency)}/day for the next ${remainingDays} ${remainingDays === 1 ? 'day' : 'days'}.`
          : `You'll have ${formatMoney(afterWeek, currency)} left for the rest of today.`,
      afterToday,
      afterWeek,
      newDailyPace,
    };
  }

  const overWeek = cleanAmount - budget.remainingWeek;
  const goalImpact =
    budget.topGoal && budget.topGoal.weeklyPace > 0
      ? ` About ${Math.max(1, Math.round(overWeek / budget.topGoal.weeklyPace))} wk setback if pulled from ${budget.topGoal.name}.`
      : '';

  return {
    level: 'over',
    title: 'Better to wait',
    subtitle: `Exceeds your remaining weekly allowance by ${formatMoney(overWeek, currency)}.`,
    detail: `You have ${formatMoney(budget.remainingWeek, currency)} left this week.${goalImpact}`,
    afterToday,
    afterWeek,
    newDailyPace: 0,
  };
}

/**
 * Safe arithmetic expression evaluator (no eval / Function).
 * Supports +, -, *, /, decimals, and ignores trailing operators.
 */
export function evaluateCalculatorExpression(expr: string): number {
  const sanitized = expr
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/[^0-9+\-*/.]/g, '')
    .replace(/[+\-*/.]+$/, '');

  if (!sanitized) return 0;

  const tokens = sanitized.match(/\d+(?:\.\d+)?|[+\-*/]/g);
  if (!tokens || tokens.length === 0) return 0;

  // First pass: * and /
  const values: number[] = [];
  const ops: string[] = [];

  let i = 0;
  let current = parseFloat(tokens[0]);
  if (Number.isNaN(current)) return 0;
  i = 1;

  while (i < tokens.length - 1) {
    const op = tokens[i];
    const nextVal = parseFloat(tokens[i + 1]);
    if (Number.isNaN(nextVal)) break;
    if (op === '*') {
      current *= nextVal;
    } else if (op === '/') {
      current = nextVal === 0 ? 0 : current / nextVal;
    } else {
      values.push(current);
      ops.push(op);
      current = nextVal;
    }
    i += 2;
  }
  values.push(current);

  // Second pass: + and -
  let result = values[0] ?? 0;
  for (let j = 0; j < ops.length; j++) {
    if (ops[j] === '+') result += values[j + 1] ?? 0;
    if (ops[j] === '-') result -= values[j + 1] ?? 0;
  }

  return Number.isFinite(result) ? Math.max(0, Math.round(result * 100) / 100) : 0;
}

export interface ParsedScanPayload {
  code: string;
  name?: string;
  price?: number;
}

/**
 * Parses QR/barcode text locally without needing any server.
 * Supports JSON payloads, URL query params (?price=&name=),
 * currency-tagged QR strings (e.g. "Matcha Latte ₱120"), or raw EAN/UPC barcodes.
 */
export function parseScanPayload(rawText: string): ParsedScanPayload {
  const trimmed = rawText.trim();
  if (!trimmed) return { code: '' };

  // JSON QR code
  if (trimmed.startsWith('{')) {
    try {
      const obj = JSON.parse(trimmed);
      const priceVal = Number(obj.price ?? obj.amount ?? obj.cost);
      return {
        code: String(obj.code ?? obj.sku ?? obj.id ?? trimmed.slice(0, 32)),
        name: typeof obj.name === 'string' ? obj.name : typeof obj.item === 'string' ? obj.item : undefined,
        price: Number.isFinite(priceVal) && priceVal > 0 ? Math.round(priceVal * 100) / 100 : undefined,
      };
    } catch {
      // fall through
    }
  }

  // URL with price/name params
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const url = new URL(trimmed);
      const p = Number(url.searchParams.get('price') ?? url.searchParams.get('amount'));
      const n = url.searchParams.get('name') ?? url.searchParams.get('item') ?? undefined;
      if (Number.isFinite(p) && p > 0) {
        return { code: trimmed.slice(0, 48), name: n, price: Math.round(p * 100) / 100 };
      }
    } catch {
      // fall through
    }
  }

  // Text containing a currency symbol & number (e.g. "Soap ₱45.50" or "PHP 120")
  const currencyMatch = trimmed.match(/(?:₱|PHP|Php|\$|€|£|¥)\s*([0-9]+(?:\.[0-9]{1,2})?)/i);
  if (currencyMatch) {
    const parsedPrice = Number(currencyMatch[1]);
    const cleanedName = trimmed.replace(currencyMatch[0], '').replace(/[-:•|]+/g, ' ').trim();
    return {
      code: trimmed.slice(0, 40),
      name: cleanedName || undefined,
      price: Number.isFinite(parsedPrice) && parsedPrice > 0 ? parsedPrice : undefined,
    };
  }

  // Plain numeric barcode (EAN-8/13, UPC-A/E, etc.) — leave price empty for Price Book lookup
  if (/^\d{6,14}$/.test(trimmed)) {
    return { code: trimmed };
  }

  // Short plain decimal QR price (e.g. "149" or "85.50")
  if (/^\d{1,5}(?:\.\d{1,2})?$/.test(trimmed)) {
    return { code: `qr_${trimmed}`, price: Number(trimmed) };
  }

  return { code: trimmed.slice(0, 48), name: trimmed.slice(0, 40) };
}
