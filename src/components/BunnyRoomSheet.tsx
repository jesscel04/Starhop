import React, { useMemo, useState } from 'react';
import { Check, Cookie, Heart, Lock, Pencil, Sparkles, X } from 'lucide-react';
import type { BunnyCharm, BunnyHat, BunnySeat, StarhopState } from '../types';
import { toLocalDateISO } from '../lib/format';
import {
  CLOSET_ITEMS,
  computeBunnyStamps,
  computeStardust,
  getBunnyLine,
} from '../lib/bunny';
import { CosmicBunny, StarSpark } from './CosmicBunny';

interface BunnyRoomSheetProps {
  open: boolean;
  state: StarhopState;
  onClose: () => void;
  onPet: () => void;
  onGiveTreat: () => void;
  onRename: (name: string) => void;
  onEquipOrUnlock: (slot: 'hat' | 'charm' | 'seat', key: string, id: BunnyHat | BunnyCharm | BunnySeat, cost: number) => void;
}

export const BunnyRoomSheet: React.FC<BunnyRoomSheetProps> = ({
  open,
  state,
  onClose,
  onPet,
  onGiveTreat,
  onRename,
  onEquipOrUnlock,
}) => {
  const { bunny } = state;
  const [tab, setTab] = useState<'hat' | 'charm' | 'seat' | 'stamps'>('hat');
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState(bunny.name);
  const [bubble, setBubble] = useState(`Tap ${bunny.name} for a cozy hop!`);

  const dust = useMemo(() => computeStardust(state), [state]);
  const stamps = useMemo(() => computeBunnyStamps(state), [state]);
  const todayISO = toLocalDateISO(new Date());
  const fedToday = bunny.lastTreatDate === todayISO;

  if (!open) return null;

  const handleSaveName = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nameDraft.trim().slice(0, 18);
    if (cleaned) onRename(cleaned);
    setEditingName(false);
  };

  const slotItems = CLOSET_ITEMS.filter((item) => item.slot === tab);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#170C1B]/55 backdrop-blur-xs sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Bunny companion room"
    >
      <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-[30px] bg-[#F8F4E9] p-5 shadow-2xl sm:rounded-[30px] dark:bg-[#26162B]">
        <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#D7C2CC] sm:hidden dark:bg-[#4E3256]" />

        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            {editingName ? (
              <form onSubmit={handleSaveName} className="flex items-center gap-2">
                <input
                  type="text"
                  value={nameDraft}
                  onChange={(e) => setNameDraft(e.target.value)}
                  maxLength={18}
                  autoFocus
                  className="min-h-[36px] w-36 rounded-xl bg-white px-3 text-sm font-bold text-[#2E1B32] outline-none ring-2 ring-[#935073] dark:bg-[#35213B] dark:text-[#F8F4E9]"
                />
                <button
                  type="submit"
                  className="min-h-[36px] rounded-xl bg-[#502D55] px-3 text-xs font-semibold text-[#F8F4E9] cursor-pointer"
                >
                  Save
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setNameDraft(bunny.name);
                  setEditingName(true);
                }}
                className="group flex items-center gap-1.5 text-left cursor-pointer"
              >
                <h2 className="text-2xl font-bold text-[#2E1B32] dark:text-[#F8F4E9]">
                  {bunny.name}
                </h2>
                <Pencil className="h-3.5 w-3.5 text-[#856282] transition group-hover:text-[#502D55] dark:text-[#CDB1BE]" />
              </button>
            )}
            <p className="text-xs font-medium text-[#725170] tabular-nums dark:text-[#CDB1BE]">
              {dust.available} stardust · {bunny.petCount} pets · {bunny.treatsGiven} cookies
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close bunny room"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl bg-white text-[#68486B] hover:bg-[#EFE3E8] dark:bg-[#35213B] dark:text-[#DFC6D1] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Interactive Stage */}
        <section className="relative mt-4 flex flex-col items-center overflow-hidden rounded-[26px] bg-gradient-to-br from-[#502D55] via-[#6B3B63] to-[#935073] p-5 text-center text-[#F8F4E9] hero-card-shadow">
          <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold tabular-nums">
            <StarSpark className="h-3.5 w-3.5 text-[#F6DBC0]" />
            <span>{dust.available} stardust available</span>
          </div>

          <CosmicBunny
            className="h-36 w-36"
            hat={bunny.hat}
            charm={bunny.charm}
            seat={bunny.seat}
            mood={fedToday ? 'cheer' : 'happy'}
            interactive
            label={`Pet ${bunny.name}`}
            onPet={() => {
              onPet();
              setBubble(getBunnyLine(bunny.name, 'pet'));
            }}
          />

          <p className="mt-1 min-h-[20px] text-sm font-medium text-[#F6DBC0]">{bubble}</p>

          <div className="mt-4 grid w-full grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => {
                onPet();
                setBubble(getBunnyLine(bunny.name, 'pet'));
              }}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl bg-white/15 px-3 text-sm font-semibold text-[#F8F4E9] transition hover:bg-white/25 active:scale-95 cursor-pointer"
            >
              <Heart className="h-4 w-4 text-[#F6DBC0]" />
              Pet {bunny.name}
            </button>
            <button
              type="button"
              onClick={() => {
                onGiveTreat();
                setBubble(getBunnyLine(bunny.name, 'treat'));
              }}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-2xl bg-[#F6DBC0] px-3 text-sm font-semibold text-[#502D55] transition hover:bg-[#EFCDA9] active:scale-95 cursor-pointer"
            >
              <Cookie className="h-4 w-4" />
              {fedToday ? 'Extra cookie' : 'Daily cookie (+5)'}
            </button>
          </div>
        </section>

        {/* How to earn stardust summary */}
        <p className="mt-3 text-center text-xs text-[#725170] dark:text-[#CDB1BE]">
          Earn stardust from saving challenges (+20), under-budget days (+10), daily cookies (+5), and tapping Keep saving (+5).
        </p>

        {/* Closet & Stamps Tabs */}
        <div className="mt-4 grid grid-cols-4 gap-1 rounded-2xl bg-[#ECDFE5] p-1 dark:bg-[#34203A]">
          {(
            [
              { id: 'hat', label: 'Hats' },
              { id: 'charm', label: 'Charms' },
              { id: 'seat', label: 'Seats' },
              { id: 'stamps', label: 'Stamps' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`min-h-[40px] rounded-xl text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                tab === t.id
                  ? 'bg-[#502D55] text-[#F8F4E9] shadow-sm dark:bg-[#935073]'
                  : 'text-[#664668] hover:text-[#2E1B32] dark:text-[#C9ACB9] dark:hover:text-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Closet Grid */}
        {tab !== 'stamps' ? (
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            {slotItems.map((item) => {
              const unlocked = bunny.unlockedItems.includes(item.key);
              const equipped = bunny[item.slot] === item.id;
              const canAfford = dust.available >= item.cost;

              return (
                <button
                  key={item.key}
                  type="button"
                  disabled={!unlocked && !canAfford}
                  onClick={() => {
                    onEquipOrUnlock(item.slot, item.key, item.id, item.cost);
                    setBubble(
                      unlocked
                        ? `${bunny.name} put on ${item.label}!`
                        : `Unlocked ${item.label}!`
                    );
                  }}
                  className={`flex min-h-[76px] flex-col items-start justify-between rounded-2xl p-3 text-left transition active:scale-[0.98] cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${
                    equipped
                      ? 'bg-[#F6DBC0] text-[#502D55] ring-2 ring-[#935073] dark:bg-[#43283B] dark:text-[#F6DBC0]'
                      : 'bg-white text-[#2E1B32] hover:bg-[#F3E9EC] dark:bg-[#321F38] dark:text-[#F8F4E9] dark:hover:bg-[#3F2745] soft-card'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="truncate text-sm font-bold">{item.label}</span>
                    {equipped ? (
                      <Check className="h-4 w-4 shrink-0 text-[#935073] dark:text-[#F6DBC0]" />
                    ) : !unlocked ? (
                      <Lock className="h-3.5 w-3.5 shrink-0 opacity-70" />
                    ) : null}
                  </div>
                  <div className="flex w-full items-center justify-between gap-2 text-xs opacity-85">
                    <span className="truncate">{item.hint}</span>
                    {!unlocked && (
                      <span className="inline-flex shrink-0 items-center gap-0.5 font-bold tabular-nums">
                        <Sparkles className="h-3 w-3" />
                        {item.cost}
                      </span>
                    )}
                    {unlocked && !equipped && <span className="shrink-0 font-semibold">Equip</span>}
                    {equipped && <span className="shrink-0 font-semibold">Worn</span>}
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            {stamps.map((stamp) => (
              <div
                key={stamp.id}
                className={`rounded-2xl p-3.5 ${
                  stamp.earned
                    ? 'bg-[#F6DBC0] text-[#502D55] dark:bg-[#43283B] dark:text-[#F6DBC0]'
                    : 'bg-white/60 text-[#725170] opacity-75 dark:bg-[#321F38]/60 dark:text-[#BD9FB0]'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <StarSpark className={`h-4 w-4 shrink-0 ${stamp.earned ? 'text-[#935073] dark:text-[#F6DBC0]' : 'opacity-40'}`} />
                  <span className="text-sm font-bold">{stamp.title}</span>
                </div>
                <p className="mt-1 text-xs opacity-90">{stamp.desc}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
