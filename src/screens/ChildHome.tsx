import React, { useEffect, useState } from 'react';
import { BookOpen, ChevronRight, Lock, PlayCircle, Star, Volume2 } from 'lucide-react';
import { Kind } from '../types';
import { BADGES, useStore } from '../engine/store';
import { KINDS, KIND_NAME, ITEMS } from '../engine/items';
import { status } from '../engine/quiz';
import { hasKoreanVoice, onVoicesChanged } from '../engine/speech';
import { loadRound } from '../engine/resume';
import { THEMES } from '../data/themes';
import { AceNav } from '../ace/AceNav';
import { AceRewardCards } from '../ace/Rewards';
import { PlayBadge } from '../ace/playground';
import { useWallet } from '../ace/wallet';
import { roundName } from './Play';

const MENU: Record<Kind, { sub: string; icon: string }> = {
  build: { sub: '듣고 글자 만들기', icon: 'ㄱㅏ' }, spell: { sub: '틀린 글자 찾기', icon: '꽃' },
  mean: { sub: '빈칸과 반대말', icon: '뜻' }, sent: { sub: '낱말을 차례대로', icon: '문장' },
};
const Icon = ({ children, dim = false }: { children: React.ReactNode; dim?: boolean }) => <span className={`w-12 h-12 rounded-2xl flex items-center justify-center font-black shrink-0 ${dim ? 'bg-slate-200 text-slate-400' : 'bg-brand-50 text-brand-700'}`}>{children}</span>;
const Label = ({ children }: { children: React.ReactNode }) => <div className="text-xs font-black text-slate-500 px-1">{children}</div>;

