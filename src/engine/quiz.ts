/**
 * 한 판 뽑기
 *  1. 복습 차례가 된 것 (지난 주제, 더 쉬운 난이도에서 틀린 것 포함) — 한 판의 60%까지
 *  2. 지금 난이도에서 아직 만나지 않은 것 (쉬움은 이번 주 주제에서)
 *  3. 지금 난이도에서 이미 만난 것 (오래된 것부터)
 *  오늘의 한 판은 켜 둔 메뉴를 고르게 섞음
 */
import { Card, Config, Item, Kind, Question, RoundKind } from '../types';
import { ITEMS, KINDS } from './items';
import { shuffle } from './hangul';
import { dayIndex } from './srs';

const REVIEW_SHARE = 0.6;

/** 지금 난이도의 문제. 쉬움은 열어 둔 주제까지, 보통·어려움은 그 난이도 전부 */
const isMain = (i: Item, c: Config) => i.level === c.level && (c.level > 1 || i.theme <= c.theme);
/** 더 쉬운 난이도에서 틀렸고 아직 익히지 못한 것 → 복습에는 함께 나옴 */
const isOwed = (i: Item, card: Card | undefined, c: Config) => i.level < c.level && !!card && card.wrong > 0 && card.box <= 2;
const isDue = (card: Card | undefined) => !!card && card.due <= dayIndex();
/** 처음 볼 것: 쉬움은 이번 주 주제에서만 */
const isFresh = (i: Item, cards: Record<string, Card>, c: Config) => isMain(i, c) && !cards[i.id] && (c.level > 1 || i.theme === c.theme);

function pick(kind: Kind, cards: Record<string, Card>, config: Config): { item: Item; isReview: boolean }[] {
  const n = config.count, pool = ITEMS.filter(i => i.kind === kind), first = (i: Item) => (i.theme === config.theme ? 0 : 1);
  const due = pool.filter(i => isDue(cards[i.id]) && (isMain(i, config) || isOwed(i, cards[i.id], config))).sort((a, b) => cards[a.id].due - cards[b.id].due || cards[a.id].box - cards[b.id].box);
  const again = pool.filter(i => cards[i.id] && isMain(i, config)).sort((a, b) => first(a) - first(b) || cards[a.id].last - cards[b.id].last);
  const out = new Map<string, { item: Item; isReview: boolean }>();
  const add = (list: Item[], max: number, isReview: boolean) => { for (const i of list) { if (out.size >= max) break; if (!out.has(i.id)) out.set(i.id, { item: i, isReview }); } };
  add(due, Math.ceil(n * REVIEW_SHARE), true);
  add(pool.filter(i => isFresh(i, cards, config)), n, false);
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

export function toQuestion(item: Item, isReview: boolean): Question {
  return {
    item, isReview,
    choices: item.kind === 'spell' || item.kind === 'mean' ? shuffle(item.choices) : [],
    deck: item.kind === 'sent' ? deckOf(item.tokens.length, item.orders) : [],
  };
}

export function planRound(config: Config, cards: Record<string, Card>, kind: RoundKind): Question[] {
  const kinds = kind === 'daily' ? KINDS.filter(k => config.mix[k]) : [kind as Kind];
  const lists = kinds.map(k => pick(k, cards, config));
  const chosen: { item: Item; isReview: boolean }[] = [];
  for (let r = 0; chosen.length < config.count && lists.some(l => r < l.length); r++)
    for (const l of shuffle(lists)) if (l[r] && chosen.length < config.count) chosen.push(l[r]);
  return shuffle(chosen).map(x => toQuestion(x.item, x.isReview));
}

/** 아이 홈 안내: 처음 볼 것, 복습할 것 */
export function status(config: Config, cards: Record<string, Card>) {
  const on = ITEMS.filter(i => config.mix[i.kind]);
  return { fresh: on.filter(i => isFresh(i, cards, config)).length, due: on.filter(i => isDue(cards[i.id]) && (isMain(i, config) || isOwed(i, cards[i.id], config))).length };
}
