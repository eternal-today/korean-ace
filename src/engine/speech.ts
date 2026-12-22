/** 한국어 읽어 주기 — 기기의 음성(ko-KR)을 씀. 앱 전체가 이 파일의 함수만 부름 */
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
export function stopSpeak() { seq++; if (canSpeak()) { try { window.speechSynthesis.cancel(); } catch { /* 무시 */ } } }

/** 차례로 읽기 (사이에 조금 쉼). 예: 낱말 → 문장 → 낱말 */
export function speak(...parts: string[]) {
  if (!canSpeak()) return;
  stopSpeak();
  const my = seq;
  const next = (i: number) => {
    if (my !== seq || i >= parts.length) return;
    try {
      const u = new SpeechSynthesisUtterance(parts[i]);
      const v = koVoice();
      if (v) u.voice = v;
      u.lang = 'ko-KR'; u.rate = 0.85;
      u.onend = u.onerror = () => { if (my === seq) setTimeout(() => next(i + 1), 450); };
      window.speechSynthesis.speak(u);
    } catch { /* 무시 */ }
  };
  setTimeout(() => next(0), AFTER_CANCEL_MS);
}
