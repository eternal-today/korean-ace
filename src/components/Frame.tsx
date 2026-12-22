/** 문제 화면 틀: 왼쪽 문제 카드, 오른쪽 답, 아래 버튼. 버튼 자리는 모든 문제에서 같음 (세로로 들면 위아래로) */
import React from 'react';
import { ArrowRight, Lightbulb } from 'lucide-react';
import { tap } from './ui';

export function Frame({ caption, tag, card, answer, hint, reset, main }: {
  caption: string; tag?: string; card: React.ReactNode; answer: React.ReactNode;
  hint?: { left: number; onPress: () => void; disabled: boolean } | null;
  reset?: { label: string; onPress: () => void } | null;
  main: { label: string; onPress: () => void; disabled?: boolean };
}) {
  return (
    <div className="flex-1 min-h-0 grid grid-rows-[minmax(0,1fr)_minmax(0,1.15fr)_auto] landscape:grid-rows-[minmax(0,1fr)_auto] landscape:grid-cols-2 gap-3 landscape:gap-x-5 px-4 pb-4">
      <div className="min-h-0 overflow-y-auto bg-white rounded-[2rem] border border-slate-100 shadow-xl shadow-slate-200/50 p-4 flex flex-col items-center text-center break-keep">
        <div className="w-full flex items-center justify-center gap-2 text-sm font-bold text-slate-500 shrink-0">
          {caption}{tag && <span className="bg-brand-100 text-brand-700 text-xs font-black px-2.5 py-1 rounded-full">{tag}</span>}
        </div>
        <div className="flex-1 w-full flex flex-col items-center justify-center gap-4 py-2">{card}</div>
      </div>
      <div className="min-h-0 overflow-y-auto flex flex-col gap-2.5 landscape:order-none">{answer}</div>
      <div className="flex gap-3 landscape:contents">
        <div className="flex gap-3 w-[45%] landscape:w-auto">
          {hint && (
            <button onClick={hint.onPress} disabled={hint.disabled} className="btn-secondary flex-1 h-16 px-2 flex items-center justify-center gap-1.5 whitespace-nowrap">
              <Lightbulb size={18} className="text-amber-500 shrink-0" />힌트 <span className="text-xs text-slate-500">{hint.left}번</span>
            </button>
          )}
          {reset && <button onClick={reset.onPress} className="btn-secondary flex-1 h-16 px-2 whitespace-nowrap">{reset.label}</button>}
        </div>
        <button {...tap(main.onPress)} disabled={main.disabled} className="btn-primary flex-1 h-16 text-xl font-black flex items-center justify-center gap-2">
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
