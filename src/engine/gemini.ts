/** Gemini API 부르기 (목소리 만들기, 토론). 키는 에이스 홈에 넣어 둔 것을 씀 */
import { geminiKey } from '../ace/settings';

const API = 'https://generativelanguage.googleapis.com/v1beta/';
export const hasGeminiKey = () => !!geminiKey();

/** Gemini 부르기. 실패하면 부모님이 읽을 수 있는 말로 던짐 */
export class ApiError extends Error { constructor(message: string, readonly status: number) { super(message); } }
/** limitMs: 이 시간 안에 답이 없으면 그만 기다림 */
export async function call(path: string, body?: object, limitMs = 0): Promise<any> {
  const key = geminiKey();
  if (!key) throw new ApiError('에이스 홈 부모님 화면에 Gemini 키를 먼저 넣어 주세요', 0);
  const stop = new AbortController(), timer = limitMs ? setTimeout(() => stop.abort(), limitMs) : undefined;
  let res: Response, data: any;
  try {
    res = await fetch(API + path, { method: body ? 'POST' : 'GET', headers: { 'x-goog-api-key': key, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body && JSON.stringify(body), signal: stop.signal });
    data = await res.json().catch(e => { if (stop.signal.aborted) throw e; return null; });
  } catch { throw stop.signal.aborted ? new ApiError('Gemini의 답이 너무 늦어요', 0) : new ApiError('Gemini에 닿지 못했어요. 인터넷을 확인해 주세요', 0); }
  finally { clearTimeout(timer); }
  if (!res.ok) throw new ApiError(`${res.status === 429 ? 'Gemini 사용 횟수 제한에 걸렸어요' : 'Gemini 오류'} (${res.status}: ${String(data?.error?.message || '내용 없음').slice(0, 200)})`, res.status);
  return data;
}