export default function ChildHome({ onParent, onDaily, onMenu, onResume, onNote, onDebate, onDogam, onRewards }: { onParent: () => void; onDaily: () => void; onMenu: (k: Kind) => void; onResume: () => void; onNote: () => void; onDebate: () => void; onDogam: () => void; onRewards: () => void }) {
  const s = useStore();
  const { config, cards } = s;
  const theme = THEMES[config.theme - 1];
  const st = status(config, cards);
  const w = useWallet();
  const saved = loadRound();
  const met = ITEMS.filter(i => i.kind === 'build' && cards[i.id]);
  const [noVoice, setNoVoice] = useState(false);
  useEffect(() => {   // 목소리 목록은 늦게 오는 기기가 있음
    const check = () => setNoVoice(!hasKoreanVoice());
    const off = onVoicesChanged(check), t = setTimeout(check, 1500);
    return () => { off(); clearTimeout(t); };
  }, []);

  return (
    <div className="flex-1 overflow-y-auto p-5 break-keep">
      <header className="flex flex-wrap items-center gap-2 mb-5 max-w-lg landscape:max-w-5xl mx-auto">
        <AceNav current="korean" onParent={onParent} />
        <button onClick={onRewards} aria-label={`내 보상 보기, 별 ${w.balance}개`} className="ml-auto h-12 bg-white px-4 rounded-2xl shadow-sm border border-slate-100 flex items-center gap-2 active:scale-95 transition-transform">
          <Star size={18} className="text-amber-500 fill-amber-500" /><span className="font-black text-slate-700 text-lg font-display">{w.balance}</span><ChevronRight size={16} className="text-slate-300 -ml-1" />
        </button>
      </header>
      <div className="max-w-lg landscape:max-w-5xl mx-auto grid gap-5 landscape:grid-cols-2 landscape:gap-8 landscape:items-start">
        <div className="space-y-4">
          <div className="text-center"><h2 className="text-3xl font-black">안녕, {config.childName.trim() || '국어 에이스'}!</h2><p className="text-slate-500 font-medium mt-1">오늘은 어떤 말을 만나 볼까?</p></div>
          {noVoice && <div className="bg-rose-50 border-2 border-rose-200 rounded-3xl p-4 flex gap-3 text-sm font-bold text-rose-700"><Volume2 size={22} className="shrink-0" />한국어 목소리를 찾지 못했어요. 부모님께 "소리 확인"을 부탁해요.</div>}
          {saved && (
            <button onClick={onResume} className="w-full bg-emerald-50 border-2 border-emerald-300 rounded-3xl p-4 flex items-center gap-4 text-left text-emerald-800 active:scale-[0.98]">
              <PlayCircle size={32} className="shrink-0" /><span className="flex-1"><b className="block font-black">이어서 풀기</b><span className="text-sm font-bold">{roundName(saved.kind)} · {saved.questions.length}문제 중 {Math.min(saved.items.length + 1, saved.questions.length)}번부터</span></span><ChevronRight size={18} />
            </button>
          )}
          <button onClick={onDaily} className="w-full bg-brand-600 text-white p-6 rounded-[2rem] shadow-xl shadow-brand-200 flex items-center gap-5 text-left active:scale-[0.98] transition-transform">
            <span className="w-16 h-16 bg-white/20 rounded-2xl flex items-center justify-center shrink-0 text-2xl font-black">가나</span>
            <span className="flex-1"><b className="block text-2xl font-black">오늘의 한 판</b><span className="text-sm font-medium">{config.count}문제 · {st.fresh && st.due ? `새 문제와 복습 ${st.due}개가 기다려요` : st.fresh ? '새 문제를 만나러 가요' : st.due ? `복습 ${st.due}개가 기다려요` : '오늘 복습은 끝! 한 판 더 해도 좋아요'}</span></span><ChevronRight size={24} />
          </button>
          <Label>골라 하는 놀이터</Label>
          <div className="grid grid-cols-2 gap-3 !mt-2">
            {KINDS.map(k => (
                <button key={k} onClick={() => onMenu(k)} className="rounded-3xl p-3.5 flex items-center gap-3 text-left bg-white border-2 border-slate-200 active:scale-95 transition-transform">
                  <Icon>{MENU[k].icon}</Icon>
                  <span className="min-w-0"><b className="block font-black text-slate-700">{KIND_NAME[k]}</b><span className="block text-xs font-bold text-slate-500">{MENU[k].sub}</span><PlayBadge subject="korean" item={k} /></span>
                </button>
            ))}
            <div aria-disabled="true" className="col-span-2 rounded-3xl p-3.5 flex items-center gap-3 bg-slate-100 border-2 border-dashed border-slate-200 select-none"><Icon dim>책</Icon><span><b className="block font-black text-slate-400">이야기·책 퀴즈</b><span className="text-xs font-bold text-slate-400 flex items-center gap-1"><Lock size={11} />준비 중</span></span></div>
          </div>
        </div>
        <div className="space-y-4">
          <div className="bg-brand-50 border-2 border-brand-200 rounded-[2rem] p-5">
            <div className="text-xs font-black text-brand-700">이번 주 주제</div><div className="text-xl font-black mt-1">{theme.title}</div>
            {config.level > 1 ? <p className="text-sm font-bold text-slate-600 mt-2">토론 한 판에서 이야기해요</p>
              : <div className="flex flex-wrap gap-2 mt-3">{ITEMS.filter(i => i.kind === 'build' && i.theme === theme.no).slice(0, 6).map(i => <span key={i.id} className="bg-white rounded-xl px-3 py-1.5 text-sm font-bold">{i.kind === 'build' && i.word}</span>)}</div>}
          </div>
          <Label>부모님과 함께</Label>
          <div className="grid grid-cols-2 gap-3 !mt-2">{([['공책 받아쓰기', !s.sheet ? '문장을 듣고 공책에 써요' : s.sheet.step < s.sheet.lines.length ? `${s.sheet.step + 1}번부터 이어서 써요` : '채점을 기다려요', onNote], ['토론 한 판', '내 생각을 말해요', onDebate]] as const).map(([n, sub, go]) => <button key={n} onClick={go} className="rounded-3xl p-4 text-left bg-white border-2 border-slate-200 active:scale-95 transition-transform"><b className="block font-black text-slate-700">{n}</b><span className="text-xs font-bold text-slate-500">{sub}</span></button>)}</div>
          <button onClick={onDogam} className="w-full bg-white rounded-[2rem] border border-slate-100 shadow-sm p-5 text-left active:scale-[0.98] transition-transform">
            <span className="flex items-center justify-between"><b className="font-black flex items-center gap-2"><BookOpen size={18} className="text-brand-500" />낱말 도감</b><span className="text-xs font-bold text-brand-600 flex items-center">펼쳐 보기<ChevronRight size={14} /></span></span>
            <span className="text-xs font-bold text-slate-500">만난 낱말 {met.length}개 · 다 외운 낱말 {met.filter(i => cards[i.id].box >= 5).length}개</span>
          </button>
          <AceRewardCards subject="korean" badges={BADGES} onOpen={onRewards} />
        </div>
      </div>
    </div>
  );
}
