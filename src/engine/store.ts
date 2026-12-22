/**
 * 저장소 — 기기의 localStorage. 다른 에이스와 같은 주소에서 돌아 저장소를 함께 쓰므로 이름 앞에 'korean_'을 붙임.
 * 번 별 = 학습 기록의 별을 모두 더한 값. 아직 에이스 지갑(허브)과 연결하지 않음 → 여기서 별을 쓰는 일은 없음.
 */
import { useSyncExternalStore } from 'react';
import { Card, Config, Kind, RoundRecord } from '../types';
import { THEMES } from '../data/themes';

const P = 'korean_';
const K = { config: P + 'config', cards: P + 'cards', records: P + 'records', pin: P + 'parent_pin', plays: P + 'play_log' };
export const MIN_COUNT = 5;
export const MAX_COUNT = 30;
export const FREE_HINTS = 2;    // 한 판에 쓸 수 있는 힌트
export const STAR_PLAYS = 2;    // 놀이터에서 메뉴마다 하루에 별을 받을 수 있는 판 수

export const BADGES = [
  { id: 'b10', need: 10, iconName: 'Sprout', name: '새싹 국어꾼' },
  { id: 'b30', need: 30, iconName: 'Star', name: '별 수집가' },
  { id: 'b60', need: 60, iconName: 'Flame', name: '국어 불꽃' },
  { id: 'b100', need: 100, iconName: 'Gem', name: '다이아 글솜씨' },
  { id: 'b200', need: 200, iconName: 'Trophy', name: '국어 챔피언' },
];

export interface State { config: Config; cards: Record<string, Card>; records: RoundRecord[]; pin: string; plays: Record<string, number[]> }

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
    count: clamp(c.count || 10, MIN_COUNT, MAX_COUNT), difficulty: c.difficulty === 1 ? 1 : 2, theme: clamp(c.theme || 1, 1, THEMES.length), mix,
  };
}
function load(): State {
  let pin = '1234';
  try { pin = localStorage.getItem(K.pin) || pin; } catch { /* 없음 */ }
  return { config: tidyConfig(read(K.config, {})), cards: read(K.cards, {}), records: read(K.records, []), pin, plays: read(K.plays, {}) };
}

let state = load();
const listeners = new Set<() => void>();
function commit(patch: Partial<State>) {
  state = { ...state, ...patch };
  try {
    for (const k of Object.keys(patch) as (keyof State)[]) localStorage.setItem(K[k], k === 'pin' ? state.pin : JSON.stringify(state[k]));
  } catch (e) { console.error('저장 실패', e); }
  listeners.forEach(fn => fn());
}
export const getState = () => state;
export function useStore(): State {
  return useSyncExternalStore(fn => { listeners.add(fn); return () => { listeners.delete(fn); }; }, () => state);
}

export const earnedStars = (s: State) => s.records.reduce((a, r) => a + (r.stars || 0), 0);
const dayStart = () => new Date().setHours(0, 0, 0, 0);
/** 오늘 이 놀이터 메뉴에서 별을 받을 수 있는 판이 몇 번 남았는지 */
export const starPlaysLeft = (s: State, kind: Kind) => Math.max(0, STAR_PLAYS - (s.plays[kind] || []).filter(t => t >= dayStart()).length);

export interface Milestone { value: number; badge: string | null }

export const actions = {
  saveConfig(c: Config) { commit({ config: tidyConfig(c) }); },
  setPin(pin: string) { commit({ pin }); },
  setCard(id: string, card: Card) { commit({ cards: { ...state.cards, [id]: card } }); },
  /** 놀이터 판 시작을 적음. 별을 받을 수 없는 판이면 true */
  startPlay(kind: Kind): boolean {
    const extra = starPlaysLeft(state, kind) === 0;
    commit({ plays: { ...state.plays, [kind]: [...(state.plays[kind] || []).filter(t => t >= dayStart()), Date.now()] } });
    return extra;
  },
  /** 한 판 끝: 기록 저장. 번 별 10개마다, 뱃지를 받을 때 축하 */
  addRecord(rec: RoundRecord): Milestone | null {
    const before = earnedStars(state);
    commit({ records: [rec, ...state.records].map((r, i) => (i >= 300 && r.items.length ? { ...r, items: [] } : r)) });
    const after = earnedStars(state);
    const badge = BADGES.find(b => before < b.need && after >= b.need)?.name || null;
    const ten = Math.floor(after / 10) > Math.floor(before / 10) ? Math.floor(after / 10) * 10 : 0;
    return ten || badge ? { value: ten, badge } : null;
  },
};
