/** 한글 글자를 첫소리·가운뎃소리·받침으로 나누고 합침 (유니코드 완성형 계산식) */
export const CHO = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'];
export const JUNG = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'];
export const JONG = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];
export const NONE = '없음';   // 받침 없음 타일

export interface Jamo { cho: string; jung: string; jong: string }
export const isSyllable = (ch: string) => ch >= '가' && ch <= '힣';

export function split(ch: string): Jamo {
  const n = ch.charCodeAt(0) - 0xac00;
  return { cho: CHO[Math.floor(n / 588)], jung: JUNG[Math.floor((n % 588) / 28)], jong: JONG[n % 28] || NONE };
}
export function join(j: Partial<Jamo>): string {
  if (!j.cho && !j.jung) return '';
  if (!j.jung) return j.cho!;
  if (!j.cho) return j.jung;
  const t = !j.jong || j.jong === NONE ? 0 : JONG.indexOf(j.jong);
  return String.fromCharCode(0xac00 + CHO.indexOf(j.cho) * 588 + JUNG.indexOf(j.jung) * 28 + t);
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
function tilesFor(right: string, near: string[], common: string[], n: number): string[] {
  const out = new Set([right]);
  for (const c of shuffle([...new Set(near.filter(g => g.includes(right)).join(''))])) if (out.size < n - 1) out.add(c);   // 한 자리는 쉬운 것으로
  for (const c of shuffle(common)) if (out.size < n) out.add(c);
  return [...out];
}
/** 한 글자에 보여 줄 타일. 받침에는 늘 '없음'이 들어감 (받침이 있는지도 스스로 판단하게) */
export function makeTiles(ch: string, n: number) {
  const j = split(ch);
  const order = (list: string[], all: string[]) => list.sort((a, b) => all.indexOf(a) - all.indexOf(b));
  const jong = j.jong === NONE ? shuffle(COMMON_JONG).slice(0, n - 1) : tilesFor(j.jong, NEAR_JONG, COMMON_JONG, n - 1);
  return {
    cho: order(tilesFor(j.cho, NEAR_CHO, COMMON_CHO, n), CHO),
    jung: order(tilesFor(j.jung, NEAR_JUNG, COMMON_JUNG, n), JUNG),
    jong: [NONE, ...order(jong, JONG)],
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
    if (a.jong !== b.jong) out.add(a.jong.length === 1 && 'ㄳㄵㄶㄺㄻㄼㄽㄾㄿㅀㅄ'.includes(a.jong) ? '겹받침' : '받침');
  });
  return [...out];
}
