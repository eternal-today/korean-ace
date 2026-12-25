/** 이야기·책 퀴즈: 책장 → (이야기 읽기) → 다섯 문제 → 결과 */
import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, CheckCircle2, Star, Volume2, XCircle } from 'lucide-react';
import { RoundItem, RoundRecord } from '../types';
import { FREE_HINTS, Milestone, actions, getState, useStore } from '../engine/store';
import { Shelf, TALES, bookCard, finishBook, quizOf, shelfOf, starOf } from '../engine/story';
import { speak, stopSpeak } from '../engine/speech';
import { spendHint } from '../ace/wallet';
import { fireConfetti, toast } from '../components/ui';
import { TopBar } from '../components/Frame';
import { QuestionView } from './Questions';

type Phase = 'read' | 'quiz' | 'result';
export default function StoryScreen({ backRef, onExit, onMilestone }: { backRef: React.MutableRefObject<null | (() => void)>; onExit: () => void; onMilestone: (m: Milestone) => void }) {
  const { cards, books } = useStore();
  const [book, setBook] = useState<Shelf | null>(null);
  const [phase, setPhase] = useState<Phase>('read');
  const [page, setPage] = useState(0);
  const [look, setLook] = useState(false);   // 문제를 풀다가 이야기를 다시 보는 중
  const [qs, setQs] = useState<ReturnType<typeof quizOf>>([]);
  const [items, setItems] = useState<RoundItem[]>([]);
  const [idx, setIdx] = useState(0);
  const [hints, setHints] = useState(0);
  const [rec, setRec] = useState<RoundRecord | null>(null);

  const back = () => { stopSpeak(); if (look) setLook(false); else if (book) setBook(null); else onExit(); };
  useEffect(() => { backRef.current = back; return () => { backRef.current = null; }; });
  useEffect(() => stopSpeak, []);
  const startQuiz = (b: Shelf) => { stopSpeak(); setQs(quizOf(b)); setItems([]); setIdx(0); setHints(0); setRec(null); setPhase('quiz'); };
  const open = (b: Shelf) => { setBook(b); setLook(false); setPage(0); if (b.pages) setPhase('read'); else startQuiz(b); };

  if (!book) return (
    <div className="flex flex-col h-full max-w-6xl mx-auto w-full">
      <TopBar title="이야기·책 퀴즈" onHome={onExit}><span className="text-xs sm:text-sm font-bold">모두 맞히면 별 1개</span></TopBar>
      <div className="flex-1 min-h-0 overflow-y-auto px-4 pb-5 space-y-3 break-keep">
        {([['이야기 읽기', TALES], ['우리 집 책', books.map(shelfOf)]] as const).map(([name, list]) => <React.Fragment key={name}>
          <h2 className="text-sm font-black text-slate-500 px-1 pt-1">{name}</h2>
          {!list.length && <p className="bg-white border-2 border-dashed border-slate-200 rounded-3xl p-5 text-center font-bold text-slate-500">부모님 화면에서 읽은 책을 찍어 넣을 수 있어요</p>}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">{list.map(b => { const c = cards[bookCard(b.id)], star = starOf(c); return (
            <button key={b.id} onClick={() => open(b)} className="bg-white border-2 border-slate-200 rounded-3xl p-3 text-center active:scale-95 transition-transform">
              <span className={`${b.color} rounded-2xl h-20 sm:h-24 flex items-center justify-center text-5xl`}>{b.emoji}</span>
              <b className="block font-black text-slate-800 mt-2 text-lg max-sm:text-base leading-tight">{b.title}</b>
              <span className={`text-xs font-bold flex items-center justify-center gap-1 mt-1 ${star ? 'text-amber-700' : 'text-slate-500'}`}>{star ? <><Star size={13} className="fill-amber-500 text-amber-500" />별을 받았어요</> : c ? '다시 도전해요' : b.pages ? '아직 안 읽었어요' : '읽고 나서 풀어요'}</span>
            </button>
          ); })}</div>
        </React.Fragment>)}
      </div>
    </div>
  );

  if ((phase === 'read' || look) && book.pages) {
    const [pic, text] = book.pages[page], end = page === book.pages.length - 1;
    const turn = (n: number) => { stopSpeak(); setPage(n); };
    return (
      <div className="flex flex-col h-full max-w-6xl mx-auto w-full">
        <TopBar title={book.title} onHome={back} homeLabel={look ? '문제로 돌아가기' : '책장으로'}>{page + 1} / {book.pages.length}쪽</TopBar>
        <div className="flex-1 min-h-0 px-4 pb-4 flex flex-col gap-3">
          <div className="flex-1 min-h-0 overflow-y-auto bg-white rounded-[2rem] border border-slate-100 shadow-xl shadow-slate-200/50 p-6 max-sm:p-4 flex">
            <div className="m-auto flex flex-col items-center gap-5 max-sm:gap-3 max-w-3xl break-keep">
              <div className="text-[clamp(3.5rem,14vmin,7rem)] leading-none" aria-hidden="true">{pic}</div>
              <p className="text-[clamp(1.2rem,4vmin,1.9rem)] font-bold leading-relaxed text-slate-800">{text}</p>
              <button onClick={() => speak(text)} className="shrink-0 rounded-full bg-brand-50 text-brand-700 font-black flex items-center gap-2 px-6 h-14 max-sm:h-12 text-lg active:scale-95 transition-transform"><Volume2 size={24} />읽어 주기</button>
            </div>
          </div>
          <div className="grid grid-cols-[1fr_1.7fr] landscape:grid-cols-2 gap-2.5 landscape:gap-x-5 shrink-0">
            <button className="btn-secondary h-16 !px-2 text-base sm:text-lg flex items-center justify-center gap-2 disabled:opacity-40" disabled={!page} onClick={() => turn(page - 1)}><ArrowLeft size={20} />앞쪽</button>
            <button className="btn-primary h-16 !px-2 text-lg sm:text-xl font-black flex items-center justify-center gap-2" onClick={() => (!end ? turn(page + 1) : look ? back() : startQuiz(book))}>{!end ? '다음 쪽' : look ? '문제로 돌아가기' : '문제 풀기'}<ArrowRight size={22} /></button>
          </div>
        </div>
      </div>
    );
  }

  if (phase === 'result' && rec) {
    const had = !rec.stars && starOf(cards[bookCard(book.id)]);
    return (
      <div className="flex-1 overflow-y-auto p-5"><div className="max-w-lg landscape:max-w-5xl mx-auto grid gap-5 landscape:grid-cols-2 landscape:items-start break-keep">
        <div className="bg-white rounded-[2.5rem] p-6 shadow-xl shadow-slate-200/50 border border-slate-100 text-center space-y-4">
          <div className="text-6xl">{rec.correct === rec.total ? '🏆' : '📖'}</div>
          <h2 className="text-3xl font-black">{rec.total}문제 가운데 {rec.correct}개 맞았어요!</h2>
          <p className="bg-amber-50 text-amber-800 rounded-2xl px-4 py-3 text-sm font-bold flex items-center justify-center gap-1.5"><Star size={16} className="fill-amber-500 text-amber-500 shrink-0" />{rec.stars ? '별 1개를 받았어요!' : had ? '이 책의 별은 벌써 받았어요' : rec.total < 5 ? '다섯 문제보다 적은 책은 별이 없어요' : '모두 맞히면 별 1개. 다시 읽고 도전해 봐요!'}</p>
          <div className="bg-brand-50 border-2 border-brand-200 rounded-3xl p-4"><div className="text-sm font-black text-brand-700">함께 이야기해 봐요</div><div className="text-lg font-black mt-1">{book.talk}</div></div>
          <div className="flex gap-3"><button className="btn-secondary flex-1 h-14 !px-2" onClick={() => open(book)}>{book.pages ? '다시 읽기' : '다시 풀기'}</button><button className="btn-primary flex-1 h-14 !px-2 font-black" onClick={back}>책장으로</button></div>
        </div>
        <div className="bg-white rounded-[2rem] p-5 border border-slate-100 shadow-sm grid gap-2">{rec.items.map(i => <div key={i.id} className={`p-3 rounded-xl border flex justify-between items-center gap-3 ${i.ok ? 'bg-emerald-50 border-emerald-100' : 'bg-rose-50 border-rose-100'}`}><div className="min-w-0"><div className="text-xs font-bold text-slate-500">{i.q}</div><div className="font-black text-slate-800">{i.ans}</div>{!i.ok && <div className="text-xs font-black text-rose-700 mt-0.5">내 답: {i.val}</div>}</div>{i.ok ? <CheckCircle2 size={18} className="text-emerald-600 shrink-0" /> : <XCircle size={18} className="text-rose-600 shrink-0" />}</div>)}</div>
      </div></div>
    );
  }

  const q = qs[idx];
  if (!q || q.item.kind !== 'mean') return null;
  const it = q.item;
  const next = () => {
    stopSpeak();
    if (idx + 1 < qs.length) { setIdx(idx + 1); return; }
    const f = finishBook(book, items, getState().cards[bookCard(book.id)]);
    actions.setCard(bookCard(book.id), f.card);
    const m = actions.addRecord(f.record);
    setRec(f.record); setPhase('result');
    if (f.record.correct === f.record.total) setTimeout(() => fireConfetti('big'), 300);
    if (m) setTimeout(() => onMilestone(m), 1400);
  };
  return (
    <div className="flex flex-col h-full max-w-3xl landscape:max-w-6xl mx-auto w-full">
      <TopBar title={book.title} onHome={back} homeLabel="책장으로">{idx + 1}/{qs.length}</TopBar>
      <QuestionView key={it.id} q={q} retry={false} hintsLeft={Math.max(0, FREE_HINTS - hints)}
        extra={book.pages && <button onClick={() => { stopSpeak(); setPage(0); setLook(true); }} className="shrink-0 rounded-full bg-brand-50 text-brand-700 font-black flex items-center gap-2 px-5 h-12 max-sm:h-11 active:scale-95 transition-transform"><BookOpen size={20} />이야기 다시 보기</button>}
        takeHint={() => { if (hints >= FREE_HINTS && !spendHint('korean', it.ask)) { toast('별이 모자라요. 이야기를 다시 읽어 볼까?'); return false; } setHints(hints + 1); return true; }}
        onAnswer={a => setItems([...items, { id: it.id, kind: 'mean', q: it.ask, ans: it.right, val: a.val, ok: a.ok, hint: a.hint, weak: [] }])} onNext={next} />
    </div>
  );
}
