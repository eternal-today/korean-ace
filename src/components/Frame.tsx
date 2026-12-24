/** 문제 화면 틀: 왼쪽 문제 카드, 오른쪽 답, 아래 버튼. 버튼 자리는 모든 문제에서 같음 (세로로 들면 위아래로) */
import React from 'react';
import { ArrowRight, Home, Lightbulb, Star } from 'lucide-react';
import { tap } from './ui';

/** 부모님과 함께 하는 메뉴의 맨 윗줄 */
export const TopBar = ({ title, onHome, homeLabel = '나가기', children }: { title: string; onHome: () => void; homeLabel?: string; children?: React.ReactNode }) => (
  <div className="shrink-0 px-4 py-3 flex items-center gap-3">
    <button onClick={onHome} aria-label={homeLabel} className="shrink-0 w-11 h-11 bg-white rounded-xl flex items-center justify-center shadow-sm border border-slate-100 text-slate-500"><Home size={18} /></button>
    <h1 className="flex-1 min-w-0 text-xl max-sm:text-lg font-black break-keep">{title}</h1>
    <span className="shrink-0 font-black text-slate-500">{children}</span>
  </div>
);

export function Frame({ caption, tag, card, answer, hint, reset, main, done, foldAnswer }: {
  caption: string; tag?: string; card: React.ReactNode; answer: React.ReactNode;
  hint?: { left: number; onPress: () => void } | null;
  reset?: { label: string; onPress: () => void } | null;
  main: { label: string; onPress: () => void; disabled?: boolean };
  /** 답한 뒤인지. 휴대폰처럼 좁은 화면에서는 설명이 한눈에 보이게 문제 카드를 키움 */
  done: boolean;
  /** 답한 뒤 다시 볼 필요가 없는 답 칸 (타일, 낱말 카드) → 휴대폰에서는 접음 */
  foldAnswer?: boolean;
}) {
  return (
    <div className={`flex-1 min-h-0 grid grid-rows-[minmax(0,1fr)_minmax(0,1.15fr)_auto] ${done ? (foldAnswer ? 'max-sm:grid-rows-[minmax(0,1fr)_auto]' : 'max-sm:grid-rows-[auto_minmax(0,1fr)_auto]') : ''} landscape:grid-rows-[minmax(0,1fr)_auto] landscape:grid-cols-2 gap-3 landscape:gap-x-5 px-4 pb-4`}>
      <div className="min-h-0 overflow-y-auto bg-white rounded-[2rem] border border-slate-100 shadow-xl shadow-slate-200/50 p-4 max-sm:p-3 flex flex-col items-center text-center break-keep">
        <div className="w-full flex items-center justify-center gap-2 text-sm font-bold text-slate-500 shrink-0">
          {caption}{tag && <span className="bg-brand-100 text-brand-700 text-xs font-black px-2.5 py-1 rounded-full">{tag}</span>}
        </div>
        <div className="flex-1 w-full flex flex-col items-center justify-center gap-4 max-sm:gap-2.5 py-2 max-sm:pb-0">{card}</div>
      </div>
      <div className={`min-h-0 overflow-y-auto flex flex-col gap-2.5 max-sm:gap-2 ${done && foldAnswer ? 'max-sm:hidden' : ''}`}>{answer}</div>
      <div className="grid grid-cols-[1.7fr_1fr] gap-2.5 landscape:contents">
        <div className="flex gap-2.5 min-w-0">
          {hint && (
            <button onClick={hint.onPress} className="btn-secondary flex-1 min-w-0 h-16 !px-1 text-sm sm:text-base flex items-center justify-center gap-1 whitespace-nowrap">
              <Lightbulb size={18} className="text-amber-500 shrink-0" />힌트 {hint.left > 0 ? <span className="text-xs text-slate-500">{hint.left}번</span> : <span className="text-xs text-amber-700 flex items-center gap-0.5"><Star size={12} className="fill-amber-500 text-amber-500" />1</span>}
            </button>
          )}
          {reset && <button onClick={reset.onPress} className="btn-secondary flex-1 min-w-0 h-16 !px-1 text-sm sm:text-base whitespace-nowrap">{reset.label}</button>}
        </div>
        <button {...tap(main.onPress)} disabled={main.disabled} className="btn-primary min-w-0 h-16 !px-2 text-lg sm:text-xl font-black whitespace-nowrap flex items-center justify-center gap-2">
          {main.label}{!main.disabled && <ArrowRight size={22} />}
        </button>
      </div>
    </div>
  );
}

/** 답한 뒤 왼쪽 카드에 나오는 설명 */
export function Explain({ ok, title, children }: { ok: boolean; title: string; children?: React.ReactNode }) {
  return (
    <div role="status" className={`animate-slide-up w-full max-w-md rounded-3xl px-5 py-3 ${ok ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'}`}>
      <div className="font-black text-lg">{title}</div>
      {children && <div className="text-base font-medium text-slate-700 leading-relaxed mt-0.5">{children}</div>}
    </div>
  );
}
