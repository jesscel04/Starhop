import type { BunnyState, StarhopState } from '../types';
import { addDaysISO, toLocalDateISO } from './format';

const STORAGE_KEY = 'starhop_savings_v1';

export function createDefaultBunny(): BunnyState {
  return {
    name: 'Mochi',
    hat: 'bow',
    charm: 'star',
    seat: 'moon',
    unlockedItems: ['hat:none', 'hat:bow', 'charm:star', 'seat:moon'],
    spentStardust: 0,
    bonusStardust: 15,
    petCount: 0,
    impulseResists: 0,
    treatsGiven: 0,
  };
}

export function createStarterState(): StarhopState {
  const today = toLocalDateISO(new Date());
  const yesterday = addDaysISO(today, -1);
  const twoDaysAgo = addDaysISO(today, -2);
  const threeWeeksAgo = addDaysISO(today, -21);

  return {
    settings: {
      weeklyAllowance: 1750,
      currency: 'PHP',
      theme: 'light',
      weekStartsOn: 1,
      hasDismissedBackupHint: false,
    },
    bunny: createDefaultBunny(),
    priceBook: [],
    checkList: [],
    goals: [
      {
        id: 'goal_laptop',
        name: 'New laptop',
        target: 5000,
        saved: 2100,
        weeklyPace: 250,
        createdAt: Date.now() - 86400000 * 30,
      },
      {
        id: 'goal_emergency',
        name: 'Emergency fund',
        target: 2000,
        saved: 1400,
        weeklyPace: 150,
        createdAt: Date.now() - 86400000 * 40,
      },
    ],
    challenges: [
      {
        id: 'ch_reverse_52',
        name: 'Reverse 52-week',
        frequency: 'weekly',
        startAmount: 520,
        stepAmount: 10,
        direction: 'down',
        periods: 52,
        startDate: threeWeeksAgo,
        completedIndices: [0, 1, 2],
        deductFromAllowance: true,
        linkedGoalId: 'goal_laptop',
        createdAt: Date.now() - 86400000 * 21,
      },
      {
        id: 'ch_daily_stars',
        name: 'Daily coin hop',
        frequency: 'daily',
        startAmount: 20,
        stepAmount: 0,
        direction: 'same',
        periods: 30,
        startDate: addDaysISO(today, -4),
        completedIndices: [0, 1, 2, 3],
        deductFromAllowance: false,
        linkedGoalId: 'goal_emergency',
        createdAt: Date.now() - 86400000 * 5,
      },
    ],
    transactions: [
      {
        id: 'tx_lunch',
        type: 'expense',
        amount: 65,
        category: 'Food',
        note: 'Lunch',
        date: today,
        createdAt: Date.now() - 1000 * 60 * 90,
      },
      {
        id: 'tx_jeep',
        type: 'expense',
        amount: 24,
        category: 'Transport',
        note: 'Jeepney fare',
        date: today,
        createdAt: Date.now() - 1000 * 60 * 150,
      },
      {
        id: 'tx_milktea',
        type: 'expense',
        amount: 95,
        category: 'Food',
        note: 'Milk tea',
        date: today,
        createdAt: Date.now() - 1000 * 60 * 240,
      },
      {
        id: 'tx_printing',
        type: 'expense',
        amount: 40,
        category: 'School',
        note: 'Printing',
        date: yesterday,
        createdAt: Date.now() - 86400000 - 1000 * 60 * 60,
      },
      {
        id: 'tx_snacks',
        type: 'expense',
        amount: 30,
        category: 'Food',
        note: 'Snacks',
        date: yesterday,
        createdAt: Date.now() - 86400000 - 1000 * 60 * 180,
      },
      {
        id: 'tx_bus',
        type: 'expense',
        amount: 76,
        category: 'Transport',
        note: 'Tricycle & FX',
        date: yesterday,
        createdAt: Date.now() - 86400000 - 1000 * 60 * 240,
      },
      {
        id: 'tx_arcade',
        type: 'expense',
        amount: 120,
        category: 'Fun',
        note: 'Weekend treat',
        date: twoDaysAgo,
        createdAt: Date.now() - 86400000 * 2,
      },
      {
        id: 'tx_supplies',
        type: 'expense',
        amount: 60,
        category: 'School',
        note: 'Notebook & pens',
        date: twoDaysAgo,
        createdAt: Date.now() - 86400000 * 2 - 1000 * 60 * 120,
      },
    ],
  };
}

export function createEmptyState(): StarhopState {
  return {
    settings: {
      weeklyAllowance: 0,
      currency: 'PHP',
      theme: 'light',
      weekStartsOn: 1,
      hasDismissedBackupHint: false,
    },
    goals: [],
    challenges: [],
    priceBook: [],
    checkList: [],
    bunny: createDefaultBunny(),
    transactions: [],
  };
}

