import type { BunnyCharm, BunnyHat, BunnySeat, StarhopState } from '../types';
import { addDaysISO, getStartOfWeekISO, toLocalDateISO } from './format';

export interface ClosetItem {
  key: string; // e.g. 'hat:crown'
  slot: 'hat' | 'charm' | 'seat';
  id: BunnyHat | BunnyCharm | BunnySeat;
  label: string;
  cost: number;
  hint: string;
}

export const CLOSET_ITEMS: ClosetItem[] = [
  // Hats
  { key: 'hat:none', slot: 'hat', id: 'none', label: 'Bare ears', cost: 0, hint: 'Natural fluffy ears' },
  { key: 'hat:bow', slot: 'hat', id: 'bow', label: 'Star bow', cost: 0, hint: 'Starter gift' },
  { key: 'hat:sprout', slot: 'hat', id: 'sprout', label: 'Tiny sprout', cost: 25, hint: 'Growing savings' },
  { key: 'hat:beret', slot: 'hat', id: 'beret', label: 'Plum beret', cost: 45, hint: 'Cozy artist vibe' },
  { key: 'hat:crown', slot: 'hat', id: 'crown', label: 'Moon crown', cost: 80, hint: 'Royal saver' },
  { key: 'hat:halo', slot: 'hat', id: 'halo', label: 'Star halo', cost: 110, hint: 'Pure stardust' },

  // Charms
  { key: 'charm:star', slot: 'charm', id: 'star', label: 'Mauve star', cost: 0, hint: 'Starter charm' },
  { key: 'charm:scarf', slot: 'charm', id: 'scarf', label: 'Peach scarf', cost: 30, hint: 'Warm & snug' },
  { key: 'charm:bell', slot: 'charm', id: 'bell', label: 'Lucky bell', cost: 50, hint: 'Rings on saves' },
  { key: 'charm:locket', slot: 'charm', id: 'locket', label: 'Moon locket', cost: 75, hint: 'Keeps goals safe' },

  // Seats / Backdrops
  { key: 'seat:moon', slot: 'seat', id: 'moon', label: 'Crescent moon', cost: 0, hint: 'Classic perch' },
  { key: 'seat:cloud', slot: 'seat', id: 'cloud', label: 'Cream cloud', cost: 35, hint: 'Extra pillowy' },
  { key: 'seat:ring', slot: 'seat', id: 'ring', label: 'Saturn ring', cost: 65, hint: 'Orbiting in style' },
  { key: 'seat:aurora', slot: 'seat', id: 'aurora', label: 'Dusk halo', cost: 95, hint: 'Violet dusk glow' },
];

export interface StardustBreakdown {
  fromChallenges: number;
  fromGoals: number;
  fromWeekStars: number;
  fromBonus: number;
  earnedTotal: number;
  spent: number;
  available: number;
}

export function computeStardust(state: StarhopState): StardustBreakdown {
  const challengeSteps = state.challenges.reduce(
    (acc, c) => acc + c.completedIndices.length,
    0
  );
  const fromChallenges = challengeSteps * 20;

  const totalLocked = state.goals.reduce((acc, g) => acc + g.saved, 0);
  const fromGoals = Math.floor(totalLocked / 100) * 2;

  // Under-budget days this week
  const todayISO = toLocalDateISO(new Date());
  const weekStartISO = getStartOfWeekISO(new Date(), state.settings.weekStartsOn);
  const bonusWeek = state.transactions
    .filter((t) => t.date >= weekStartISO && t.date <= todayISO && t.type === 'income')
    .reduce((acc, t) => acc + t.amount, 0);
  const totalBudget = state.settings.weeklyAllowance + bonusWeek;
  const dailyCap = totalBudget / 7;

  let weekStars = 0;
  if (totalBudget > 0) {
    for (let i = 0; i < 7; i++) {
      const iso = addDaysISO(weekStartISO, i);
      if (iso > todayISO) continue;
      const spent = state.transactions
        .filter((t) => t.date === iso && t.type === 'expense')
        .reduce((acc, t) => acc + t.amount, 0);
      if (spent <= dailyCap) weekStars += 1;
    }
  }
  const fromWeekStars = weekStars * 10;

  const fromBonus = state.bunny.bonusStardust;
  const earnedTotal = fromChallenges + fromGoals + fromWeekStars + fromBonus;
  const spent = state.bunny.spentStardust;
  const available = Math.max(0, earnedTotal - spent);

  return {
    fromChallenges,
    fromGoals,
    fromWeekStars,
    fromBonus,
    earnedTotal,
    spent,
    available,
  };
}

export interface BunnyStamp {
  id: string;
  title: string;
  desc: string;
  earned: boolean;
}

export function computeBunnyStamps(state: StarhopState): BunnyStamp[] {
  const totalSteps = state.challenges.reduce((acc, c) => acc + c.completedIndices.length, 0);
  const totalLocked = state.goals.reduce((acc, g) => acc + g.saved, 0);
  const hasReverse = state.challenges.some((c) => c.direction === 'down' && c.completedIndices.length >= 1);

  return [
    {
      id: 'first_hop',
      title: 'First hop',
      desc: 'Pet your bunny companion',
      earned: state.bunny.petCount >= 1,
    },
    {
      id: 'reverse_starter',
      title: 'Reverse star',
      desc: 'Save a step in a countdown challenge',
      earned: hasReverse,
    },
    {
      id: 'pause_pro',
      title: 'Impulse dodger',
      desc: 'Tap Keep saving after pausing',
      earned: state.bunny.impulseResists >= 1,
    },
    {
      id: 'cookie_friend',
      title: 'Cookie buddy',
      desc: 'Share a star cookie treat',
      earned: state.bunny.treatsGiven >= 1,
    },
    {
      id: 'five_steps',
      title: 'Steady stepper',
      desc: 'Complete 5 challenge steps',
      earned: totalSteps >= 5,
    },
    {
      id: 'vault_keeper',
      title: 'Vault keeper',
      desc: 'Lock away at least 3,000 in goals',
      earned: totalLocked >= 3000,
    },
  ];
}

export const PET_LINES = [
  'Boop! You are doing amazing.',
  'Tiny steps stack into big stars!',
  'I am guarding your locked vault.',
  'Proud of you for checking first!',
  'Ear wiggle for good saving habits!',
  'Future you is cheering right now.',
];

export function getBunnyLine(
  bunnyName: string,
  context: 'safe' | 'stretch' | 'over' | 'pet' | 'treat'
): string {
  if (context === 'treat') return `${bunnyName} munched the star cookie happily!`;
  if (context === 'over') return `Easy does it — let's pause and reset together.`;
  if (context === 'stretch') return `Close watch today! Future you loves smart choices.`;
  if (context === 'pet') {
    return PET_LINES[Math.floor(Math.random() * PET_LINES.length)];
  }
  return `${bunnyName} is hopping with joy — right on pace!`;
}
