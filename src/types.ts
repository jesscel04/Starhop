export type TabId = 'home' | 'challenges' | 'add' | 'check' | 'goals' | 'history';

export type ExpenseCategory = 'Food' | 'Transport' | 'School' | 'Fun' | 'Other';

export type TransactionType =
  | 'expense'
  | 'income'
  | 'savings_deposit'
  | 'savings_withdrawal';

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  category: ExpenseCategory | 'Allowance' | 'Savings';
  note: string;
  date: string; // YYYY-MM-DD
  createdAt: number;
  goalId?: string;
  challengeId?: string;
  stepIndex?: number;
}

export interface SavingsGoal {
  id: string;
  name: string;
  target: number;
  saved: number;
  weeklyPace: number; // used to compute impulse withdrawal setback
  createdAt: number;
}

export type ChallengeFrequency = 'daily' | 'weekly' | 'monthly';
export type ChallengeDirection = 'down' | 'up' | 'same';

export interface SavingsChallenge {
  id: string;
  name: string;
  frequency: ChallengeFrequency;
  startAmount: number;
  stepAmount: number;
  direction: ChallengeDirection;
  periods: number;
  startDate: string; // YYYY-MM-DD
  completedIndices: number[];
  deductFromAllowance: boolean;
  linkedGoalId?: string;
  createdAt: number;
}

export interface PriceBookItem {
  code: string; // barcode or QR identifier
  name: string;
  price: number;
  category: ExpenseCategory;
  updatedAt: number;
}

export interface CheckListItem {
  id: string;
  code?: string;
  name: string;
  price: number;
  qty: number;
  category: ExpenseCategory;
  selected: boolean;
}

export type CurrencyCode = 'PHP' | 'USD' | 'EUR' | 'JPY' | 'GBP';

export interface AppSettings {
  weeklyAllowance: number;
  currency: CurrencyCode;
  theme: 'light' | 'dark';
  weekStartsOn: 0 | 1; // 0 = Sunday, 1 = Monday
  hasDismissedBackupHint: boolean;
}

export type BunnyHat = 'none' | 'bow' | 'sprout' | 'beret' | 'crown' | 'halo';
export type BunnyCharm = 'star' | 'locket' | 'scarf' | 'bell';
export type BunnySeat = 'moon' | 'cloud' | 'ring' | 'aurora';

export interface BunnyState {
  name: string;
  hat: BunnyHat;
  charm: BunnyCharm;
  seat: BunnySeat;
  unlockedItems: string[];
  spentStardust: number;
  bonusStardust: number;
  petCount: number;
  impulseResists: number;
  treatsGiven: number;
  lastTreatDate?: string; // YYYY-MM-DD
}

export interface StarhopState {
  transactions: Transaction[];
  goals: SavingsGoal[];
  challenges: SavingsChallenge[];
  priceBook: PriceBookItem[];
  checkList: CheckListItem[];
  bunny: BunnyState;
  settings: AppSettings;
}
