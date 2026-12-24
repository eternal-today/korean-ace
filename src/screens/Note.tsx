/** 공책 받아쓰기: 듣고 공책에 쓰기 → 부모님이 틀린 글자만 눌러 채점 (에이스 홈 PIN) */
import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Home, PencilLine, Star, Volume2 } from 'lucide-react';
import { RoundRecord, Sheet } from '../types';
import { Milestone, actions, getState, useStore } from '../engine/store';
import { gradeSheet, newSheet, noteTotal, traitOf } from '../engine/note';
import { fullText } from '../engine/items';
import { speak, stopSpeak } from '../engine/speech';
import { askHubPin, fireConfetti } from '../components/ui';
import { TopBar } from '../components/Frame';

export default function Note({ onExit, onMilestone }: { onExit: () => void; onMilestone: (m: Milestone) => void }) {
  const { sheet } = useStore();
  const [grading, setGrading] = useState(false);
  const [done, setDone] = useState<RoundRecord | null>(null);
  useEffect(() => { if (!getState().sheet) actions.setSheet(newSheet(getState().config, getState().cards)); return stopSpeak; }, []);

  if (done) return <Done r={done} onExit={onExit} />;
  if (!sheet) return null;
  if (grading) return <Grade sheet={sheet} onBack={() => setGrading(false)} onDone={wrong => {
    const g = gradeSheet(sheet, wrong, getState().records, getState().cards);
    for (const w of sheet.words) actions.setCard(w.id, g.cards[w.id]);
    const m = actions.addRecord(g.record);
    actions.setSheet(null); setDone(g.record);
    if (g.record.correct === g.record.total) setTimeout(() => fireConfetti('big'), 300);
    if (m) setTimeout(() => onMilestone(m), 1400);
  }} />;
  if (sheet.step >= sheet.words.length) return (
    <div className="flex flex-col h-full max-w-6xl mx-auto w-full">
      <TopBar title="공책 받아쓰기" onHome={onExit} />
      <div className="flex-1 min-h-0 px-4 pb-4 flex">
        <div className="m-auto bg-white rounded-[2.5rem] border border-slate-100 shadow-xl shadow-slate-200/50 p-8 max-sm:p-6 w-full max-w-lg text-center space-y-5 break-keep">
          <div className="text-6xl">📒</div>
          <div><h2 className="text-3xl font-black">다 썼어요!</h2><p className="text-slate-500 font-medium mt-2">공책을 부모님께 보여 드려요. 부모님이 채점하면 별을 받을 수 있어요.</p></div>
          <button className="btn-primary w-full h-16 text-xl font-black" onClick={() => askHubPin('채점은 에이스 홈 PIN으로 열어요', () => setGrading(true))}>부모님이 채점하기</button>
          <div className="flex gap-3">
            <button className="btn-secondary flex-1 h-14 px-2" onClick={() => actions.setSheet({ ...sheet, step: 0 })}>처음부터 다시 듣기</button>
            <button className="btn-secondary flex-1 h-14 px-2" onClick={onExit}>나중에 할래요</button>
          </div>
        </div>
      </div>
    </div>
  );
  return <Write key={`${sheet.ts}${sheet.step}`} sheet={sheet} onHome={onExit} />;
}

function Write({ sheet, onHome }: { sheet: Sheet; onHome: () => void }) {
  const w = sheet.words[sheet.step], last = sheet.step === sheet.words.length - 1;
  const say = () => speak(w.word, fullText(w), w.word);
  useEffect(() => { const t = setTimeout(say, 350); return () => { clearTimeout(t); stopSpeak(); }; }, []);
  const go = (step: number) => actions.setSheet({ ...sheet, step });
  return (
    <div className="flex flex-col h-full max-w-6xl mx-auto w-full">
      <TopBar title="공책 받아쓰기" onHome={onHome}>{sheet.step + 1}/{sheet.words.length}</TopBar>
      <div className="flex-1 min-h-0 px-4 pb-4 flex flex-col gap-3">
        <div className="flex-1 min-h-0 overflow-y-auto bg-white rounded-[2rem] border border-slate-100 shadow-xl shadow-slate-200/50 p-5 flex flex-col items-center justify-center gap-6 max-sm:gap-4 text-center break-keep">
          <div className="text-lg font-bold text-slate-500 flex items-center gap-2"><PencilLine size={20} />공책 <b className="text-brand-700">{sheet.step + 1}번</b> 줄에 써요</div>
          <button onClick={say} className="rounded-full bg-brand-50 text-brand-700 font-black flex items-center gap-3 px-9 h-20 max-sm:h-16 text-2xl active:scale-95 transition-transform"><Volume2 size={32} />다시 듣기</button>
          <div className="text-[clamp(1.4rem,5vmin,2.4rem)] font-black text-slate-700">{w.before}<span className="inline-block min-w-28 border-b-4 border-brand-500">&nbsp;</span>{w.after}</div>
          <p className="text-sm font-bold text-slate-500">소리는 몇 번이든 다시 들을 수 있어요. 빈칸에 들어갈 말만 써요.</p>
        </div>
        <div className="grid grid-cols-[1fr_1.7fr] landscape:grid-cols-2 gap-2.5 landscape:gap-x-5 shrink-0">
          <button className="btn-secondary h-16 !px-2 text-base sm:text-lg flex items-center justify-center gap-2 disabled:opacity-40" disabled={!sheet.step} onClick={() => go(sheet.step - 1)}><ArrowLeft size={20} />앞 낱말</button>
          <button className="btn-primary h-16 !px-2 text-lg sm:text-xl font-black flex items-center justify-center gap-2" onClick={() => go(sheet.step + 1)}>{last ? '다 썼어요' : '썼어요, 다음'}<ArrowRight size={22} /></button>
        </div>
      </div>
    </div>
  );
}

