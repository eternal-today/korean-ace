/** 풀던 판 자동 저장 — 앱이 닫혀도 멈춘 문제부터 이어서 풀 수 있게 함 */
import { Question, RoundItem, RoundKind } from '../types';

export interface SavedRound { ts: number; kind: RoundKind; questions: Question[]; items: RoundItem[]; hintsUsed: number; combo: number; maxCombo: number }
const KEY = 'korean_resume';
const KEEP_MS = 48 * 60 * 60 * 1000;

export function saveRound(r: SavedRound) { try { localStorage.setItem(KEY, JSON.stringify(r)); } catch { /* 무시 */ } }
export function clearRound() { try { localStorage.removeItem(KEY); } catch { /* 무시 */ } }
export function loadRound(): SavedRound | null {
  try {
    const r = JSON.parse(localStorage.getItem(KEY) || 'null') as SavedRound | null;
    if (r && r.questions?.length && Array.isArray(r.items) && r.items.length <= r.questions.length && Date.now() - r.ts < KEEP_MS
      && r.questions.every(q => q.item.kind !== 'build' || (q.tiles && !Array.isArray(q.tiles)))) return r;   // 글자마다 타일이 따로이던 예전 저장은 버림
  } catch { /* 깨진 저장은 버림 */ }
  clearRound();
  return null;
}
