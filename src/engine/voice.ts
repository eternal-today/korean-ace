/**
 * Gemini 목소리 — 문제에 나오는 낱말·문장을 부모님 화면에서 한 번만 만들어 이 기기(IndexedDB)에 저장하고, 풀 때는 저장한 소리만 씀.
 * - 아이가 푸는 동안에는 Gemini를 부르지 않음 (비용·지연 없음). 저장한 소리가 없으면 기기 음성으로 읽음 (speech.ts)
 * - 키는 에이스 홈에 넣어 둔 것을 씀 (src/ace/settings.ts)
 */
import { geminiKey } from '../ace/settings';
import { ITEMS, saidOf } from './items';

const MODEL = 'gemini-3.8-flash-tts';
const VOICE = 'Kore';
const STYLE = '한국 초등학생에게 받아쓰기를 불러 주는 선생님처럼, 표준 발음으로 또박또박 조금 천천히';
const ON = 'korean_voice_on', DB = 'korean_voice', STORE = 'clips';

export const voiceOn = () => { try { return localStorage.getItem(ON) === '1'; } catch { return false; } };
export const setVoiceOn = (on: boolean) => { try { if (on) localStorage.setItem(ON, '1'); else localStorage.removeItem(ON); } catch { /* 무시 */ } };
export const hasGeminiKey = () => !!geminiKey();

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await new Promise<IDBDatabase>((ok, no) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => { r.result.createObjectStore(STORE); };
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
  try {
    return await new Promise<T>((ok, no) => {
      const t = db.transaction(STORE, mode), r = fn(t.objectStore(STORE));
      t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error || r.error);
    });
  } finally { db.close(); }
}
export async function getClip(text: string): Promise<Blob | undefined> { try { return await tx<Blob | undefined>('readonly', s => s.get(text)); } catch { return undefined; } }

/** 주제 하나에서 읽어 주는 말 전부. 문장 만들기는 정답이 되는 순서마다 하나씩 */
export function textsOf(theme: number): string[] {
  return [...new Set(ITEMS.filter(i => i.theme === theme).flatMap(i =>
    i.kind === 'sent' ? i.orders.map(o => saidOf(i, true, o.map(k => i.tokens[k]).join(' ')))
      : i.kind === 'build' ? [i.word, saidOf(i, true, '')] : [saidOf(i, true, '')]))];
}
export async function missingOf(theme: number): Promise<string[]> {
  const have = new Set(await tx<IDBValidKey[]>('readonly', s => s.getAllKeys()));
  return textsOf(theme).filter(t => !have.has(t));
}

/** 소리 하나를 만들어 저장 (이미 있으면 그대로 씀) */
export async function makeClip(text: string): Promise<Blob> {
  const old = await getClip(text);
  if (old) return old;
  const key = geminiKey();
  if (!key) throw new Error('에이스 홈 부모님 화면에 Gemini 키를 먼저 넣어 주세요');
  let res: Response;
  try {
    res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text, speech_metadata: { style: STYLE } }] }],
        generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { voice: VOICE } } },
      }),
    });
  } catch { throw new Error('Gemini에 닿지 못했어요. 인터넷을 확인해 주세요'); }
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(res.status === 429 ? '짧은 시간에 너무 많이 요청했어요. 조금 뒤에 이어서 받아 주세요' : `Gemini 오류 ${res.status}: ${String(body?.error?.message || '').slice(0, 160)}`);
  const data = body?.candidates?.[0]?.content?.parts?.find((x: any) => x.inlineData?.data)?.inlineData?.data;
  if (!data) throw new Error('Gemini가 소리를 보내지 않았어요. 다시 눌러 주세요');
  const blob = new Blob([Uint8Array.from(atob(data), c => c.charCodeAt(0))], { type: 'audio/wav' });
  await tx('readwrite', s => s.put(blob, text));
  return blob;
}

/** 여러 개를 두 개씩 나란히 만듦. 하나라도 실패하면 멈추고 알림 (만든 것은 남아 있어 이어서 받을 수 있음) */
export async function makeClips(texts: string[], onDone: () => void, stopped: () => boolean) {
  const queue = [...texts];
  let failed: unknown = null;
  const worker = async () => {
    while (queue.length && !failed && !stopped()) {
      try { await makeClip(queue.shift()!); onDone(); } catch (e) { failed = e; }
    }
  };
  await Promise.all([worker(), worker()]);
  if (failed) throw failed;
}
