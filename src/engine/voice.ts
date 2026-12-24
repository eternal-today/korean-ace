/**
 * Gemini 목소리 — 문제에 나오는 낱말·문장을 부모님 화면에서 한 번만 만들어 이 기기(IndexedDB)에 저장하고, 풀 때는 저장한 소리만 씀.
 * - 아이가 푸는 동안에는 Gemini를 부르지 않음 (비용·지연 없음). 저장한 소리가 없으면 기기 음성으로 읽음 (speech.ts)
 * - 한 낱말씩 부르면 1분·하루 횟수 제한에 걸리므로(2026-12-24 실제로 걸림), 여러 개는 묶음 요청(Batch)으로 맡기고 다 되면 받아 옴
 * - 키는 에이스 홈에 넣어 둔 것을 씀 (src/ace/settings.ts)
 */
import { geminiKey } from '../ace/settings';
import { ITEMS, saidOf } from './items';

const MODEL = 'gemini-3.8-flash-tts';
const VOICE = 'Kore';
const STYLE = '한국 초등학생에게 받아쓰기를 불러 주는 선생님처럼, 표준 발음으로 또박또박 조금 천천히';
const API = 'https://generativelanguage.googleapis.com/v1beta/';
const JOBS = 'korean_voice_jobs';   // 맡겨 둔 묶음 [{ name, texts }]
const JOB_SIZE = 50;                // 묶음 하나에 넣는 수 (결과를 한 번에 내려받으므로 너무 크지 않게)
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

const requestFor = (text: string) => ({
  contents: [{ role: 'user', parts: [{ text, speech_metadata: { style: STYLE } }] }],
  generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { voice: VOICE } } },
});
/** Gemini 부르기. 실패하면 부모님이 읽을 수 있는 말로 던짐 */
class ApiError extends Error { constructor(message: string, readonly status: number) { super(message); } }
async function call(path: string, body?: object): Promise<any> {
  const key = geminiKey();
  if (!key) throw new ApiError('에이스 홈 부모님 화면에 Gemini 키를 먼저 넣어 주세요', 0);
  let res: Response;
  try {
    res = await fetch(API + path, { method: body ? 'POST' : 'GET', headers: { 'x-goog-api-key': key, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body) });
  } catch { throw new ApiError('Gemini에 닿지 못했어요. 인터넷을 확인해 주세요', 0); }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(`${res.status === 429 ? 'Gemini 사용 횟수 제한에 걸렸어요' : 'Gemini 오류'} (${res.status}: ${String(data?.error?.message || '내용 없음').slice(0, 200)})`, res.status);
  return data;
}
function audioOf(response: any): Blob | null {
  const data = response?.candidates?.[0]?.content?.parts?.find((x: any) => x.inlineData?.data)?.inlineData?.data;
  return data ? new Blob([Uint8Array.from(atob(data), c => c.charCodeAt(0))], { type: 'audio/wav' }) : null;
}

/** 소리 하나를 바로 만들어 저장 (견주어 듣기). 이미 있으면 그대로 씀 */
export async function makeClip(text: string): Promise<void> {
  if (await getClip(text)) return;
  const clip = audioOf(await call(`models/${MODEL}:generateContent`, requestFor(text)));
  if (!clip) throw new Error('Gemini가 소리를 보내지 않았어요. 다시 눌러 주세요');
  await tx('readwrite', s => s.put(clip, text));
}

// ── 묶음으로 맡기기 ──
interface Job { name: string; texts: string[] }
export function jobs(): Job[] { try { return JSON.parse(localStorage.getItem(JOBS) || '[]'); } catch { return []; } }
const listeners = new Set<(error: string) => void>();
const setJobs = (list: Job[]) => { localStorage.setItem(JOBS, JSON.stringify(list)); };
const tell = (error = '') => listeners.forEach(fn => fn(error));
/** 맡긴 소리의 상태가 바뀌면 부름 (error: 부모님께 보여 줄 말) */
export function onVoiceJobs(fn: (error: string) => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }

/** 아직 없는 소리를 묶어서 맡김. 맡긴 묶음은 바로 적어 두어, 화면을 닫아도 나중에 받아 옴 */
export async function orderClips(texts: string[]) {
  for (let i = 0; i < texts.length; i += JOB_SIZE) {
    const part = texts.slice(i, i + JOB_SIZE);
    const job = await call(`models/${MODEL}:batchGenerateContent`, { batch: {
      display_name: 'korean-ace', input_config: { requests: { requests: part.map((t, n) => ({ request: requestFor(t), metadata: { key: String(n) } })) } },
    } });
    if (!job?.name) throw new Error('Gemini가 묶음 번호를 보내지 않았어요. 다시 눌러 주세요');
    setJobs([...jobs(), { name: job.name, texts: part }]);
    tell();
  }
}

/** 맡긴 묶음 하나를 확인. 끝났으면 저장하고 true */
async function collect(job: Job): Promise<boolean> {
  let r: any;
  try { r = await call(job.name); } catch (e) {
    if (e instanceof ApiError && e.status === 404) throw new Error('맡긴 묶음을 Gemini에서 찾을 수 없어요. 다시 맡겨 주세요');
    tell((e as Error).message); return false;   // 잠깐 안 되는 것일 수 있으니 묶음은 남겨 둠
  }
  const state = String(r.metadata?.state || r.state || '');
  if (r.error || /FAILED|CANCELLED|EXPIRED/.test(state)) throw new Error(`Gemini가 묶음을 만들지 못했어요. 다시 맡겨 주세요 (${String(r.error?.message || state).slice(0, 200)})`);
  const box = (r.response || r.dest || r.metadata?.output)?.inlinedResponses;
  const list: any[] | undefined = Array.isArray(box) ? box : box?.inlinedResponses;
  if (!list) { if (r.done || /SUCCEEDED/.test(state)) throw new Error('Gemini가 보낸 묶음에 소리가 없어요. 이 말을 그대로 알려 주세요'); return false; }
  let bad = 0, why = '';
  for (const [n, x] of list.entries()) {
    const text = job.texts[Number(x.metadata?.key ?? n)], clip = audioOf(x.response);
    if (text && clip) await tx('readwrite', s => s.put(clip, text));
    else { bad++; why = why || String(x.error?.message || '').slice(0, 160); }
  }
  if (bad) tell(`${bad}개는 소리가 오지 않았어요. 남은 것을 다시 맡겨 주세요${why && ` (${why})`}`);
  return true;
}
let checking = false;
/** 맡긴 묶음을 모두 확인 (앱을 켤 때와 그 뒤 30초마다, App.tsx) */
export async function checkJobs() {
  if (checking || !jobs().length || !geminiKey()) return;
  checking = true;
  try {
    for (const job of jobs()) {
      let gone = false, error = '';
      try { gone = await collect(job); } catch (e) { gone = true; error = (e as Error).message; }
      if (gone) { setJobs(jobs().filter(j => j.name !== job.name)); if (error) tell(error); else tell(); }
    }
  } finally { checking = false; }
}
