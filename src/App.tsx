import { useCallback, useEffect, useState } from 'react';
import {
  Calculator,
  Clock,
  Download,
  Home,
  Moon,
  Plus,
  ScanBarcode,
  Settings,
  Sun,
  Target,
  WifiOff,
} from 'lucide-react';
import type {
  AppSettings,
  BunnyCharm,
  BunnyHat,
  BunnySeat,
  CheckListItem,
  ExpenseCategory,
  PriceBookItem,
  SavingsChallenge,
  StarhopState,
  TabId,
  Transaction,
  TransactionType,
} from './types';
import { computeStepAmount, getFrequencyUnit, makeId, toLocalDateISO } from './lib/format';
import { computeStardust } from './lib/bunny';
import {
  createEmptyState,
  createStarterState,
  exportStateAsJSON,
  exportTransactionsAsCSV,
  loadState,
  parseImportedJSON,
  saveState,
} from './lib/storage';
import { useOnlineStatus, usePWAInstall } from './hooks/usePWAInstall';
import { BrandMark, StarSpark } from './components/CosmicBunny';
import { HomeView } from './components/HomeView';
import { AddExpenseView } from './components/AddExpenseView';
import { ChallengesView } from './components/ChallengesView';
import { GoalsView } from './components/GoalsView';
import { HistoryView } from './components/HistoryView';
import { SpendCheckView } from './components/SpendCheckView';
import { SettingsSheet } from './components/SettingsSheet';
import { BunnyRoomSheet } from './components/BunnyRoomSheet';

const MOBILE_NAV_ITEMS: { id: TabId; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'challenges', label: 'Challenges', icon: StarSpark as unknown as typeof Home },
  { id: 'add', label: 'Add', icon: Plus },
  { id: 'goals', label: 'Goals', icon: Target },
  { id: 'history', label: 'History', icon: Clock },
];

const DESKTOP_NAV_ITEMS: { id: TabId; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'check', label: 'Spend check', icon: Calculator },
  { id: 'challenges', label: 'Challenges', icon: StarSpark as unknown as typeof Home },
  { id: 'add', label: 'Add', icon: Plus },
  { id: 'goals', label: 'Goals', icon: Target },
  { id: 'history', label: 'History', icon: Clock },
];

