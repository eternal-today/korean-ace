/** 한 판: 문제 풀기 → 틀린 문제 다시 풀기(연습) → 결과 */
import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { CheckCircle2, Flame, Home, RotateCcw, Star, XCircle } from 'lucide-react';
import { RecordKind, RoundItem, RoundKind, RoundRecord } from '../types';
import { FREE_HINTS, Milestone, actions, getState } from '../engine/store';
import { planRound, toQuestion } from '../engine/quiz';
import { KIND_NAME, answerOf, saidOf, askOf } from '../engine/items';
import { applyAnswer } from '../engine/srs';
import { spendHint } from '../ace/wallet';
import { paidRound } from '../ace/playground';
import { stopSpeak } from '../engine/speech';
import { SavedRound, clearRound, saveRound } from '../engine/resume';
import { fireConfetti, toast } from '../components/ui';
import { QuestionView } from './Questions';

export const roundName = (k: RecordKind) => (k === 'daily' ? '오늘의 한 판' : k === 'note' ? '공책 받아쓰기' : KIND_NAME[k]);

export default function Play({ kind, resume, backRef, onExit, onAgain, onMilestone }: {
  kind: RoundKind; resume: SavedRound | null;
  backRef: React.MutableRefObject<null | (() => void)>;
  onExit: () => void; onAgain: () => void; onMilestone: (m: Milestone) => void;
}) {
  const [questions] = useState(() => resume?.questions || planRound(getState().config, getState().cards, kind));
  const [items, setItems] = useState<RoundItem[]>(resume?.items || []);
  const [idx, setIdx] = useState(resume?.items.length || 0);
  const [hintsUsed, setHintsUsed] = useState(resume?.hintsUsed || 0);
  const [combo, setCombo] = useState(resume?.combo || 0);
  const [maxCombo, setMaxCombo] = useState(resume?.maxCombo || 0);
  const [phase, setPhase] = useState<'solving' | 'retry' | 'result'>('solving');
  const [retryQs, setRetryQs] = useState<typeof questions>([]);
  const [askQuit, setAskQuit] = useState(false);
  const [record, setRecord] = useState<RoundRecord | null>(null);
  const milestone = useRef<Milestone | null>(null);
  const ended = useRef(false);
  const retry = phase === 'retry';
  const list = retry ? retryQs : questions;
  const q = list[idx];

  useEffect(() => stopSpeak, []);
  useEffect(() => { if (phase === 'solving') saveRound({ ts: Date.now(), kind, questions, items, hintsUsed, combo, maxCombo }); }, [phase, items, hintsUsed]);
  // 마지막 문제까지 답하고 닫혔던 판을 이어서 열면 바로 끝냄
  useEffect(() => { if (questions.length && items.length >= questions.length) finish(); }, []);

  const leave = () => { if (phase === 'solving') setAskQuit(v => !v); else if (retry) showResult(); else onExit(); };
  useEffect(() => { backRef.current = leave; return () => { backRef.current = null; }; });

  const showResult = () => {
    stopSpeak(); setPhase('result');
    const pct = record ? record.correct / record.total : 0;
    if (pct >= 0.8) setTimeout(() => fireConfetti(pct === 1 ? 'epic' : 'big'), 300);
    if (milestone.current) { const m = milestone.current; milestone.current = null; setTimeout(() => onMilestone(m), 1400); }
  };
  useEffect(() => { if (record && !retryQs.length && phase === 'solving') showResult(); }, [record]);

  function finish() {
    if (ended.current) return;
    ended.current = true;
    const correct = items.filter(i => i.ok).length, total = items.length;
    const raw = Math.floor(correct / 5);
    const low = kind !== 'build' && correct / total < 0.4;   // 글자 조립은 찍어서 맞힐 수 없어 뺌
    const paid = kind !== 'daily' && paidRound('korean', kind);
    const rec: RoundRecord = {
      ts: Date.now(), date: new Date().toLocaleDateString('ko-KR'), kind, correct, total, stars: low || paid ? 0 : raw, items,
      ...(low && raw > 0 ? { lowAcc: true } : {}), ...(paid ? { paidPlay: true } : {}),
    };
    clearRound();
    milestone.current = actions.addRecord(rec);
    const wrong = questions.filter((_, i) => items[i] && !items[i].ok).map(x => toQuestion(x.item, false, getState().config.difficulty));
    setRetryQs(wrong); setRecord(rec);
    if (wrong.length) { setIdx(0); setPhase('retry'); }
  }

  const onAnswer = (a: { ok: boolean; val: string; weak: string[]; hint: boolean }) => {
    if (retry) return;   // 다시 풀기는 연습: 별·기록·기억 상자 그대로
    const it = q.item;
    // 힌트를 보고 맞힌 것은 몰랐던 것으로 보고 복습에 넣음 (별 계산에서는 맞힌 것으로 셈)
    actions.setCard(it.id, applyAnswer(getState().cards[it.id], a.ok && !a.hint, false));
    setItems([...items, { id: it.id, kind: it.kind, q: askOf(it), ans: it.kind === 'sent' ? saidOf(it, a.ok, a.val) : answerOf(it), val: a.val, ok: a.ok, hint: a.hint, weak: a.ok ? [] : a.weak }]);
    const c = a.ok ? combo + 1 : 0;
    setCombo(c); setMaxCombo(Math.max(maxCombo, c));
  };
  const onNext = () => {
    stopSpeak();
    if (idx + 1 < list.length) setIdx(idx + 1);
    else if (retry) showResult();
    else finish();
  };

  if (phase === 'result' && record) return <Result r={record} maxCombo={maxCombo} onAgain={onAgain} onExit={onExit} />;
  if (!q) return null;
  return (
    <div className="flex flex-col h-full max-w-3xl landscape:max-w-6xl mx-auto w-full">
      <div className="shrink-0 px-4 pt-3 pb-3 flex items-center gap-3">
        <button onClick={leave} aria-label="나가기" className="shrink-0 w-11 h-11 bg-white rounded-xl flex items-center justify-center shadow-sm border border-slate-100 text-slate-500"><Home size={18} /></button>
        <div className="bg-slate-200 h-2.5 flex-1 rounded-full overflow-hidden"><motion.div className="bg-brand-500 h-full rounded-full" initial={false} animate={{ width: `${((idx + 1) / list.length) * 100}%` }} /></div>
        {!retry && combo >= 2 && <span className="shrink-0 flex items-center gap-1 bg-orange-100 text-orange-700 font-black text-xs px-2.5 py-1 rounded-full"><Flame size={12} />{combo}</span>}
        <span className={`shrink-0 text-sm font-black ${retry ? 'text-rose-600' : 'text-slate-500'}`}>{retry && '틀린 문제 연습 '}{idx + 1}/{list.length}</span>
      </div>
      <QuestionView key={`${phase}${idx}`} q={q} retry={retry} hintsLeft={Math.max(0, FREE_HINTS - hintsUsed)}
        takeHint={() => {
          if (hintsUsed >= FREE_HINTS && !spendHint('korean', askOf(q.item))) { toast('별이 모자라요. 천천히 다시 생각해 볼까?'); return false; }
          setHintsUsed(hintsUsed + 1); return true;
        }} onAnswer={onAnswer} onNext={onNext} />
      {askQuit && (
        <div className="fixed inset-0 z-[110] bg-slate-900/50 flex items-center justify-center p-6" onClick={() => setAskQuit(false)}>
          <div role="dialog" aria-label="풀이를 그만둘까요?" onClick={e => e.stopPropagation()} className="bg-white rounded-[2rem] p-7 max-w-xs w-full text-center shadow-2xl space-y-4">
            <h3 className="text-xl font-black">풀이를 그만둘까요?</h3>
            <p className="text-sm font-bold text-slate-500 break-keep">{items.length ? '지금까지 푼 문제는 저장돼요. 홈에서 이어서 풀 수 있어요.' : '아직 푼 문제가 없어요.'}</p>
            <div className="flex gap-2">
              <button className="btn-secondary flex-1 px-2" onClick={() => { if (!items.length) clearRound(); onExit(); }}>그만두기</button>
              <button className="btn-primary flex-1 px-2" onClick={() => setAskQuit(false)}>계속 풀기</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Result({ r, maxCombo, onAgain, onExit }: { r: RoundRecord; maxCombo: number; onAgain: () => void; onExit: () => void }) {
  const pct = r.correct / r.total;
  const [emoji, msg, sub] = pct >= 0.9 ? ['🏆', '완벽해요!', '우리말을 정말 잘 아는구나!'] : pct >= 0.7 ? ['🌟', '잘했어요!', '차근차근 잘 풀었어!'] : pct >= 0.5 ? ['💪', '조금만 더!', '틀린 것은 곧 다시 만나게 돼!'] : ['📚', '다시 도전!', '천천히 보면 잘할 수 있어!'];
  const note = r.lowAcc ? '10문제 중 4문제보다 적게 맞혀서 이번 판은 별이 없어요. 천천히 풀면 별을 받을 수 있어!' : r.paidPlay ? '한 번 더 한 놀이터 판이라 별은 없어요. 오늘의 한 판에서는 별을 받을 수 있어!' : '5문제 맞힐 때마다 별 1개';
  return (
    <div className="flex-1 overflow-y-auto p-5">
      <div className="w-full max-w-lg landscape:max-w-5xl mx-auto grid gap-5 landscape:grid-cols-2 landscape:items-start">
        <div className="bg-white rounded-[2.5rem] p-6 shadow-xl shadow-slate-200/50 border border-slate-100 text-center space-y-4 break-keep">
          <div className="text-6xl">{emoji}</div>
          <div><h2 className="text-3xl font-black">{msg}</h2><p className="text-slate-500 font-medium mt-1">{sub}</p></div>
          <div className="grid grid-cols-3 gap-3">
            {[[`${r.correct}/${r.total}`, '정답', 'text-brand-600'], [`+${r.stars}`, '번 별', 'text-amber-600'], [`${maxCombo}`, '최고 콤보', 'text-orange-600']].map(([v, l, c]) => (
              <div key={l} className="bg-slate-50 p-3 rounded-3xl"><div className={`text-2xl font-black font-display ${c}`}>{v}</div><div className="text-xs font-bold text-slate-500 mt-1">{l}</div></div>
            ))}
          </div>
          <p className="bg-amber-50 text-amber-800 rounded-2xl px-4 py-3 text-sm font-bold flex items-center justify-center gap-1.5"><Star size={16} className="fill-amber-500 text-amber-500 shrink-0" />{note}</p>
          <div className="flex gap-3">
            <button className="btn-secondary flex-1 py-4 text-lg flex items-center justify-center gap-2" onClick={onExit}><Home size={20} />홈으로</button>
            <button className="btn-primary flex-1 py-4 text-lg flex items-center justify-center gap-2" onClick={onAgain}><RotateCcw size={20} />한 판 더</button>
          </div>
        </div>
        <div className="bg-white rounded-[2rem] p-5 border border-slate-100 shadow-sm">
          <h4 className="text-sm font-black text-slate-800 mb-3">문제별 결과</h4>
          <div className="grid gap-2">
            {r.items.map((it, i) => (
              <div key={i} className={`p-3 rounded-xl border flex justify-between items-center gap-3 ${it.ok ? 'bg-emerald-50 border-emerald-100' : 'bg-rose-50 border-rose-100'}`}>
                <div className="min-w-0"><div className="font-black text-slate-800">{it.ans}</div><div className="text-xs font-bold text-slate-500">{it.q}{it.hint && ' · 힌트 봄'}</div>{!it.ok && <div className="text-xs font-black text-rose-700 mt-0.5">내 답: {it.val}</div>}</div>
                {it.ok ? <CheckCircle2 size={18} className="text-emerald-600 shrink-0" /> : <XCircle size={18} className="text-rose-600 shrink-0" />}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
