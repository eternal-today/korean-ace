/** 한국어 읽어 주기 — 저장해 둔 Gemini 목소리(voice.ts) 또는 기기의 음성(ko-KR). 앱 전체가 이 파일의 함수만 부름 */
import { getClip, voiceOn } from './voice';

let seq = 0;   // 새 소리를 낼 때마다 올라감 → 이전 읽기를 멈춤
const AFTER_CANCEL_MS = 80;   // 크롬(안드로이드)은 cancel() 바로 뒤의 speak()를 가끔 버림
const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

const koVoice = () => (canSpeak() ? window.speechSynthesis.getVoices().find(v => /^ko\b/i.test(v.lang.replace('_', '-'))) : undefined);
export const hasKoreanVoice = () => !!koVoice();
export function onVoicesChanged(fn: () => void) {
  if (!canSpeak()) return () => { };
  window.speechSynthesis.addEventListener?.('voiceschanged', fn);
  return () => window.speechSynthesis.removeEventListener?.('voiceschanged', fn);
}
let playing: HTMLAudioElement | null = null;
export function stopSpeak() {
  seq++;
  if (playing) { playing.pause(); playing = null; }
  if (canSpeak()) { try { window.speechSynthesis.cancel(); } catch { /* 무시 */ } }
}

/** 저장한 소리 틀기. 틀지 못하면 false */
function play(blob: Blob): Promise<boolean> {
  return new Promise(resolve => {
    const url = URL.createObjectURL(blob), a = new Audio(url);
    const end = (ok: boolean) => { URL.revokeObjectURL(url); if (playing === a) playing = null; resolve(ok); };
    playing = a;
    a.onended = () => end(true); a.onpause = () => end(true); a.onerror = () => end(false);
    a.play().catch(() => end(false));
  });
}
/** 기기 음성으로 읽기 */
function utter(text: string): Promise<void> {
  return new Promise(resolve => {
    if (!canSpeak()) return resolve();
    try {
      const u = new SpeechSynthesisUtterance(text);
      const v = koVoice();
      if (v) u.voice = v;
      u.lang = 'ko-KR'; u.rate = 0.85;
      u.onend = u.onerror = () => resolve();
      window.speechSynthesis.speak(u);
    } catch { resolve(); }
  });
}
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

/** 차례로 읽기 (사이에 조금 쉼). 예: 낱말 → 문장 → 낱말. Gemini 목소리를 켰으면 저장한 소리로, 없는 것만 기기 음성으로 */
export const speak = (...parts: string[]) => say(voiceOn(), parts);
/** 부모님 화면에서 두 목소리를 견주어 들을 때 */
export async function say(gemini: boolean, parts: string[]) {
  stopSpeak();
  const my = seq;
  await wait(AFTER_CANCEL_MS);
  for (const text of parts) {
    if (my !== seq) return;
    const clip = gemini ? await getClip(text) : undefined;
    if (my !== seq) return;
    if (!clip || !(await play(clip))) { if (my !== seq) return; await utter(text); }
    if (my !== seq) return;
    await wait(450);
  }
}
