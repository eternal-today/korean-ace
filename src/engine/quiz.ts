/**
 * 한 판 뽑기
 *  1. 복습 차례가 된 것 (지난 주제 포함) — 한 판의 60%까지
 *  2. 이번 주 주제에서 아직 만나지 않은 것 (쉬운 것부터)
 *  3. 이번 주 주제에서 이미 만난 것 (오래된 것부터)
 *  오늘의 한 판은 켜 둔 메뉴를 고르게 섞음
 */
import { Card, Config, Item, Kind, Question, RoundKind } from '../types';
import { ITEMS, KINDS } from './items';
import { makeTiles, shuffle } from './hangul';
import { dayIndex } from './srs';

const REVIEW_SHARE = 0.6;

function pick(pool: Item[], n: number, cards: Record<string, Card>, theme: number): { item: Item; isReview: boolean }[] {
  const today = dayIndex();
  const due = pool.filter(i => cards[i.id] && cards[i.id].due <= today).sort((a, b) => cards[a.id].due - cards[b.id].due || cards[a.id].box - cards[b.id].box);
  const now = pool.filter(i => i.theme === theme);
  const fresh = now.filter(i => !cards[i.id]);
  const again = pool.filter(i => cards[i.id]).sort((a, b) => (a.theme === theme ? 0 : 1) - (b.theme === theme ? 0 : 1) || cards[a.id].last - cards[b.id].last);
  const out = new Map<string, { item: Item; isReview: boolean }>();
  const add = (list: Item[], max: number, isReview: boolean) => { for (const i of list) { if (out.size >= max) break; if (!out.has(i.id)) out.set(i.id, { item: i, isReview }); } };
  add(due, Math.ceil(n * REVIEW_SHARE), true);
  add(fresh, n, false);
  add(due, n, true);
  add(again, n, true);
  return [...out.values()];
}

/** 문장 카드가 처음부터 정답 순서로 놓이지 않게 섞음 */
function deckOf(n: number, orders: number[][]): number[] {
  const all = [...Array(n).keys()];
  for (let i = 0; i < 20; i++) { const d = shuffle(all); if (!orders.some(o => o.every((v, k) => v === d[k]))) return d; }
  return all.reverse();
}

export function toQuestion(item: Item, isReview: boolean, difficulty: number): Question {
  return {
    item, isReview,
    choices: item.kind === 'spell' || item.kind === 'mean' ? shuffle(item.choices) : [],
    tiles: item.kind === 'build' ? [...item.word].map(ch => makeTiles(ch, difficulty === 1 ? 4 : 6)) : [],
    deck: item.kind === 'sent' ? deckOf(item.tokens.length, item.orders) : [],
  };
}

export function planRound(config: Config, cards: Record<string, Card>, kind: RoundKind): Question[] {
  const open = ITEMS.filter(i => i.theme <= config.theme);
  const kinds = kind === 'daily' ? KINDS.filter(k => config.mix[k]) : [kind as Kind];
  const lists = kinds.map(k => pick(open.filter(i => i.kind === k), config.count, cards, config.theme));
  const chosen: { item: Item; isReview: boolean }[] = [];
  for (let r = 0; chosen.length < config.count && lists.some(l => r < l.length); r++)
    for (const l of shuffle(lists)) if (l[r] && chosen.length < config.count) chosen.push(l[r]);
  return shuffle(chosen).map(x => toQuestion(x.item, x.isReview, config.difficulty));
}

/** 아이 홈 안내: 이번 주제에서 처음 볼 것, 복습할 것 */
export function status(config: Config, cards: Record<string, Card>) {
  const today = dayIndex();
  const open = ITEMS.filter(i => i.theme <= config.theme && config.mix[i.kind]);
  return { fresh: open.filter(i => i.theme === config.theme && !cards[i.id]).length, due: open.filter(i => cards[i.id]?.due <= today).length };
}
