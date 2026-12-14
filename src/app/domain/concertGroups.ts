import type { Concert, ConcertLotteryRound, Status, Tour } from '@/domain/types';

export const newConcertId = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export const getConcertDefaults = (tour: Tour): NonNullable<Tour['concertDefaults']> => {
  if (tour.concertDefaults) return tour.concertDefaults;
  // Legacy tours: suggest the latest entered venue/price, but never change existing dates.
  const last = tour.concerts?.[tour.concerts.length - 1];
  return { venue: last?.venue || '', price: last?.price || 0, saleLink: last?.saleLink || '' };
};

export const makeConcert = (tour: Tour, date: string): Concert => ({
  ...getConcertDefaults(tour), id: newConcertId(), date: date || 'TBD', concertAt: date || null,
  status: '発売前', isParticipated: false, imageIds: [], lotteryHistory: [], setlist: [], goods: [],
});

export type RoundStatus = Extract<Status, '発売前' | '検討中' | '抽選中'>;
export const isRoundEligible = (c: Concert, roundId?: string) => {
  if (c.status === '参戦予定' || c.status === '参戦済み') return false;
  // Do not overwrite an outstanding application with another round.
  if (c.status === '抽選中') return !!roundId && c.lotteryRoundId === roundId;
  return true;
};

export const applyLotteryRound = (tour: Tour, round: ConcertLotteryRound, ids: string[], status: RoundStatus): Tour => {
  const selected = new Set(ids);
  if (!tour.concerts.some(c => selected.has(c.id) && isRoundEligible(c, round.id))) return tour;
  const previous = tour.lotteryRounds || [];
  const old = previous.find(r => r.id === round.id);
  // Keep historical rounds and unselected applications intact. A partial change or
  // reapplication after a result creates a new round instead of rewriting their data.
  const hasResults = tour.concerts.some(c => c.lotteryHistory?.some(h => h.roundId === round.id));
  const hasUnselected = tour.concerts.some(c => c.lotteryRoundId === round.id && (!selected.has(c.id) || !isRoundEligible(c, round.id)));
  const isReapplication = tour.concerts.some(c => selected.has(c.id) && isRoundEligible(c, round.id) && c.lotteryHistory?.some(h => h.roundId === round.id));
  const changed = old && (Object.keys(round) as (keyof ConcertLotteryRound)[]).some(k => old[k] !== round[k]);
  const applied = (isReapplication || (changed && (hasResults || hasUnselected))) ? { ...round, id: newConcertId() } : round;
  return {
    ...tour,
    lotteryRounds: previous.some(r => r.id === applied.id) ? previous.map(r => r.id === applied.id ? applied : r) : [...previous, applied],
    concerts: tour.concerts.map(c => {
      if (!selected.has(c.id) || !isRoundEligible(c, round.id)) return c;
      return { ...c, lotteryRoundId: applied.id, lotteryName: applied.lotteryName, saleAt: applied.saleAt,
        deadlineAt: applied.deadlineAt, resultAt: applied.resultAt, price: applied.price, saleLink: applied.saleLink,
        status, lotteryResult: null, isParticipated: false };
    }),
  };
};
