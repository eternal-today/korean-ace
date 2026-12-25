/**
 * 저장소 — 기기의 localStorage. 다른 에이스와 같은 주소에서 돌아 저장소를 함께 쓰므로 이름 앞에 'korean_'을 붙임.
 * 번 별 = 학습 기록의 별을 모두 더한 값. 쓴 별·남은 별은 모든 과목이 함께 쓰는 에이스 지갑(src/ace/wallet.ts)에서 계산.
 */
import { useSyncExternalStore } from 'react';
import { Book, Card, Config, Debate, RoundRecord, Sheet } from '../types';
import { THEMES } from '../data/themes';
import { markDirty, notifyWallet, takeCelebration } from '../ace/wallet';
import { onPrefsApplied, prefsChanged } from '../ace/prefs';

const P = 'korean_';
const K = { config: P + 'config', cards: P + 'cards', records: P + 'records', pin: P + 'parent_pin', sheet: P + 'sheet', debates: P + 'debates', books: P + 'books' };
export const MIN_COUNT = 5;
export const MAX_COUNT = 30;
export const FREE_HINTS = 2;    // 한 판에 그냥 쓸 수 있는 힌트. 그 뒤로는 1번에 별 1개

export const BADGES = [
  { id: 'b10', need: 10, iconName: 'Sprout', name: '새싹 국어꾼' },
  { id: 'b30', need: 30, iconName: 'Star', name: '별 수집가' },
  { id: 'b60', need: 60, iconName: 'Flame', name: '국어 불꽃' },
  { id: 'b100', need: 100, iconName: 'Gem', name: '다이아 글솜씨' },
  { id: 'b200', need: 200, iconName: 'Trophy', name: '국어 챔피언' },
];

export interface State { config: Config; cards: Record<string, Card>; records: RoundRecord[]; pin: string; sheet: Sheet | null; debates: Debate[]; books: Book[] }

function read<T>(key: string, fallback: T): T {
  try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : fallback; } catch { return fallback; }
}
const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));
function tidyConfig(c: Partial<Config>): Config {
  const mix = { build: true, spell: true, mean: true, sent: true, ...(c.mix || {}) };
  if (!Object.values(mix).some(Boolean)) mix.build = true;
  return {
    // 아이 이름은 같은 기기의 다른 에이스에 넣어 둔 값이 있으면 가져옴 (읽기만 함)
    childName: c.childName ?? (read<any>('app_config', {}).childName || read<any>('hanja_config', {}).childName || read<any>('english_config', {}).childName || ''),
    count: clamp(c.count || 10, MIN_COUNT, MAX_COUNT), theme: clamp(c.theme || 1, 1, THEMES.length), level: clamp(c.level || 2, 1, 3), mix,
  };
}
/** 낱말을 쓰던 예전 받아쓰기(words)는 버림 */
const tidySheet = (s: any): Sheet | null => (Array.isArray(s?.lines) ? s : null);
function load(): State {
  let pin = '1234';
  try { pin = localStorage.getItem(K.pin) || pin; } catch { /* 없음 */ }
  return { config: tidyConfig(read(K.config, {})), cards: read(K.cards, {}), records: read(K.records, []), pin, sheet: tidySheet(read<any>(K.sheet, null)), debates: read(K.debates, []), books: read(K.books, []) };
}

let state = load();
const listeners = new Set<() => void>();
function commit(patch: Partial<State>) {
  state = { ...state, ...patch };
  try {
    for (const k of Object.keys(patch) as (keyof State)[]) localStorage.setItem(K[k], k === 'pin' ? state.pin : JSON.stringify(state[k]));
  } catch (e) { console.error('저장 실패', e); }
  prefsChanged();   // 설정·PIN·기억 상자 → 다른 기기에도
  listeners.forEach(fn => fn());
}
// 다른 기기에서 고친 설정·PIN, 푼 기억 상자가 넘어오면 다시 읽음
onPrefsApplied(() => { state = load(); listeners.forEach(fn => fn()); });
export const getState = () => state;
export function useStore(): State {
  return useSyncExternalStore(fn => { listeners.add(fn); return () => { listeners.delete(fn); }; }, () => state);
}

export const earnedStars = (s: State) => s.records.reduce((a, r) => a + (r.stars || 0), 0);

/** 판을 끝낸 뒤 축하: 모든 과목 합산 별 10개마다(100개마다 명예의 전당), 국어 뱃지 */
export interface Milestone { value: number; hall: boolean; badge: string | null }

export const actions = {
  saveConfig(c: Config) { commit({ config: tidyConfig(c) }); },
  setPin(pin: string) { commit({ pin }); },
  setCard(id: string, card: Card) { commit({ cards: { ...state.cards, [id]: card } }); },
  setSheet(sheet: Sheet | null) { commit({ sheet }); },
  /** 우리 집 책 넣기. 저장되지 않으면 false */
  addBook(b: Book): boolean { commit({ books: [b, ...state.books] }); return read<Book[]>(K.books, []).some(x => x.id === b.id); },
  deleteBook(id: string) { commit({ books: state.books.filter(b => b.id !== id) }); },
  /** 토론 기록: 최근 50개 */
  saveDebate(d: Debate) { commit({ debates: [d, ...state.debates.filter(x => x.ts !== d.ts)].slice(0, 50) }); },
  deleteDebate(ts: number) { commit({ debates: state.debates.filter(x => x.ts !== ts) }); },
  /** 한 판 끝: 기록 저장. 뱃지는 국어에서 번 별 기준, 축하는 모든 과목 합산 기준 */
  addRecord(rec: RoundRecord): Milestone | null {
    const before = earnedStars(state);
    commit({ records: [rec, ...state.records].map((r, i) => (i >= 300 && r.items.length ? { ...r, items: [] } : r)) });
    markDirty('korean', rec.ts);   // 에이스 홈·다른 기기에서도 국어 별을 셀 수 있게 서버로 올림
    notifyWallet();
    const after = earnedStars(state);
    const badge = BADGES.find(b => before < b.need && after >= b.need)?.name || null;
    const cel = takeCelebration();
    return cel || badge ? { value: cel?.value || 0, hall: !!cel?.hall, badge } : null;
  },
};
