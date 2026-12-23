import { SeededRandom } from '../core/seededRandom';
import { COURIERS } from '../data/gameData';

/**
 * Weekly league: the player races 19 rival chefs for league points. Rivals are simulated (deterministic per week),
 * so the table is the same every time it is opened and moves as the week goes by. Pure functions, no storage.
 */
const DAY = 86400000;
export const WEEK = 7 * DAY;
/** week number, weeks start on Monday 00:00 UTC */
export const weekId = (now: number) => Math.floor((now / DAY + 3) / 7);
export const weekStart = (week: number) => (week * 7 - 3) * DAY;

const RIVALS = ['Kebapçı Ali', 'Pizza Ustası', 'Suşi Kral', 'Tatlı Ece', 'Burger Can', 'Taco Tito', 'Krep Lili', 'Döner Deniz',
  'Usta Mert', 'Çılgın Aşçı', 'Hızlı Kurye', 'Lezzet Avcısı', 'Şef Zeynep', 'Mangalcı Ozan', 'Noodle Nina', 'Köri Kerem',
  'Fırıncı Selin', 'Sos Ustası', 'Baharat Bora'];
const AVATARS = COURIERS.map((c) => c.id).slice(1);

export interface LeagueRow { name: string; points: number; me: boolean; avatar: string }

/** rival points at time `now`: each rival has a weekly pace; they all grow through the week */
export function leagueTable(week: number, myPoints: number, now: number, myName: string, myAvatar: string): LeagueRow[] {
  const t = Math.min(1, Math.max(0, (now - weekStart(week)) / WEEK));
  const rows: LeagueRow[] = RIVALS.map((name, i) => {
    const rng = new SeededRandom(week * 97 + i * 13 + 7);
    const pace = 600 + Math.pow(rng.next(), 1.6) * 7400; // a few strong rivals, many casual ones
    const shape = 0.75 + rng.next() * 0.5; // some play early, some late
    return { name, points: Math.round((pace * Math.pow(t, shape)) / 10) * 10, me: false, avatar: AVATARS[i % AVATARS.length] };
  });
  rows.push({ name: myName, points: myPoints, me: true, avatar: myAvatar });
  return rows.sort((a, b) => b.points - a.points || (a.me ? -1 : 1)); // ties go to the player
}

export const rankOf = (rows: LeagueRow[]) => rows.findIndex((r) => r.me) + 1;

/** gems for the final rank of a week */
export const leagueReward = (rank: number) => (rank === 1 ? 50 : rank === 2 ? 30 : rank === 3 ? 20 : rank <= 10 ? 10 : 0);

/** points for a won level: a fast, clean finish scores more; replays score less */
export const levelPoints = (rating: number, movesLeft: number, first: boolean) => Math.round((100 + rating * 50 + movesLeft * 15) * (first ? 1 : 0.4));
