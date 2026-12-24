/** 공책 받아쓰기: 듣고 공책에 쓰기 → 부모님이 틀린 글자만 눌러 채점 (에이스 홈 PIN) */
import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, Home, PencilLine, Star, Volume2 } from 'lucide-react';
import { RoundRecord, Sheet } from '../types';
import { Milestone, actions, getState, useStore } from '../engine/store';
import { bare, gradeSheet, newSheet, noteTotal, traitOf, wordsOf, wrongWords } from '../engine/note';
import { speak, speakSlow, stopSpeak } from '../engine/speech';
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
    for (const [id, card] of Object.entries(g.cards)) actions.setCard(id, card);
    const m = actions.addRecord(g.record);
    actions.setSheet(null); setDone(g.record);
    if (g.record.correct === g.record.total) setTimeout(() => fireConfetti('big'), 300);
    if (m) setTimeout(() => onMilestone(m), 1400);
  }} />;
  if (sheet.step >= sheet.lines.length) return (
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
  const { text } = sheet.lines[sheet.step], last = sheet.step === sheet.lines.length - 1;
  const say = () => speak(text, text);
  useEffect(() => { const t = setTimeout(say, 350); return () => { clearTimeout(t); stopSpeak(); }; }, []);
  const go = (step: number) => actions.setSheet({ ...sheet, step });
  const listen = 'rounded-full font-black flex items-center gap-2.5 px-8 max-sm:px-5 h-20 max-sm:h-14 text-2xl max-sm:text-lg active:scale-95 transition-transform';
  return (
    <div className="flex flex-col h-full max-w-6xl mx-auto w-full">
      <TopBar title="공책 받아쓰기" onHome={onHome}>{sheet.step + 1}/{sheet.lines.length}</TopBar>
      <div className="flex-1 min-h-0 px-4 pb-4 flex flex-col gap-3">
        <div className="flex-1 min-h-0 overflow-y-auto bg-white rounded-[2rem] border border-slate-100 shadow-xl shadow-slate-200/50 p-5 flex flex-col items-center justify-center gap-7 max-sm:gap-5 text-center break-keep">
          <div className="text-lg font-bold text-slate-500 flex items-center gap-2"><PencilLine size={20} />공책 <b className="text-brand-700">{sheet.step + 1}번</b>에 문장을 써요</div>
          <div className="flex flex-wrap justify-center gap-3">
            <button onClick={say} className={`${listen} bg-brand-50 text-brand-700`}><Volume2 size={30} />다시 듣기</button>
            <button onClick={() => speakSlow(text)} className={`${listen} bg-slate-100 text-slate-600`}>천천히 듣기</button>
          </div>
          <div className="flex flex-wrap justify-center items-end gap-x-6 gap-y-4 max-sm:gap-x-4" aria-label={`낱말 ${wordsOf(text).length}개`}>{wordsOf(text).map((w, i) => <span key={i} className="border-b-4 border-brand-300 h-9" style={{ width: `${bare(w.word).length * 2.1}rem` }} />)}<b className="text-3xl leading-none -ml-4">{text.slice(-1)}</b></div>
          <p className="text-sm font-bold text-slate-500">줄 하나가 낱말 하나예요. 줄 사이는 띄어 써요. 소리는 몇 번이든 다시 들을 수 있어요.</p>
        </div>
        <div className="grid grid-cols-[1fr_1.7fr] landscape:grid-cols-2 gap-2.5 landscape:gap-x-5 shrink-0">
          <button className="btn-secondary h-16 !px-2 text-base sm:text-lg flex items-center justify-center gap-2 disabled:opacity-40" disabled={!sheet.step} onClick={() => go(sheet.step - 1)}><ArrowLeft size={20} />앞 문장</button>
          <button className="btn-primary h-16 !px-2 text-lg sm:text-xl font-black flex items-center justify-center gap-2" onClick={() => go(sheet.step + 1)}>{last ? '다 썼어요' : '썼어요, 다음'}<ArrowRight size={22} /></button>
        </div>
      </div>
    </div>
  );
}

