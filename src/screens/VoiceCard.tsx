import React, { useEffect, useRef, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { SPEEDS, hasKoreanVoice, say, setSpeedNo, speedNo, stopSpeak } from '../engine/speech';
import { hasGeminiKey } from '../engine/gemini';
import { checkJobs, jobs, makeClip, missingOf, onVoiceJobs, orderClips, setVoiceOn, textsOf, voiceOn } from '../engine/voice';
import { THEMES } from '../data/themes';
import { PACKS } from '../data/levels';
import { taleTexts } from '../engine/story';
import { Card, Label, pill } from './Parent';

const SAMPLES = ['모자', '이불', '밖'];

/** 부모님 화면의 소리: 두 목소리 견주어 듣기 → 목소리 고르기 → 열린 주제의 소리 받아 두기 */
export default function VoiceCard({ theme, level }: { theme: number; level: number }) {
  const [on, setOn] = useState(voiceOn());
  const [speed, setSpeed] = useState(speedNo());
  const [busy, setBusy] = useState('');          // 만드는 중인 낱말 또는 'order'
  const [error, setError] = useState('');
  const [left, setLeft] = useState<string[] | null>(null);   // 열린 주제에서 아직 받지 않은 말
  const gone = useRef(false);
  const open = [...THEMES.filter(t => t.no <= theme), ...PACKS.filter(p => p.level <= level)].map(t => t.no);
  const all = [...new Set([...open.flatMap(textsOf), ...taleTexts()])], total = all.length;
  const count = async () => {
    try { const l = await missingOf(all); if (!gone.current) setLeft(l); }
    catch { if (!gone.current) setError('이 기기에 소리를 저장할 수 없어요'); }
  };
  useEffect(() => {
    gone.current = false; count(); checkJobs();
    const off = onVoiceJobs(e => { if (e) setError(e); count(); });
    return () => { gone.current = true; off(); stopSpeak(); };
  }, [theme, level]);
  const waiting = new Set(jobs().flatMap(j => j.texts));
  const rest = (left || []).filter(t => !waiting.has(t));   // 아직 맡기지 않은 것

  const run = async (what: string, job: () => Promise<unknown>) => {
    setBusy(what); setError('');
    try { await job(); } catch (e: any) { if (!gone.current) setError(e?.message || '소리를 만들지 못했어요'); }
    if (!gone.current) setBusy('');
    await count();
  };
  const hear = (w: string) => run(w, async () => { await makeClip(w); if (!gone.current) say(true, [w]); });
  const order = () => run('order', async () => { await orderClips(rest); checkJobs(); });
  const btn = `${pill(false)} flex items-center justify-center gap-1.5 disabled:opacity-40`;

  return (
    <Card title="소리">
      <Label>견주어 듣기</Label>
      <div className="grid grid-cols-[auto_1fr_1fr] gap-2 items-center">
        {SAMPLES.map(w => <React.Fragment key={w}>
          <span className="font-black text-slate-800 pr-1">{w}</span>
          <button className={btn} aria-label={`${w} 태블릿 목소리`} onClick={() => say(false, [w])}><Volume2 size={16} />태블릿</button>
          <button className={btn} aria-label={`${w} Gemini 목소리`} disabled={!!busy || !hasGeminiKey()} onClick={() => hear(w)}><Volume2 size={16} />{busy === w ? '만드는 중' : 'Gemini'}</button>
        </React.Fragment>)}
      </div>
      {!hasGeminiKey() && <p className="text-xs text-slate-500">Gemini 목소리는 에이스 홈 부모님 화면에 Gemini 키를 넣으면 쓸 수 있어요.</p>}
      {!hasKoreanVoice() && <p className="text-xs text-slate-500">태블릿에서 한국어 목소리를 찾지 못했어요. 태블릿 설정에서 한국어 음성 데이터를 설치해 주세요.</p>}
      <Label>읽는 속도 (두 목소리 모두, 이 기기에만 적용)</Label>
      <div className="flex gap-2">{SPEEDS.map((x, n) => <button key={x.name} aria-pressed={speed === n} className={pill(speed === n)} onClick={() => { setSpeedNo(n); setSpeed(n); }}>{x.name}</button>)}</div>
      <Label>문제를 읽어 줄 목소리 (이 기기에만 적용)</Label>
      <div className="flex gap-2">{([[false, '태블릿'], [true, 'Gemini']] as const).map(([v, n]) => <button key={n} aria-pressed={on === v} className={pill(on === v)} onClick={() => { setVoiceOn(v); setOn(v); }}>{n}</button>)}</div>
      {on && left && <>
        <p className="text-sm text-slate-600">지금 주제와 난이도, 이야기에 나오는 {total}개 가운데 {total - left.length}개를 받았어요.{left.length > 0 && ' 아직 없는 소리는 태블릿 목소리로 읽어요.'}</p>
        {rest.length > 0 && <button className={btn} disabled={!!busy || !hasGeminiKey()} onClick={order}>{busy === 'order' ? '맡기는 중' : `남은 ${rest.length}개 맡기기`}</button>}
        {waiting.size > 0 && <p role="status" className="text-sm font-bold text-trust-700">{waiting.size}개를 Gemini가 만들고 있어요. 이 화면을 닫아도 되고, 다 되면 국어 에이스를 켰을 때 저절로 받아요.</p>}
        {left.length > 0 && <p className="text-xs text-slate-500">보통은 금방 되지만 길면 하루까지 걸릴 수 있어요. 한 번 받으면 이 기기에 남고, 만들 때만 Gemini 요금이 들어요.</p>}
      </>}
      {error && <p role="alert" className="text-sm font-bold text-rose-700">{error}</p>}
    </Card>
  );
}
