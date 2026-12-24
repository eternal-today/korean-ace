/** 한글 글자를 첫소리·가운뎃소리·받침으로 나누고 합침 (유니코드 완성형 계산식) */
export const CHO = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'];
export const JUNG = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'];
export const JONG = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];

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

export function shuffle<T>(a: T[]): T[] {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [r[i], r[k]] = [r[k], r[i]]; }
  return r;
}
// ── 한글 자판 (두벌식) ──
export const KEY_ROWS = ['ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔ', 'ㅁㄴㅇㄹㅎㅗㅓㅏㅣ', 'ㅋㅌㅊㅍㅠㅜㅡ'];
/** 쌍글자 버튼을 누른 뒤 나오는 글자 */
export const SHIFTED: Record<string, string> = { ㅂ: 'ㅃ', ㅈ: 'ㅉ', ㄷ: 'ㄸ', ㄱ: 'ㄲ', ㅅ: 'ㅆ', ㅐ: 'ㅒ', ㅔ: 'ㅖ' };
/** 자판을 두 번 눌러 만드는 모음과 겹받침 */
const PAIRS: Record<string, string> = {
  ㅗㅏ: 'ㅘ', ㅗㅐ: 'ㅙ', ㅗㅣ: 'ㅚ', ㅜㅓ: 'ㅝ', ㅜㅔ: 'ㅞ', ㅜㅣ: 'ㅟ', ㅡㅣ: 'ㅢ',
  ㄱㅅ: 'ㄳ', ㄴㅈ: 'ㄵ', ㄴㅎ: 'ㄶ', ㄹㄱ: 'ㄺ', ㄹㅁ: 'ㄻ', ㄹㅂ: 'ㄼ', ㄹㅅ: 'ㄽ', ㄹㅌ: 'ㄾ', ㄹㅍ: 'ㄿ', ㄹㅎ: 'ㅀ', ㅂㅅ: 'ㅄ',
};
const APART = Object.fromEntries(Object.entries(PAIRS).map(([two, one]) => [one, two]));
/** 낱말을 치려면 눌러야 하는 자판 순서 */
export const keysOf = (word: string): string[] => [...word].flatMap(ch => { const j = split(ch); return [j.cho, ...(APART[j.jung] || j.jung), ...(APART[j.jong] || j.jong)]; });
/** 누른 자판을 글자로 모음. 받침 뒤에 모음이 오면 받침이 다음 글자의 첫소리로 넘어감 (실제 키보드와 같음) */
export function typed(keys: string[]): string[] {
  const out: Partial<Jamo>[] = [];
  for (const k of keys) {
    const c = out[out.length - 1];
    if (JUNG.includes(k)) {
      if (c?.jong) {
        const two = APART[c.jong];
        out.push({ cho: two ? two[1] : c.jong, jung: k });
        c.jong = two ? two[0] : '';
      } else if (c?.jung && PAIRS[c.jung + k]) c.jung = PAIRS[c.jung + k];
      else if (c && !c.jung) c.jung = k;
      else out.push({ jung: k });
    } else if (c?.cho && c.jung && !c.jong && JONG.includes(k)) c.jong = k;
    else if (c?.jong && PAIRS[c.jong + k]) c.jong = PAIRS[c.jong + k];
    else out.push({ cho: k });
  }
  return out.map(join);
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
