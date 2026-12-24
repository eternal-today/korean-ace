/** 토론 녹음. 소리는 저장하지 않음 — 글로 바꾼 뒤 버림 (engine/debate.ts) */
export const MAX_MS = 60000;   // 한 번에 1분까지

export interface Recording { stop: () => void; done: Promise<Blob> }
const MIC_TEXT: Record<string, string> = {
  NotAllowedError: '마이크를 쓸 수 없어요. 크롬에서 마이크를 허용해 주세요', SecurityError: '마이크를 쓸 수 없어요. 크롬에서 마이크를 허용해 주세요',
  NotFoundError: '마이크를 찾지 못했어요',
};
export async function startRecording(): Promise<Recording> {
  if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') throw new Error('이 기기에서는 녹음할 수 없어요');
  let stream: MediaStream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } }); }
  catch (e: any) { throw new Error(MIC_TEXT[e?.name] || '녹음을 시작하지 못했어요. 다시 눌러 주세요'); }
  const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'].find(m => MediaRecorder.isTypeSupported(m));
  const rec = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), audioBitsPerSecond: 32000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = e => { if (e.data.size) chunks.push(e.data); };
  const done = new Promise<Blob>(resolve => {
    rec.onstop = () => { stream.getTracks().forEach(t => t.stop()); resolve(new Blob(chunks, { type: (rec.mimeType || 'audio/webm').split(';')[0] })); };
  });
  rec.start();
  const timer = setTimeout(() => { if (rec.state === 'recording') rec.stop(); }, MAX_MS);
  return { stop: () => { clearTimeout(timer); if (rec.state === 'recording') rec.stop(); }, done };
}
