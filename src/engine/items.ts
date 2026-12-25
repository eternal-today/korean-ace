/** themes.ts·levels.ts의 글을 문제로 바꿈 */
import { THEMES } from '../data/themes';
import { PACKS } from '../data/levels';
import { Item, Kind } from '../types';

export const KINDS: Kind[] = ['build', 'spell', 'mean', 'sent'];
export const KIND_NAME: Record<Kind, string> = { build: '글자 조립', spell: '맞춤법 탐정', mean: '낱말 뜻', sent: '문장 만들기' };

function permute(n: number): number[][] {
  if (n <= 1) return [[...Array(n).keys()]];
  return permute(n - 1).flatMap(p => Array.from({ length: n }, (_, i) => [...p.slice(0, i), n - 1, ...p.slice(i)]));
}
/** 말 덩어리(|)는 마지막만 끝에 고정하고 나머지 순서는 모두 정답 */
export function ordersOf(src: string): { tokens: string[]; orders: number[][] } {
  let no = 0;
  const groups = src.split('|').map(g => g.split('/').map(t => ({ t, i: no++ })));
  const last = groups[groups.length - 1].map(x => x.i);
  return {
    tokens: groups.flat().map(x => x.t),
    orders: permute(groups.length - 1).map(p => [...p.flatMap(k => groups[k].map(x => x.i)), ...last]),
  };
}

export const LEVELS = ['쉬움', '보통', '어려움'];
export const ITEMS: Item[] = [...THEMES.map(t => ({ ...t, level: 1 })), ...PACKS].flatMap((t): Item[] => [
  ...t.words.map((s): Item => {
    const [, before, word, after] = s.match(/^(.*)\[(.+)\](.*)$/)!;
    return { kind: 'build', id: `b${t.no}:${word}`, theme: t.no, level: t.level, word, before, after };
  }),
  ...t.spell.map((s): Item => {
    const [sentence, right, wrongs, tip] = s.split('|');
    const raw = sentence.split(' ');
    return { kind: 'spell', id: `s${t.no}:${right}`, theme: t.no, level: t.level, tokens: raw.map(x => x.replace('*', '')), at: raw.findIndex(x => x.startsWith('*')), right, choices: [right, ...wrongs.split(',')], tip };
  }),
  ...t.mean.map((s): Item => {
    const [ask, opts, tip] = s.split('|');
    const choices = opts.split(',');
    return { kind: 'mean', id: `m${t.no}:${ask}`, theme: t.no, level: t.level, ask, choices, right: choices[0], tip };
  }),
  ...t.sent.map((s): Item => ({ kind: 'sent', id: `t${t.no}:${s.replace(/[|/]/g, ' ')}`, theme: t.no, level: t.level, ...ordersOf(s) })),
]);
export const ITEM_BY_ID = Object.fromEntries(ITEMS.map(i => [i.id, i])) as Record<string, Item>;

/** 다 맞춘 문장 (읽어 주기·결과 화면) */
export function fullText(i: Item): string {
  if (i.kind === 'build') return i.before + i.word + i.after;
  if (i.kind === 'spell') return i.tokens.map((t, n) => (n === i.at ? i.right + (t.endsWith('.') ? '.' : '') : t)).join(' ');
  if (i.kind === 'mean') return i.ask.includes('___') ? i.ask.replace('___', i.right) : `${i.ask.replace('은?', '은')} ${i.right}`;
  return i.tokens.join(' ');
}
/** 답한 뒤 읽어 주거나 기록에 남길 말. 문장 만들기는 순서가 달라도 정답이 있어, 맞았으면 아이가 만든 문장 그대로 */
export const saidOf = (i: Item, ok: boolean, val: string) => (i.kind === 'sent' && ok ? val : fullText(i));
export const answerOf = (i: Item) => (i.kind === 'build' ? i.word : i.kind === 'sent' ? i.tokens.join(' ') : i.right);
/** 결과·기록에 적을 짧은 문제 이름 */
export const askOf = (i: Item) => (i.kind === 'build' ? `${i.before}□${i.after}` : i.kind === 'spell' ? i.tokens.join(' ') : i.kind === 'mean' ? i.ask : '낱말을 차례대로 놓기');
