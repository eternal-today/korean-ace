/** 공책 받아쓰기: 낱말 고르기, 채점, 별 계산 */
import { BuildItem, Card, Config, RoundRecord, Sheet } from '../types';
import { ITEMS, answerOf, askOf } from './items';
import { split } from './hangul';
import { applyAnswer, dayIndex } from './srs';

export const NOTE_WORDS = 5;

/** 틀려서 다시 볼 낱말 → 글자 조립에서 만난 낱말 → 이번 주제의 새 낱말. 같은 묶음 안에서는 오래 안 본 것부터 */
export function newSheet(config: Config, cards: Record<string, Card>): Sheet {
  const today = dayIndex();
  const rank = (i: BuildItem) => { const c = cards[i.id]; return !c ? 2 : c.due <= today && c.wrong > 0 ? 0 : 1; };
  const words = ITEMS.filter((i): i is BuildItem => i.kind === 'build' && i.theme <= config.theme)
    .sort((a, b) => rank(a) - rank(b) || (b.theme === config.theme ? 1 : 0) - (a.theme === config.theme ? 1 : 0) || (cards[a.id]?.last || 0) - (cards[b.id]?.last || 0))
    .slice(0, NOTE_WORDS);
  return { ts: Date.now(), words, step: 0 };
}

/** 틀린 글자의 특징: 엄마가 무엇을 짚어 줄지 알 수 있게 */
export function traitOf(ch: string): string {
  const { jong } = split(ch);
  if (!jong) return '받침 없는 글자';
  return `${'ㄲㅆ'.includes(jong) ? '쌍받침' : 'ㄳㄵㄶㄺㄻㄼㄽㄾㄿㅀㅄ'.includes(jong) ? '겹받침' : '받침'} ${jong}`;
}

/** 공책에서 맞힌 수 전체. 별은 이 수를 이어서 세어 5개마다 1개 (한 장이 5개라 한 장씩 세면 다 맞혀야만 받으므로) */
export const noteTotal = (records: RoundRecord[]) => records.reduce((a, r) => a + (r.kind === 'note' ? r.correct : 0), 0);

/** 채점: wrong[낱말 번호] = 틀린 글자 번호들 */
export function gradeSheet(sheet: Sheet, wrong: number[][], records: RoundRecord[], cards: Record<string, Card>): { record: RoundRecord; cards: Record<string, Card> } {
  const next = { ...cards };
  const items = sheet.words.map((w, n) => {
    const bad = wrong[n] || [], ok = !bad.length;
    next[w.id] = applyAnswer(cards[w.id], ok, false);
    return { id: w.id, kind: w.kind, q: askOf(w), ans: answerOf(w), val: ok ? w.word : `틀린 글자 ${bad.map(i => w.word[i]).join(', ')}`, ok, hint: false, weak: ok ? [] : ['공책에서 틀린 글자'] };
  });
  const correct = items.filter(i => i.ok).length, before = noteTotal(records);
  const stars = Math.floor((before + correct) / 5) - Math.floor(before / 5);
  return { record: { ts: Date.now(), date: new Date().toLocaleDateString('ko-KR'), kind: 'note', correct, total: items.length, stars, items }, cards: next };
}
