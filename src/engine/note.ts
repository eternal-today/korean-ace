/** 공책 받아쓰기: 문장 고르기, 채점, 별 계산 */
import { Card, Config, RoundRecord, Sheet, SheetLine } from '../types';
import { ITEMS, fullText } from './items';
import { split } from './hangul';
import { applyAnswer, dayIndex } from './srs';

export const NOTE_LINES = 3;   // 한 번에 쓰는 문장 수

/** 받아쓰기 문장 = 글자 조립과 문장 만들기에 나온 문장 (읽어 주는 소리를 함께 씀). 복습은 문장마다 따로 셈 */
const LINES: (SheetLine & { theme: number; level: number })[] = [...new Map(ITEMS.filter(i => i.kind === 'build' || i.kind === 'sent')
  .map(i => [fullText(i), { id: `n:${i.id}`, text: fullText(i), theme: i.theme, level: i.level, ...(i.kind === 'build' ? { buildId: i.id, at: i.before.length, len: i.word.length } : {}) }])).values()];

/** 틀려서 다시 볼 문장 → 지금 난이도의 새 문장(쉬움은 이번 주제부터, 짧은 것부터) → 이미 쓴 문장(오래된 것부터) */
export function newSheet(config: Config, cards: Record<string, Card>): Sheet {
  const today = dayIndex();
  const rank = (l: { id: string; theme: number }) => { const c = cards[l.id]; return c ? (c.due <= today ? 0 : 3) : config.level > 1 || l.theme === config.theme ? 1 : 2; };
  const lines = LINES.filter(l => (l.level === config.level && (config.level > 1 || l.theme <= config.theme)) || (l.level < config.level && cards[l.id]?.box === 1))
    .sort((a, b) => rank(a) - rank(b) || (cards[a.id]?.last || 0) - (cards[b.id]?.last || 0) || a.text.length - b.text.length)
    .slice(0, NOTE_LINES).map(({ theme: _, level: __, ...l }) => l);
  return { ts: Date.now(), lines, step: 0 };
}

/** 문장을 띄어 쓴 낱말로 나눔. from: 문장에서 시작하는 자리 */
export function wordsOf(text: string): { word: string; from: number }[] {
  let from = 0;
  return text.split(' ').map(word => { const w = { word, from }; from += word.length + 1; return w; });
}
export const bare = (word: string) => word.replace(/[.,!?]/g, '');

/** 틀린 글자의 특징: 엄마가 무엇을 짚어 줄지 알 수 있게 */
export function traitOf(ch: string): string {
  const { jong } = split(ch);
  if (!jong) return '받침 없는 글자';
  return `${'ㄲㅆ'.includes(jong) ? '쌍받침' : 'ㄳㄵㄶㄺㄻㄼㄽㄾㄿㅀㅄ'.includes(jong) ? '겹받침' : '받침'} ${jong}`;
}

/** 공책에서 맞힌 낱말 수 전체. 별은 이 수를 이어서 세어 5개마다 1개 */
export const noteTotal = (records: RoundRecord[]) => records.reduce((a, r) => a + (r.kind === 'note' ? r.correct : 0), 0);
/** 틀린 글자가 있는 낱말 (wrong: 문장에서 틀린 글자 자리) */
export const wrongWords = (text: string, wrong: number[]) => wordsOf(text).filter(w => wrong.some(i => i >= w.from && i < w.from + w.word.length));

/** 채점: wrong[문장 번호] = 틀린 글자 자리들. 낱말(띄어 쓴 단위)마다 맞고 틀림을 셈 */
export function gradeSheet(sheet: Sheet, wrong: number[][], records: RoundRecord[], cards: Record<string, Card>): { record: RoundRecord; cards: Record<string, Card> } {
  const next: Record<string, Card> = {};
  let correct = 0, total = 0;
  const items = sheet.lines.map((l, n) => {
    const bad = wrong[n] || [], words = wordsOf(l.text), miss = wrongWords(l.text, bad), ok = !bad.length;
    total += words.length; correct += words.length - miss.length;
    next[l.id] = applyAnswer(cards[l.id], ok, false);
    // 글자 조립에 나오는 낱말을 틀렸으면 글자 조립에서도 다시 만남
    if (l.buildId && bad.some(i => i >= l.at! && i < l.at! + l.len!)) next[l.buildId] = applyAnswer(cards[l.buildId], false, false);
    return { id: l.id, kind: 'sent' as const, q: '받아쓰기', ans: l.text, val: ok ? l.text : `틀린 글자 ${bad.map(i => l.text[i]).join(', ')}`, ok, hint: false, weak: ok ? [] : ['공책에서 틀린 글자'] };
  });
  const before = noteTotal(records), stars = Math.floor((before + correct) / 5) - Math.floor(before / 5);
  return { record: { ts: Date.now(), date: new Date().toLocaleDateString('ko-KR'), kind: 'note', correct, total, stars, items }, cards: next };
}