function Grade({ sheet, onBack, onDone }: { sheet: Sheet; onBack: () => void; onDone: (wrong: number[][]) => void }) {
  const [wrong, setWrong] = useState<number[][]>(sheet.words.map(() => []));
  const flip = (n: number, i: number) => setWrong(wrong.map((l, k) => (k !== n ? l : l.includes(i) ? l.filter(x => x !== i) : [...l, i].sort())));
  const right = wrong.filter(l => !l.length).length;
  const { records } = useStore();
  const total = noteTotal(records) + right;
  return (
    <div className="flex flex-col h-full max-w-6xl mx-auto w-full">
      <TopBar title="공책 받아쓰기 채점" onHome={onBack} homeLabel="뒤로"><span className="bg-trust-100 text-trust-700 text-xs font-black px-3 py-1.5 rounded-full">부모님 확인됨</span></TopBar>
      <div className="flex-1 min-h-0 overflow-y-auto landscape:overflow-visible px-4 pb-4 grid gap-4 landscape:grid-cols-[1.5fr_1fr] content-start landscape:content-stretch">
        <div className="bg-white rounded-[2rem] border border-slate-100 shadow-sm p-5 max-sm:p-4 landscape:min-h-0 landscape:overflow-y-auto flex flex-col gap-2.5">
          <p className="font-bold text-slate-600 break-keep">공책과 비교해 <b className="text-rose-700">틀린 글자만</b> 눌러 주세요. 다시 누르면 취소돼요.</p>
          {sheet.words.map((w, n) => (
            <div key={w.id} className="flex items-center gap-2.5 max-sm:gap-1.5 border-t border-slate-100 pt-2.5">
              <span className="w-6 text-center font-black text-slate-400">{n + 1}</span>
              {[...w.word].map((ch, i) => { const bad = wrong[n].includes(i); return (
                <button key={i} onClick={() => flip(n, i)} aria-pressed={bad} aria-label={`${n + 1}번 ${ch}${bad ? ' 틀림' : ''}`} className={`w-16 h-16 max-sm:w-12 max-sm:h-12 rounded-2xl border-[3px] text-3xl max-sm:text-2xl font-black active:scale-95 ${bad ? 'bg-rose-50 border-rose-500 text-rose-700' : 'bg-white border-slate-200 text-slate-800'}`}>{ch}</button>
              ); })}
              <span className={`ml-auto text-sm max-sm:text-xs font-black whitespace-nowrap ${wrong[n].length ? 'text-rose-700' : 'text-emerald-700'}`}>{wrong[n].length ? '다시 볼 낱말' : '맞았어요'}</span>
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-3 landscape:min-h-0">
          <div className="bg-white rounded-[2rem] border border-slate-100 shadow-sm p-5 flex items-center justify-between"><span className="font-black text-slate-600">맞힌 낱말</span><span className="text-3xl font-black font-display">{right} <span className="text-slate-400 text-xl">/ {sheet.words.length}</span></span></div>
          <div className="bg-white rounded-[2rem] border border-slate-100 shadow-sm p-5 landscape:flex-1 landscape:min-h-0 landscape:overflow-y-auto space-y-2 break-keep">
            <div className="font-black text-slate-600">다시 만날 낱말</div>
            {right === sheet.words.length && <p className="text-sm font-bold text-slate-500">틀린 글자가 없으면 그대로 끝내 주세요.</p>}
            {sheet.words.map((w, n) => wrong[n].length > 0 && <div key={w.id} className="bg-rose-50 rounded-2xl px-4 py-2.5 flex justify-between gap-3 items-center"><b className="font-black">{w.word}</b><span className="text-sm font-bold text-rose-700 text-right">{[...new Set(wrong[n].map(i => traitOf(w.word[i])))].join(', ')}</span></div>)}
            {right < sheet.words.length && <p className="text-xs font-bold text-slate-500">글자 조립과 오늘의 한 판에 다시 나와요.</p>}
          </div>
          <p className="text-xs font-bold text-slate-500 text-center break-keep">공책에서 맞힌 낱말은 이어서 세어 5개마다 별 1개 (지금 {total}개째)</p>
          <button className="btn-primary h-16 text-xl font-black shrink-0" onClick={() => onDone(wrong)}>채점 끝내기</button>
        </div>
      </div>
    </div>
  );
}

function Done({ r, onExit }: { r: RoundRecord; onExit: () => void }) {
  const { records } = useStore();
  const left = 5 - (noteTotal(records) % 5);
  const again = r.items.filter(i => !i.ok);
  return (
    <div className="flex-1 overflow-y-auto p-5 flex">
      <div className="m-auto bg-white rounded-[2.5rem] p-7 shadow-xl shadow-slate-200/50 border border-slate-100 text-center space-y-4 break-keep w-full max-w-lg">
        <div className="text-6xl">{again.length ? '✏️' : '🏆'}</div>
        <div><h2 className="text-3xl font-black">{r.total}개 가운데 {r.correct}개 맞았어요!</h2>{again.length > 0 && <p className="text-slate-500 font-medium mt-2">{again.map(i => `‘${i.ans}’`).join(', ')} — 곧 다시 만나서 연습해요</p>}</div>
        <p className="bg-amber-50 text-amber-800 rounded-2xl px-4 py-3 text-sm font-bold flex items-center justify-center gap-1.5"><Star size={16} className="fill-amber-500 text-amber-500 shrink-0" />{r.stars ? `별 ${r.stars}개를 받았어요!` : ''} 다음 별까지 맞힌 낱말 {left}개</p>
        <button className="btn-primary w-full h-16 text-xl font-black flex items-center justify-center gap-2" onClick={onExit}><Home size={20} />홈으로</button>
      </div>
    </div>
  );
}
