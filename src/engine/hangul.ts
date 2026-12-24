/** 한글 글자를 첫소리·가운뎃소리·받침으로 나누고 합침 (유니코드 완성형 계산식) */
export const CHO = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'];
export const JUNG = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'];
export const JONG = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];

import type { Tiles } from '../types';

/** jong이 빈 글자('')면 받침 없음 */
export interface Jamo { cho: string; jung: string; jong: string }
export const isSyllable = (ch: string) => ch >= '가' && ch <= '힣';

export function split(ch: string): Jamo {
  const n = ch.charCodeAt(0) - 0xac00;
  return { cho: CHO[Math.floor(n / 588)], jung: JUNG[Math.floor((n % 588) / 28)], jong: JONG[n % 28] };
}
export function join(j: Partial<Jamo>): string {
  if (!j.cho && !j.jung) return '';
  if (!j.jung) return j.cho!;
  if (!j.cho) return j.jung;
  return String.fromCharCode(0xac00 + CHO.indexOf(j.cho) * 588 + JUNG.indexOf(j.jung) * 28 + JONG.indexOf(j.jong || ''));
}

/** 헷갈리기 쉬운 것끼리 (타일 보기를 고를 때 먼저 넣음) */
const NEAR_CHO = ['ㄱㄲㅋ', 'ㄷㄸㅌ', 'ㅂㅃㅍ', 'ㅅㅆ', 'ㅈㅉㅊ', 'ㅇㅎ', 'ㄴㄹㅁ'];
const NEAR_JUNG = ['ㅐㅔ', 'ㅗㅜㅓ', 'ㅏㅑ', 'ㅓㅕ', 'ㅗㅛ', 'ㅜㅠ', 'ㅚㅙㅞ', 'ㅟㅢㅣ', 'ㅘㅝ', 'ㅖㅔㅒ', 'ㅡㅜ'];
const NEAR_JONG = ['ㄷㅅㅆㅈㅊㅌ', 'ㄱㄲㅋ', 'ㅂㅍ', 'ㄴㄶㄵ', 'ㄹㅀㄺ', 'ㅁㅇㄴ'];
const COMMON_CHO = [...'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅎ'], COMMON_JUNG = [...'ㅏㅓㅗㅜㅡㅣ'], COMMON_JONG = [...'ㄱㄴㄷㄹㅁㅂㅅㅇ'];

export function shuffle<T>(a: T[]): T[] {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [r[i], r[k]] = [r[k], r[i]]; }
  return r;
}
function tilesFor(right: string[], near: string[], common: string[], all: string[], count: number): string[] {
  const out = new Set(right);
  const n = Math.max(count, out.size + 1);   // 틀린 보기가 적어도 하나는 있게
  for (const c of shuffle([...new Set(near.filter(g => right.some(r => g.includes(r))).join(''))])) if (out.size < n - 1) out.add(c);   // 한 자리는 쉬운 것으로
  for (const c of shuffle(common)) if (out.size < n) out.add(c);
  return [...out].sort((a, b) => all.indexOf(a) - all.indexOf(b));
}
/** 한 낱말에 보여 줄 타일. 낱말 안의 모든 글자가 같은 타일을 씀 (자판처럼 이어서 고를 수 있게) */
export function makeTiles(word: string, n: number): Tiles {
  const js = [...word].map(split);
  return {
    cho: tilesFor(js.map(j => j.cho), NEAR_CHO, COMMON_CHO, CHO, n),
    jung: tilesFor(js.map(j => j.jung), NEAR_JUNG, COMMON_JUNG, JUNG, n),
    jong: tilesFor(js.map(j => j.jong).filter(Boolean), NEAR_JONG, COMMON_JONG, JONG, n),
  };
}

/** 틀린 곳: 아이에게 보여 줄 말이자 부모 화면의 '약한 부분' */
export function weakSpots(right: string, val: string): string[] {
  const out = new Set<string>();
  [...right].forEach((ch, i) => {
    const v = val[i];
    if (!v || !isSyllable(v)) { out.add('글자를 다 만들지 못함'); return; }
    const a = split(ch), b = split(v);
    if (a.cho !== b.cho) out.add('첫소리');
    if (a.jung !== b.jung) out.add('ㅐㅔ'.includes(a.jung) && 'ㅐㅔ'.includes(b.jung) ? 'ㅐ와 ㅔ' : '가운뎃소리');
    if (a.jong !== b.jong) out.add(a.jong && 'ㄳㄵㄶㄺㄻㄼㄽㄾㄿㅀㅄ'.includes(a.jong) ? '겹받침' : '받침');
  });
  return [...out];
}
