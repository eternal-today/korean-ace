/** 낱말 도감: 글자 조립에서 만난 낱말. 누르면 읽어 줌 */
import React from 'react';
import { ChevronLeft } from 'lucide-react';
import { useStore } from '../engine/store';
import { ITEMS, fullText } from '../engine/items';
import { toneOf } from '../engine/srs';
import { speak } from '../engine/speech';
import { THEMES } from '../data/themes';
import { PACKS } from '../data/levels';

const TONE = { none: '', grey: 'bg-slate-100 border-slate-200 text-slate-600', color: 'bg-brand-50 border-brand-200 text-brand-800', gold: 'bg-amber-50 border-amber-400 text-amber-800' };
export default function Dogam({ onBack }: { onBack: () => void }) {
  const { cards, config } = useStore();
  return (
    <div className="flex-1 overflow-y-auto p-5">
      <div className="max-w-5xl mx-auto space-y-5 break-keep">
        <div className="flex items-center gap-3"><button onClick={onBack} aria-label="뒤로" className="w-11 h-11 bg-white rounded-xl border border-slate-100 shadow-sm flex items-center justify-center text-slate-500"><ChevronLeft /></button><h2 className="text-2xl font-black">낱말 도감</h2></div>
        <p className="text-sm font-bold text-slate-500">누르면 읽어 줘요. 맞힐수록 회색 → 분홍 → 금색이 돼요.</p>
        {[...PACKS.filter(p => p.level <= config.level).reverse(), ...THEMES.filter(t => t.no <= config.theme)].map(t => (
          <section key={t.no} className="space-y-2"><h3 className="font-black text-slate-700">{'level' in t ? `난이도 ${t.title}` : t.title}</h3>
            <div className="flex flex-wrap gap-2">{ITEMS.map(i => {
              if (i.kind !== 'build' || i.theme !== t.no) return null;
              const tone = toneOf(cards[i.id]);
              return tone === 'none' ? <span key={i.id} className="rounded-2xl border-2 border-dashed border-slate-200 text-slate-400 px-4 py-2.5 text-xl font-black">?</span>
                : <button key={i.id} onClick={() => speak(i.word, fullText(i))} className={`rounded-2xl border-2 px-4 py-2.5 text-xl font-black active:scale-95 ${TONE[tone]}`}>{i.word}</button>;
            })}</div>
          </section>
        ))}
      </div>
    </div>
  );
}
