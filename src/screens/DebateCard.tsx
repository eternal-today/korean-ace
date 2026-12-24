import React, { useState } from 'react';
import { ScoreKey } from '../types';
import { actions, useStore } from '../engine/store';
import { CRITERIA, totalOf } from '../engine/debate';
import { Turns } from './DebateScreen';
import { Card } from './Parent';

/** 부모님 화면의 토론 기록 */
export default function DebateCard() {
  const { debates } = useStore();
  const [open, setOpen] = useState<number | null>(null);
  const [sure, setSure] = useState<number | null>(null);
  return (
    <Card title={`토론 기록 (${debates.length}번)`}>
      {!debates.length ? <p className="text-sm text-slate-500">아직 한 토론이 없어요.</p> : <p className="text-xs text-slate-500">이 기기에만 남아요. 소리는 저장하지 않고 글만 있어요.</p>}
      <div className="space-y-2">{debates.map(d => { const total = totalOf(d.scores); return (
        <div key={d.ts} className="border border-slate-200 rounded-xl">
          <button onClick={() => { setOpen(open === d.ts ? null : d.ts); setSure(null); }} aria-expanded={open === d.ts} className="w-full p-3 flex justify-between gap-3 text-sm font-bold text-slate-700 text-left"><span>{d.date} {d.topic}</span><span className="shrink-0">{total === null ? '' : `${total}점`}</span></button>
          {open === d.ts && <div className="px-3 pb-3 space-y-3 text-sm">
            <p className="text-slate-600">아이 생각: {d.first}{d.last !== d.first && ` → ${d.last}`} · {d.partner}와 함께</p>
            <div className="space-y-1">{CRITERIA.map(c => { const s = d.scores[c.key as ScoreKey]; return <div key={c.key} className="text-slate-600"><b className="text-slate-800">{c.name} {s.level ? `${s.level}/3` : '고르지 않음'}</b> {s.why}</div>; })}</div>
            {(d.best.quote || d.best.why) && <p className="text-slate-600"><b className="text-slate-800">멋진 말</b> {d.best.quote && `“${d.best.quote}” `}{d.best.why}</p>}
            {d.next.tip && <p className="text-slate-600"><b className="text-slate-800">다음에</b> {d.next.tip}{d.next.example && ` (“${d.next.example}”)`}</p>}
            <Turns turns={d.turns} partner={d.partner} />
            <button onClick={() => (sure === d.ts ? actions.deleteDebate(d.ts) : setSure(d.ts))} className="text-xs font-bold text-rose-700 underline">{sure === d.ts ? '정말 지울까요? 한 번 더 누르면 지워져요' : '이 기록 지우기'}</button>
          </div>}
        </div>
      ); })}</div>
    </Card>
  );
}