function Grade({ sheet, onBack, onDone }: { sheet: Sheet; onBack: () => void; onDone: (wrong: number[][]) => void }) {
  const [wrong, setWrong] = useState<number[][]>(sheet.lines.map(() => []));
  const flip = (n: number, i: number) => setWrong(wrong.map((l, k) => (k !== n ? l : l.includes(i) ? l.filter(x => x !== i) : [...l, i].sort((a, b) => a - b))));
  const all = sheet.lines.reduce((a, l) => a + wordsOf(l.text).length, 0);
  const miss = sheet.lines.flatMap((l, n) => wrongWords(l.text, wrong[n]).map(w => ({ ...w, traits: wrong[n].filter(i => i >= w.from && i < w.from + w.word.length).map(i => traitOf(l.text[i])) })));
  const right = all - miss.length;
  const { records } = useStore();
  return (
    <div className="flex flex-col h-full max-w-6xl mx-auto w-full">
      <TopBar title="공책 받아쓰기 채점" onHome={onBack} homeLabel="뒤로"><span className="bg-trust-100 text-trust-700 text-xs font-black px-3 py-1.5 rounded-full">부모님 확인됨</span></TopBar>
      <div className="flex-1 min-h-0 overflow-y-auto landscape:overflow-visible px-4 pb-4 grid gap-4 landscape:grid-cols-[1.7fr_1fr] content-start landscape:content-stretch">
        <div className="bg-white rounded-[2rem] border border-slate-100 shadow-sm p-5 max-sm:p-4 landscape:min-h-0 landscape:overflow-y-auto flex flex-col gap-3">
          <p className="font-bold text-slate-600 break-keep">공책과 비교해 <b className="text-rose-700">틀린 글자만</b> 눌러 주세요. 다시 누르면 취소돼요. 띄어쓰기는 채점하지 않아요.</p>
          {sheet.lines.map((l, n) => (
            <div key={l.id} className="flex gap-2.5 border-t border-slate-100 pt-3">
              <span className="w-5 shrink-0 text-center font-black text-slate-400 leading-[3.5rem] max-sm:leading-[2.75rem]">{n + 1}</span>
              <div className="flex flex-wrap gap-x-5 gap-y-2 max-sm:gap-x-3">{wordsOf(l.text).map(w => <div key={w.from} className="flex gap-1">{[...bare(w.word)].map((ch, k) => { const i = w.from + k, bad = wrong[n].includes(i); return (
                <button key={i} onClick={() => flip(n, i)} aria-pressed={bad} aria-label={`${n + 1}번 ${ch}${bad ? ' 틀림' : ''}`} className={`w-14 h-14 max-sm:w-11 max-sm:h-11 rounded-xl border-[3px] text-2xl max-sm:text-xl font-black active:scale-95 ${bad ? 'bg-rose-50 border-rose-500 text-rose-700' : 'bg-white border-slate-200 text-slate-800'}`}>{ch}</button>
              ); })}</div>)}</div>
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-3 landscape:min-h-0">
          <div className="bg-white rounded-[2rem] border border-slate-100 shadow-sm p-5 flex items-center justify-between"><span className="font-black text-slate-600">맞힌 낱말</span><span className="text-3xl font-black font-display">{right} <span className="text-slate-400 text-xl">/ {all}</span></span></div>
          <div className="bg-white rounded-[2rem] border border-slate-100 shadow-sm p-5 landscape:flex-1 landscape:min-h-0 landscape:overflow-y-auto space-y-2 break-keep">
            <div className="font-black text-slate-600">틀린 낱말</div>
            {!miss.length && <p className="text-sm font-bold text-slate-500">틀린 글자가 없으면 그대로 끝내 주세요.</p>}
            {miss.map((w, i) => <div key={i} className="bg-rose-50 rounded-2xl px-4 py-2.5 flex justify-between gap-3 items-center"><b className="font-black">{bare(w.word)}</b><span className="text-sm font-bold text-rose-700 text-right">{[...new Set(w.traits)].join(', ')}</span></div>)}
            {miss.length > 0 && <p className="text-xs font-bold text-slate-500">틀린 문장은 다음 받아쓰기에 다시 나와요.</p>}
          </div>
          <p className="text-xs font-bold text-slate-500 text-center break-keep">공책에서 맞힌 낱말은 이어서 세어 5개마다 별 1개 (지금 {noteTotal(records) + right}개째)</p>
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
        <div><h2 className="text-3xl font-black">낱말 {r.total}개 가운데 {r.correct}개 맞았어요!</h2>{again.length > 0 && <p className="text-slate-500 font-medium mt-2">틀린 문장은 다음에 다시 만나서 연습해요</p>}</div>
        <p className="bg-amber-50 text-amber-800 rounded-2xl px-4 py-3 text-sm font-bold flex items-center justify-center gap-1.5"><Star size={16} className="fill-amber-500 text-amber-500 shrink-0" />{r.stars ? `별 ${r.stars}개를 받았어요!` : ''} 다음 별까지 맞힌 낱말 {left}개</p>
        <button className="btn-primary w-full h-16 text-xl font-black flex items-center justify-center gap-2" onClick={onExit}><Home size={20} />홈으로</button>
      </div>
    </div>
  );
}
