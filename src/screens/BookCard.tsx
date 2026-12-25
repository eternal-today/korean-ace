import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Camera, X } from 'lucide-react';
import { actions, useStore } from '../engine/store';
import { Draft, MAX_PHOTOS, draftQuiz, isGood } from '../engine/story';
import { hasGeminiKey } from '../engine/gemini';
import { toast } from '../components/ui';
import { Card, Label, pill } from './Parent';

/** 부모님 화면의 우리 집 책: 쪽 찍기 → Gemini 문제 초안 → 고치고 고르기 → 책장에 넣기 */
export default function BookCard() {
  const { books } = useStore();
  const [title, setTitle] = useState('');
  const [photos, setPhotos] = useState<File[]>([]);
  const [draft, setDraft] = useState<{ quiz: Draft[]; talk: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sure, setSure] = useState('');
  const pickRef = useRef<HTMLInputElement>(null), gone = useRef(false);
  const urls = useMemo(() => photos.map(f => URL.createObjectURL(f)), [photos]);
  useEffect(() => () => urls.forEach(u => URL.revokeObjectURL(u)), [urls]);
  useEffect(() => { gone.current = false; return () => { gone.current = true; }; }, []);

  const make = async () => {
    setBusy(true); setError('');
    try { const d = await draftQuiz(title.trim(), photos); if (!gone.current) { setDraft(d); setPhotos([]); } }
    catch (e: any) { if (!gone.current) setError(e?.message || '문제를 만들지 못했어요'); }
    if (!gone.current) setBusy(false);
  };
  const edit = (n: number, patch: Partial<Draft>) => setDraft(d => d && { ...d, quiz: d.quiz.map((q, i) => (i === n ? { ...q, ...patch } : q)) });
  const on = draft?.quiz.filter(q => q.on) || [];
  const save = () => {
    const clean = on.map(({ ask, right, wrong, tip }) => ({ ask: ask.trim(), right: right.trim(), wrong: wrong.map(w => w.trim()), tip: tip.trim() }));
    if (!actions.addBook({ id: `b${Date.now()}`, title: title.trim(), quiz: clean, talk: draft!.talk.trim() || '가장 기억에 남는 장면은 무엇이야?' })) { setError('이 기기에 저장하지 못했어요'); return; }
    toast('아이 책장에 넣었어요'); setTitle(''); setDraft(null); setError('');
  };
  const input = 'input-field !py-2 text-sm';

  return (
    <Card title={`우리 집 책 (${books.length}권)`}>
      {!draft ? <>
        <Label>책 제목</Label>
        <input aria-label="책 제목" value={title} maxLength={40} onChange={e => setTitle(e.target.value)} placeholder="아이가 읽은 책" className={input} />
        <Label>문제를 낼 쪽 ({photos.length}/{MAX_PHOTOS}장)</Label>
        <div className="flex flex-wrap gap-2">
          {urls.map((u, i) => <div key={u} className="relative"><img src={u} alt={`${i + 1}번째 쪽`} className="w-20 h-24 object-cover rounded-xl border border-slate-200" /><button aria-label={`${i + 1}번째 사진 빼기`} disabled={busy} onClick={() => setPhotos(photos.filter((_, k) => k !== i))} className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-slate-700 text-white flex items-center justify-center"><X size={14} /></button></div>)}
          {photos.length < MAX_PHOTOS && <button disabled={busy} onClick={() => pickRef.current?.click()} className="w-20 h-24 rounded-xl border-2 border-dashed border-slate-300 text-slate-500 text-xs font-bold flex flex-col items-center justify-center gap-1"><Camera size={20} />사진 넣기</button>}
        </div>
        <input ref={pickRef} type="file" accept="image/*" multiple aria-label="책 사진" className="hidden" onChange={e => { setPhotos([...photos, ...(e.target.files || [])].slice(0, MAX_PHOTOS)); e.target.value = ''; }} />
        <button className={`${pill(true)} w-full disabled:opacity-40`} disabled={busy || !title.trim() || !photos.length || !hasGeminiKey()} onClick={make}>{busy ? '사진을 읽고 문제를 만들고 있어요' : '문제 만들기'}</button>
        <p className="text-xs text-slate-500">{hasGeminiKey() ? '사진은 Gemini로 보내고 이 앱에는 남기지 않아요. 아이 이름이나 얼굴이 나오지 않게 찍어 주세요.' : '에이스 홈 부모님 화면에 Gemini 키를 먼저 넣어 주세요.'}</p>
      </> : <>
        <p className="text-sm font-bold text-slate-700">『{title}』 문제를 확인해 주세요. 틀린 곳은 눌러서 고칠 수 있어요.</p>
        <div className="space-y-3">{draft.quiz.map((q, n) => (
          <div key={n} className={`border border-slate-200 rounded-xl p-3 space-y-2 ${q.on ? '' : 'opacity-50'}`}>
            <div className="flex items-center justify-between text-xs font-bold text-slate-500"><span>{n + 1}번 · {q.page ? `${q.page}번째 사진에 있어요` : '근거 쪽을 찾지 못했어요'}</span><button aria-label={`${n + 1}번 넣기`} aria-pressed={q.on} onClick={() => edit(n, { on: !q.on })} className={pill(q.on)}>{q.on ? '넣기' : '빼기'}</button></div>
            <input aria-label={`${n + 1}번 물음`} value={q.ask} onChange={e => edit(n, { ask: e.target.value })} className={input} />
            <div className="grid grid-cols-[3rem_1fr] gap-x-2 gap-y-1.5 items-center text-xs font-bold"><span className="text-emerald-700">정답</span><input aria-label={`${n + 1}번 정답`} value={q.right} onChange={e => edit(n, { right: e.target.value })} className={input} />{q.wrong.map((w, k) => <React.Fragment key={k}><span className="text-slate-500">다른 답</span><input aria-label={`${n + 1}번 다른 답 ${k + 1}`} value={w} onChange={e => edit(n, { wrong: q.wrong.map((x, i) => (i === k ? e.target.value : x)) })} className={input} /></React.Fragment>)}</div>
            {!isGood(q) && <p className="text-xs font-bold text-rose-700">빈칸이나 똑같은 답이 있어요</p>}
          </div>
        ))}</div>
        <Label>함께 이야기할 물음 (채점 없음)</Label>
        <input aria-label="함께 이야기할 물음" value={draft.talk} onChange={e => setDraft({ ...draft, talk: e.target.value })} className={input} />
        {on.length < 5 && <p className="text-xs font-bold text-amber-700">다섯 문제보다 적으면 별은 없어요. 지금 {on.length}문제예요.</p>}
        <div className="flex gap-2"><button className={pill(false)} onClick={() => { if (sure === 'draft') { setDraft(null); setSure(''); } else setSure('draft'); }}>{sure === 'draft' ? '정말 버리기' : '버리기'}</button><button className={`${pill(true)} flex-1 disabled:opacity-40`} disabled={!on.length || !on.every(isGood)} onClick={save}>아이 책장에 넣기 ({on.length}문제)</button></div>
      </>}
      {error && <p role="alert" className="text-sm font-bold text-rose-700">{error}</p>}
      {books.length > 0 && <><Label>책장에 있는 책 (이 기기에만 있어요)</Label>{books.map(b => <div key={b.id} className="flex justify-between gap-3 text-sm font-bold text-slate-700"><span>{b.title} · {b.quiz.length}문제</span><button className="text-xs text-rose-700 underline shrink-0" onClick={() => { if (sure === b.id) { actions.deleteBook(b.id); setSure(''); } else setSure(b.id); }}>{sure === b.id ? '정말 지울까요?' : '지우기'}</button></div>)}</>}
    </Card>
  );
}