function normalizeBunny(raw?: Partial<BunnyState>): BunnyState {
  const def = createDefaultBunny();
  if (!raw || typeof raw !== 'object') return def;
  return {
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim().slice(0, 18) : def.name,
    hat: raw.hat ?? def.hat,
    charm: raw.charm ?? def.charm,
    seat: raw.seat ?? def.seat,
    unlockedItems: Array.isArray(raw.unlockedItems)
      ? Array.from(new Set([...def.unlockedItems, ...raw.unlockedItems]))
      : def.unlockedItems,
    spentStardust: Math.max(0, Number(raw.spentStardust) || 0),
    bonusStardust: Math.max(0, Number(raw.bonusStardust) || 0),
    petCount: Math.max(0, Number(raw.petCount) || 0),
    impulseResists: Math.max(0, Number(raw.impulseResists) || 0),
    treatsGiven: Math.max(0, Number(raw.treatsGiven) || 0),
    lastTreatDate: typeof raw.lastTreatDate === 'string' ? raw.lastTreatDate : undefined,
  };
}

export function loadState(): StarhopState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createEmptyState();
    const parsed = JSON.parse(raw) as Partial<StarhopState>;
    if (!parsed || !parsed.settings || !Array.isArray(parsed.transactions)) {
      return createEmptyState();
    }
    const rawAllowance = Number(parsed.settings.weeklyAllowance);
    return {
      settings: {
        weeklyAllowance: Number.isFinite(rawAllowance) && rawAllowance >= 0 ? rawAllowance : 0,
        currency: parsed.settings.currency || 'PHP',
        theme: parsed.settings.theme === 'dark' ? 'dark' : 'light',
        weekStartsOn: parsed.settings.weekStartsOn === 0 ? 0 : 1,
        hasDismissedBackupHint: Boolean(parsed.settings.hasDismissedBackupHint),
      },
      goals: Array.isArray(parsed.goals) ? parsed.goals : [],
      challenges: Array.isArray(parsed.challenges) ? parsed.challenges : [],
      priceBook: Array.isArray(parsed.priceBook) ? parsed.priceBook : [],
      checkList: Array.isArray(parsed.checkList) ? parsed.checkList : [],
      bunny: normalizeBunny(parsed.bunny),
      transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
    };
  } catch {
    return createEmptyState();
  }
}

export function saveState(state: StarhopState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage full or unavailable
  }
}

export function exportStateAsJSON(state: StarhopState): string {
  return JSON.stringify(
    {
      app: 'Starhop',
      version: 1,
      exportedAt: new Date().toISOString(),
      data: state,
    },
    null,
    2
  );
}

export function exportTransactionsAsCSV(state: StarhopState): string {
  const header = ['Date', 'Type', 'Category', 'Note', 'Amount'];
  const rows = state.transactions.map((tx) => {
    const sign = tx.type === 'income' || tx.type === 'savings_withdrawal' ? '' : '-';
    const safeNote = `"${(tx.note || '').replace(/"/g, '""')}"`;
    return [tx.date, tx.type, tx.category, safeNote, `${sign}${tx.amount}`].join(',');
  });
  return [header.join(','), ...rows].join('\n');
}

export function parseImportedJSON(raw: string): StarhopState | null {
  try {
    const parsed = JSON.parse(raw);
    const candidate = parsed?.data ?? parsed;
    if (!candidate || typeof candidate !== 'object') return null;
    if (!candidate.settings || !Array.isArray(candidate.transactions)) return null;
    const rawAllowance = Number(candidate.settings.weeklyAllowance);
    return {
      settings: {
        weeklyAllowance: Number.isFinite(rawAllowance) && rawAllowance >= 0 ? rawAllowance : 0,
        currency: candidate.settings.currency || 'PHP',
        theme: candidate.settings.theme === 'dark' ? 'dark' : 'light',
        weekStartsOn: candidate.settings.weekStartsOn === 0 ? 0 : 1,
        hasDismissedBackupHint: Boolean(candidate.settings.hasDismissedBackupHint),
      },
      goals: Array.isArray(candidate.goals) ? candidate.goals : [],
      challenges: Array.isArray(candidate.challenges) ? candidate.challenges : [],
      priceBook: Array.isArray(candidate.priceBook) ? candidate.priceBook : [],
      checkList: Array.isArray(candidate.checkList) ? candidate.checkList : [],
      bunny: normalizeBunny(candidate.bunny),
      transactions: Array.isArray(candidate.transactions) ? candidate.transactions : [],
    };
  } catch {
    return null;
  }
}