function triggerDownload(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function App() {
  const [state, setState] = useState<StarhopState>(() => loadState());
  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [focusChallengeId, setFocusChallengeId] = useState<string | null>(null);
  const [checkInitialMode, setCheckInitialMode] = useState<'calc' | 'scan'>('calc');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [bunnyRoomOpen, setBunnyRoomOpen] = useState(false);
  const [toast, setToast] = useState<{ message: string; undo?: () => void } | null>(null);

  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, install } = usePWAInstall();

  // Persist locally on every change
  useEffect(() => {
    saveState(state);
  }, [state]);

  // Sync Tailwind dark mode class & theme-color meta tag
  useEffect(() => {
    const isDark = state.settings.theme === 'dark';
    document.documentElement.classList.toggle('dark', isDark);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', isDark ? '#1C1020' : '#502D55');
  }, [state.settings.theme]);

  const showToast = useCallback((message: string, undo?: () => void) => {
    setToast({ message, undo });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3600);
    return () => window.clearTimeout(t);
  }, [toast]);

  const handleNavigate = (tab: TabId, challengeId?: string) => {
    if (challengeId) setFocusChallengeId(challengeId);
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenCheck = (mode: 'calc' | 'scan') => {
    setCheckInitialMode(mode);
    setActiveTab('check');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleUpdateSettings = (patch: Partial<AppSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  };

  const handleSaveEntry = (entry: {
    type: TransactionType;
    amount: number;
    category: ExpenseCategory | 'Allowance' | 'Savings';
    note: string;
    date: string;
    goalId?: string;
  }) => {
    const newTx: Transaction = {
      id: makeId('tx'),
      ...entry,
      createdAt: Date.now(),
    };
    setState((prev) => ({
      ...prev,
      transactions: [newTx, ...prev.transactions],
      goals:
        entry.type === 'savings_deposit' && entry.goalId
          ? prev.goals.map((g) =>
              g.id === entry.goalId ? { ...g, saved: g.saved + entry.amount } : g
            )
          : prev.goals,
    }));
    showToast(
      entry.type === 'expense'
        ? 'Expense saved'
        : entry.type === 'income'
        ? 'Allowance added'
        : 'Moved to locked savings'
    );
    setActiveTab('home');
  };

  const handleDeleteTransaction = (txId: string) => {
    const prevSnapshot = state;
    const removed = state.transactions.find((t) => t.id === txId);
    if (!removed) return;

    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => t.id !== txId),
      goals:
        removed.goalId && removed.type === 'savings_deposit'
          ? prev.goals.map((g) =>
              g.id === removed.goalId ? { ...g, saved: Math.max(0, g.saved - removed.amount) } : g
            )
          : removed.goalId && removed.type === 'savings_withdrawal'
          ? prev.goals.map((g) =>
              g.id === removed.goalId ? { ...g, saved: g.saved + removed.amount } : g
            )
          : prev.goals,
    }));

    showToast('Entry removed', () => setState(prevSnapshot));
  };

  const handleToggleChallengeStep = (challengeId: string, stepIndex: number) => {
    setState((prev) => {
      const ch = prev.challenges.find((c) => c.id === challengeId);
      if (!ch) return prev;
      const isDone = ch.completedIndices.includes(stepIndex);
      const amount = computeStepAmount(ch.startAmount, ch.stepAmount, ch.direction, stepIndex);
      const nextCompleted = isDone
        ? ch.completedIndices.filter((i) => i !== stepIndex)
        : [...ch.completedIndices, stepIndex].sort((a, b) => a - b);

      let nextGoals = prev.goals;
      if (ch.linkedGoalId) {
        nextGoals = prev.goals.map((g) => {
          if (g.id !== ch.linkedGoalId) return g;
          return {
            ...g,
            saved: isDone ? Math.max(0, g.saved - amount) : g.saved + amount,
          };
        });
      }

      let nextTx = prev.transactions;
      if (isDone) {
        nextTx = prev.transactions.filter(
          (t) => !(t.challengeId === challengeId && t.stepIndex === stepIndex)
        );
      } else if (ch.deductFromAllowance && amount > 0) {
        const unitCap =
          getFrequencyUnit(ch.frequency).charAt(0).toUpperCase() +
          getFrequencyUnit(ch.frequency).slice(1);
        nextTx = [
          {
            id: makeId('tx'),
            type: 'savings_deposit',
            amount,
            category: 'Savings',
            note: `${ch.name} · ${unitCap} ${stepIndex + 1}`,
            date: toLocalDateISO(new Date()),
            createdAt: Date.now(),
            goalId: ch.linkedGoalId,
            challengeId: ch.id,
            stepIndex,
          },
          ...prev.transactions,
        ];
      }

      return {
        ...prev,
        challenges: prev.challenges.map((c) =>
          c.id === challengeId ? { ...c, completedIndices: nextCompleted } : c
        ),
        goals: nextGoals,
        transactions: nextTx,
      };
    });
  };

  const handleCreateChallenge = (
    input: Omit<SavingsChallenge, 'id' | 'completedIndices' | 'createdAt'>
  ): string => {
    const id = makeId('ch');
    const created: SavingsChallenge = {
      ...input,
      id,
      completedIndices: [],
      createdAt: Date.now(),
    };
    setState((prev) => ({
      ...prev,
      challenges: [created, ...prev.challenges],
    }));
    showToast(`Created "${created.name}"`);
    return id;
  };

  const handleDeleteChallenge = (challengeId: string) => {
    const prevSnapshot = state;
    setState((prev) => ({
      ...prev,
      challenges: prev.challenges.filter((c) => c.id !== challengeId),
    }));
    showToast('Challenge deleted', () => setState(prevSnapshot));
  };

  const handleUpdateChallengeMeta = (
    challengeId: string,
    updates: Partial<Pick<SavingsChallenge, 'deductFromAllowance' | 'linkedGoalId'>>
  ) => {
    setState((prev) => ({
      ...prev,
      challenges: prev.challenges.map((c) =>
        c.id === challengeId ? { ...c, ...updates } : c
      ),
    }));
  };

  const handleAddGoal = (goal: {
    name: string;
    target: number;
    saved: number;
    weeklyPace: number;
  }) => {
    setState((prev) => ({
      ...prev,
      goals: [
        ...prev.goals,
        {
          id: makeId('goal'),
          ...goal,
          createdAt: Date.now(),
        },
      ],
    }));
    showToast(`Goal "${goal.name}" added`);
  };

  const handleDeleteGoal = (goalId: string) => {
    const prevSnapshot = state;
    setState((prev) => ({
      ...prev,
      goals: prev.goals.filter((g) => g.id !== goalId),
      challenges: prev.challenges.map((c) =>
        c.linkedGoalId === goalId ? { ...c, linkedGoalId: undefined } : c
      ),
    }));
    showToast('Goal deleted', () => setState(prevSnapshot));
  };

  const handleDepositToGoal = (goalId: string, amount: number, note: string) => {
    const goal = state.goals.find((g) => g.id === goalId);
    if (!goal) return;
    setState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) => (g.id === goalId ? { ...g, saved: g.saved + amount } : g)),
      transactions: [
        {
          id: makeId('tx'),
          type: 'savings_deposit',
          amount,
          category: 'Savings',
          note: `${goal.name} · ${note}`,
          date: toLocalDateISO(new Date()),
          createdAt: Date.now(),
          goalId,
        },
        ...prev.transactions,
      ],
    }));
    showToast(`Locked to ${goal.name}`);
  };

  const handleWithdrawFromGoal = (goalId: string, amount: number, reason: string) => {
    const goal = state.goals.find((g) => g.id === goalId);
    if (!goal) return;
    setState((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === goalId ? { ...g, saved: Math.max(0, g.saved - amount) } : g
      ),
      transactions: [
        {
          id: makeId('tx'),
          type: 'savings_withdrawal',
          amount,
          category: 'Savings',
          note: `${goal.name} · ${reason}`,
          date: toLocalDateISO(new Date()),
          createdAt: Date.now(),
          goalId,
        },
        ...prev.transactions,
      ],
    }));
    showToast(`Withdrew from ${goal.name}`);
  };

  const handleExportJSON = () => {
    triggerDownload(
      exportStateAsJSON(state),
      `starhop-backup-${toLocalDateISO()}.json`,
      'application/json'
    );
    showToast('JSON backup downloaded');
  };

  const handleExportCSV = () => {
    triggerDownload(
      exportTransactionsAsCSV(state),
      `starhop-transactions-${toLocalDateISO()}.csv`,
      'text/csv'
    );
    showToast('CSV exported');
  };

  const handleImportJSON = (raw: string): boolean => {
    const parsed = parseImportedJSON(raw);
    if (!parsed) return false;
    setState(parsed);
    showToast('Backup restored');
    return true;
  };

  const handleUpsertCheckItem = (item: Omit<CheckListItem, 'id'> & { id?: string }) => {
    setState((prev) => {
      if (item.code) {
        const existing = prev.checkList.find((c) => c.code === item.code);
        if (existing) {
          return {
            ...prev,
            checkList: prev.checkList.map((c) =>
              c.id === existing.id
                ? { ...c, qty: c.qty + item.qty, selected: true, price: item.price }
                : c
            ),
          };
        }
      }
      return {
        ...prev,
        checkList: [{ ...item, id: item.id ?? makeId('chk') }, ...prev.checkList],
      };
    });
  };

  const handleUpdateCheckQty = (id: string, delta: number) => {
    setState((prev) => ({
      ...prev,
      checkList: prev.checkList
        .map((c) => (c.id === id ? { ...c, qty: Math.max(0, c.qty + delta) } : c))
        .filter((c) => c.qty > 0),
    }));
  };

  const handleToggleCheckSelected = (id: string) => {
    setState((prev) => ({
      ...prev,
      checkList: prev.checkList.map((c) =>
        c.id === id ? { ...c, selected: !c.selected } : c
      ),
    }));
  };

  const handleRemoveCheckItem = (id: string) => {
    setState((prev) => ({
      ...prev,
      checkList: prev.checkList.filter((c) => c.id !== id),
    }));
  };

  const handleClearCheckList = () => {
    setState((prev) => ({ ...prev, checkList: [] }));
  };

  const handleSavePriceBook = (entry: Omit<PriceBookItem, 'updatedAt'>) => {
    setState((prev) => {
      const rest = prev.priceBook.filter((p) => p.code !== entry.code);
      return {
        ...prev,
        priceBook: [{ ...entry, updatedAt: Date.now() }, ...rest],
      };
    });
  };

  const handleDeletePriceBook = (code: string) => {
    setState((prev) => ({
      ...prev,
      priceBook: prev.priceBook.filter((p) => p.code !== code),
    }));
  };

  const handleLogCheckedItems = (items: CheckListItem[]) => {
    const today = toLocalDateISO(new Date());
    const now = Date.now();
    const newTxs: Transaction[] = items.map((item, idx) => ({
      id: makeId('tx'),
      type: 'expense',
      amount: Math.round(item.price * item.qty * 100) / 100,
      category: item.category,
      note: item.qty > 1 ? `${item.name} (x${item.qty})` : item.name,
      date: today,
      createdAt: now - idx,
    }));
    const removedIds = new Set(items.map((i) => i.id));
    setState((prev) => ({
      ...prev,
      transactions: [...newTxs, ...prev.transactions],
      checkList: prev.checkList.filter((c) => !removedIds.has(c.id)),
    }));
    showToast(`Logged ${items.length} ${items.length === 1 ? 'item' : 'items'}`);
    setActiveTab('home');
  };

  const handlePetBunny = () => {
    setState((prev) => ({
      ...prev,
      bunny: {
        ...prev.bunny,
        petCount: prev.bunny.petCount + 1,
      },
    }));
  };

  const handleGiveTreat = () => {
    const today = toLocalDateISO(new Date());
    setState((prev) => {
      const firstToday = prev.bunny.lastTreatDate !== today;
      return {
        ...prev,
        bunny: {
          ...prev.bunny,
          treatsGiven: prev.bunny.treatsGiven + 1,
          lastTreatDate: today,
          bonusStardust: prev.bunny.bonusStardust + (firstToday ? 5 : 0),
        },
      };
    });
  };

  const handleRenameBunny = (name: string) => {
    setState((prev) => ({
      ...prev,
      bunny: { ...prev.bunny, name },
    }));
    showToast(`Renamed bunny to ${name}`);
  };

  const handleImpulseResist = () => {
    setState((prev) => ({
      ...prev,
      bunny: {
        ...prev.bunny,
        impulseResists: prev.bunny.impulseResists + 1,
        bonusStardust: prev.bunny.bonusStardust + 5,
      },
    }));
  };

  const handleEquipOrUnlock = (
    slot: 'hat' | 'charm' | 'seat',
    key: string,
    id: BunnyHat | BunnyCharm | BunnySeat,
    cost: number
  ) => {
    setState((prev) => {
      const alreadyUnlocked = prev.bunny.unlockedItems.includes(key);
      if (!alreadyUnlocked) {
        const currentDust = computeStardust(prev).available;
        if (currentDust < cost) return prev;
      }
      return {
        ...prev,
        bunny: {
          ...prev.bunny,
          [slot]: id,
          unlockedItems: alreadyUnlocked
            ? prev.bunny.unlockedItems
            : [...prev.bunny.unlockedItems, key],
          spentStardust: alreadyUnlocked
            ? prev.bunny.spentStardust
            : prev.bunny.spentStardust + cost,
        },
      };
    });
  };

  const availableStardust = computeStardust(state).available;

  return (
    <div className="cosmic-canvas min-h-dvh">
      <div className="mx-auto flex min-h-dvh max-w-6xl">
        {/* Desktop left sidebar rail */}
        <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between lg:border-r lg:border-[#E6D5DD]/80 lg:bg-white/60 lg:p-6 lg:backdrop-blur-md dark:lg:border-[#3B2541] dark:lg:bg-[#221327]/75">
          <div>
            <div className="flex items-center gap-2.5">
              <BrandMark className="h-9 w-9 shrink-0" />
              <span className="font-display text-xl font-bold tracking-tight text-[#2E1B32] whitespace-nowrap dark:text-[#F8F4E9]">
                Starhop
              </span>
            </div>

            <nav className="mt-8 space-y-1.5" aria-label="Main navigation">
              {DESKTOP_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`flex min-h-[46px] w-full items-center gap-3 rounded-2xl px-4 text-sm font-semibold transition cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#502D55] text-white shadow-sm'
                        : 'text-[#5D3E61] hover:bg-[#EFE3E8] hover:text-[#2E1B32] dark:text-[#D1B5C2] dark:hover:bg-[#35213B] dark:hover:text-white'
                    }`}
                  >
                    <Icon className="h-4.5 w-4.5 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setBunnyRoomOpen(true)}
              className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-2xl bg-[#F6DBC0] px-3.5 text-xs font-semibold text-[#502D55] transition hover:bg-[#EFCDA9] dark:bg-[#43283B] dark:text-[#F6DBC0] cursor-pointer whitespace-nowrap"
            >
              <span className="inline-flex items-center gap-1.5">
                <StarSpark className="h-3.5 w-3.5 text-[#935073] dark:text-[#F6DBC0]" />
                {state.bunny.name}&apos;s room
              </span>
              <span className="tabular-nums opacity-85">{availableStardust}</span>
            </button>
            {isInstallable && !isInstalled && (
              <button
                type="button"
                onClick={install}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl bg-[#F6DBC0] px-3 text-xs font-semibold text-[#502D55] transition hover:bg-[#EFCDA9] dark:bg-[#43283B] dark:text-[#F6DBC0] cursor-pointer whitespace-nowrap"
              >
                <Download className="h-4 w-4" />
                Install App
              </button>
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  handleUpdateSettings({
                    theme: state.settings.theme === 'dark' ? 'light' : 'dark',
                  })
                }
                aria-label="Toggle theme"
                className="flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-2xl bg-white/80 text-xs font-semibold text-[#502D55] transition hover:bg-white dark:bg-[#321F38] dark:text-[#F6DBC0] soft-card cursor-pointer"
              >
                {state.settings.theme === 'dark' ? (
                  <Sun className="h-4 w-4" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
                {state.settings.theme === 'dark' ? 'Day' : 'Night'}
              </button>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                aria-label="Open settings and backup"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-2xl bg-white/80 text-[#502D55] transition hover:bg-white dark:bg-[#321F38] dark:text-[#F6DBC0] soft-card cursor-pointer"
              >
                <Settings className="h-4.5 w-4.5" />
              </button>
            </div>
          </div>
        </aside>

        {/* Main content column */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Compact mobile top bar (48px) */}
          <header className="sticky top-0 z-30 flex h-12 items-center justify-between gap-4 bg-[#F8F4E9]/85 px-4 backdrop-blur-md lg:hidden dark:bg-[#1C1020]/85">
            <button
              type="button"
              onClick={() => handleNavigate('home')}
              className="flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BrandMark className="h-7 w-7 shrink-0" />
              <span className="font-display text-lg font-bold tracking-tight text-[#2E1B32] dark:text-[#F8F4E9]">
                Starhop
              </span>
            </button>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => handleOpenCheck('scan')}
                aria-label="Open spend check and barcode scanner"
                className={`flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl transition cursor-pointer ${
                  activeTab === 'check'
                    ? 'bg-[#F6DBC0] text-[#502D55] dark:bg-[#43283B] dark:text-[#F6DBC0]'
                    : 'text-[#502D55] hover:bg-white/70 dark:text-[#F6DBC0] dark:hover:bg-[#321F38]'
                }`}
              >
                <ScanBarcode className="h-4.5 w-4.5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  handleUpdateSettings({
                    theme: state.settings.theme === 'dark' ? 'light' : 'dark',
                  })
                }
                aria-label="Toggle theme"
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[#502D55] hover:bg-white/70 dark:text-[#F6DBC0] dark:hover:bg-[#321F38] cursor-pointer"
              >
                {state.settings.theme === 'dark' ? (
                  <Sun className="h-4.5 w-4.5" />
                ) : (
                  <Moon className="h-4.5 w-4.5" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                aria-label="Open settings and backup"
                className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-[#502D55] hover:bg-white/70 dark:text-[#F6DBC0] dark:hover:bg-[#321F38] cursor-pointer"
              >
                <Settings className="h-4.5 w-4.5" />
              </button>
            </div>
          </header>

          {/* Main scrollable view */}
          <main className="flex-1 px-4 pt-4 pb-24 sm:px-6 lg:px-8 lg:py-8">
            {activeTab === 'home' && (
              <HomeView
                state={state}
                onNavigate={handleNavigate}
                onOpenCheck={handleOpenCheck}
                onOpenBunnyRoom={() => setBunnyRoomOpen(true)}
                onPetBunny={handlePetBunny}
                onUpdateAllowance={(amount) => {
                  handleUpdateSettings({ weeklyAllowance: amount });
                  showToast('Weekly allowance updated');
                }}
                onToggleChallengeStep={handleToggleChallengeStep}
              />
            )}

            {activeTab === 'check' && (
              <SpendCheckView
                state={state}
                initialMode={checkInitialMode}
                onLogExpense={(amount, category, note) => {
                  handleSaveEntry({
                    type: 'expense',
                    amount,
                    category,
                    note,
                    date: toLocalDateISO(new Date()),
                  });
                }}
                onLogCheckedItems={handleLogCheckedItems}
                onUpsertCheckItem={handleUpsertCheckItem}
                onUpdateCheckQty={handleUpdateCheckQty}
                onToggleCheckSelected={handleToggleCheckSelected}
                onRemoveCheckItem={handleRemoveCheckItem}
                onClearCheckList={handleClearCheckList}
                onSavePriceBook={handleSavePriceBook}
                onDeletePriceBook={handleDeletePriceBook}
              />
            )}

            {activeTab === 'add' && (
              <AddExpenseView
                currency={state.settings.currency}
                goals={state.goals}
                onSave={handleSaveEntry}
                onClose={() => handleNavigate('home')}
              />
            )}

            {activeTab === 'challenges' && (
              <ChallengesView
                challenges={state.challenges}
                goals={state.goals}
                currency={state.settings.currency}
                bunny={state.bunny}
                initialChallengeId={focusChallengeId}
                onClearInitialId={() => setFocusChallengeId(null)}
                onToggleStep={handleToggleChallengeStep}
                onCreateChallenge={handleCreateChallenge}
                onDeleteChallenge={handleDeleteChallenge}
                onUpdateChallengeMeta={handleUpdateChallengeMeta}
              />
            )}

            {activeTab === 'goals' && (
              <GoalsView
                goals={state.goals}
                currency={state.settings.currency}
                bunny={state.bunny}
                onImpulseResist={handleImpulseResist}
                onAddGoal={handleAddGoal}
                onDeleteGoal={handleDeleteGoal}
                onDepositToGoal={handleDepositToGoal}
                onWithdrawFromGoal={handleWithdrawFromGoal}
              />
            )}

            {activeTab === 'history' && (
              <HistoryView
                transactions={state.transactions}
                currency={state.settings.currency}
                weekStartsOn={state.settings.weekStartsOn}
                bunny={state.bunny}
                onDeleteTransaction={handleDeleteTransaction}
                onExportCSV={handleExportCSV}
              />
            )}
          </main>
        </div>
      </div>

      {/* Mobile bottom tab bar (64px) — stays under 15% aggregate sticky height */}
      <nav
        aria-label="Mobile navigation"
        className="pb-safe fixed right-0 bottom-0 left-0 z-40 border-t border-[#E8D9E0] bg-white/92 backdrop-blur-md lg:hidden dark:border-[#3A2440] dark:bg-[#221327]/92"
      >
        <div className="mx-auto grid h-16 max-w-lg grid-cols-5 items-center px-1">
          {MOBILE_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl transition cursor-pointer ${
                  active
                    ? 'text-[#502D55] dark:text-[#F6DBC0]'
                    : 'text-[#7A5878] hover:text-[#2E1B32] dark:text-[#B599AA] dark:hover:text-white'
                }`}
              >
                <Icon className={`h-5 w-5 ${active ? 'stroke-[2.4]' : 'stroke-[1.9]'}`} />
                <span className="text-[11px] font-semibold tracking-tight whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Offline banner */}
      {!isOnline && (
        <div className="fixed bottom-20 left-4 z-50 flex items-center gap-2 rounded-xl bg-[#3A2440] px-3.5 py-2 text-xs font-medium text-white shadow-lg lg:bottom-5">
          <WifiOff className="h-3.5 w-3.5 text-[#F6DBC0]" />
          Offline — saved on this device
        </div>
      )}

      {/* Action toast with optional undo */}
      {toast && (
        <div
          role="status"
          className="animate-gentle-pop fixed right-4 bottom-20 z-50 flex items-center gap-3 rounded-2xl bg-[#2E1B32] px-4 py-3 text-sm font-medium text-white shadow-xl lg:bottom-6 dark:bg-[#F8F4E9] dark:text-[#2E1B32]"
        >
          <span>{toast.message}</span>
          {toast.undo && (
            <button
              type="button"
              onClick={() => {
                toast.undo?.();
                setToast(null);
              }}
              className="rounded-lg bg-white/15 px-2.5 py-1 text-xs font-semibold text-[#F6DBC0] hover:bg-white/25 dark:bg-[#502D55]/15 dark:text-[#935073] cursor-pointer"
            >
              Undo
            </button>
          )}
        </div>
      )}

      <SettingsSheet
        open={settingsOpen}
        settings={state.settings}
        onClose={() => setSettingsOpen(false)}
        onUpdateSettings={handleUpdateSettings}
        onExportJSON={handleExportJSON}
        onExportCSV={handleExportCSV}
        onImportJSON={handleImportJSON}
        onResetDemo={() => {
          setState(createStarterState());
          showToast('Starter data restored');
        }}
        onClearAll={() => {
          setState(createEmptyState());
          showToast('Started fresh with empty data');
        }}
      />

      <BunnyRoomSheet
        open={bunnyRoomOpen}
        state={state}
        onClose={() => setBunnyRoomOpen(false)}
        onPet={handlePetBunny}
        onGiveTreat={handleGiveTreat}
        onRename={handleRenameBunny}
        onEquipOrUnlock={handleEquipOrUnlock}
      />
    </div>
  );
}
