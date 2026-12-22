import React, { useEffect, useState } from 'react';
import { BookOpen, ChevronRight, Lock, PlayCircle, Star, Volume2 } from 'lucide-react';
import { Kind } from '../types';
import { BADGES, earnedStars, starPlaysLeft, useStore } from '../engine/store';
import { KINDS, KIND_NAME, ITEMS } from '../engine/items';
import { status } from '../engine/quiz';
import { hasKoreanVoice, onVoicesChanged } from '../engine/speech';
import { loadRound } from '../engine/resume';
import { THEMES } from '../data/themes';
import { LINKS, SUBJECTS } from '../ace/links';
import { BadgeIcon } from '../components/ui';
import { roundName } from './Play';

const MENU: Record<Kind, { sub: string; icon: string }> = {
  build: { sub: '듣고 글자 만들기', icon: 'ㄱㅏ' }, spell: { sub: '틀린 글자 찾기', icon: '꽃' },
  mean: { sub: '빈칸과 반대말', icon: '뜻' }, sent: { sub: '낱말을 차례대로', icon: '문장' },
};
const chip = 'h-12 px-3.5 bg-white rounded-2xl flex items-center gap-1.5 shadow-sm border border-slate-100 text-sm font-black active:scale-95 transition-transform';
const Icon = ({ children, dim = false }: { children: React.ReactNode; dim?: boolean }) => <span className={`w-12 h-12 rounded-2xl flex items-center justify-center font-black shrink-0 ${dim ? 'bg-slate-200 text-slate-400' : 'bg-brand-50 text-brand-700'}`}>{children}</span>;
const Label = ({ children }: { children: React.ReactNode }) => <div className="text-xs font-black text-slate-500 px-1">{children}</div>;

export default function ChildHome({ onParent, onDaily, onMenu, onResume, onDogam }: { onParent: () => void; onDaily: () => void; onMenu: (k: Kind) => void; onResume: () => void; onDogam: () => void }) {
  const s = useStore();
  const { config, cards } = s;
  const theme = THEMES[config.theme - 1];
  const st = status(config, cards);
  const stars = earnedStars(s);
  const saved = loadRound();
  const next = BADGES.find(b => stars < b.need);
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
        <button onClick={onParent} className={`${chip} text-slate-600`}><Lock size={16} />부모님</button>
        <a href={LINKS.home} className={`${chip} text-slate-600`}><Star size={16} className="text-amber-500 fill-amber-500" />에이스 홈</a>
        {SUBJECTS.map(x => <a key={x.id} href={x.href} className={chip} style={{ color: x.color }}><span className="w-6 h-6 rounded-lg flex items-center justify-center text-white text-xs" style={{ background: x.color }}>{x.mark}</span>{x.name}</a>)}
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
            {KINDS.map(k => {
              const left = starPlaysLeft(s, k);
              return (
                <button key={k} onClick={() => onMenu(k)} className="rounded-3xl p-3.5 flex items-center gap-3 text-left bg-white border-2 border-slate-200 active:scale-95 transition-transform">
                  <Icon>{MENU[k].icon}</Icon>
                  <span className="min-w-0"><b className="block font-black text-slate-700">{KIND_NAME[k]}</b><span className="block text-xs font-bold text-slate-500">{MENU[k].sub}</span><span className={`block text-xs font-bold ${left ? 'text-emerald-700' : 'text-slate-500'}`}>{left ? `오늘 별 받기 ${left}번` : '지금은 별 없이 연습'}</span></span>
                </button>
              );
            })}
            <div aria-disabled="true" className="col-span-2 rounded-3xl p-3.5 flex items-center gap-3 bg-slate-100 border-2 border-dashed border-slate-200 select-none"><Icon dim>책</Icon><span><b className="block font-black text-slate-400">이야기·책 퀴즈</b><span className="text-xs font-bold text-slate-400 flex items-center gap-1"><Lock size={11} />준비 중</span></span></div>
          </div>
        </div>
        <div className="space-y-4">
          <div className="bg-brand-50 border-2 border-brand-200 rounded-[2rem] p-5">
            <div className="text-xs font-black text-brand-700">이번 주 주제</div><div className="text-xl font-black mt-1">{theme.title}</div>
            <div className="flex flex-wrap gap-2 mt-3">{ITEMS.filter(i => i.kind === 'build' && i.theme === theme.no).slice(0, 6).map(i => <span key={i.id} className="bg-white rounded-xl px-3 py-1.5 text-sm font-bold">{i.kind === 'build' && i.word}</span>)}</div>
          </div>
          <Label>부모님과 함께</Label>
          <div className="grid grid-cols-2 gap-3 !mt-2">{['공책 받아쓰기', '토론 한 판'].map(n => <div key={n} aria-disabled="true" className="rounded-3xl p-4 bg-slate-100 border-2 border-dashed border-slate-200 select-none"><b className="block font-black text-slate-400">{n}</b><span className="text-xs font-bold text-slate-400 flex items-center gap-1"><Lock size={11} />준비 중</span></div>)}</div>
          <button onClick={onDogam} className="w-full bg-white rounded-[2rem] border border-slate-100 shadow-sm p-5 text-left active:scale-[0.98] transition-transform">
            <span className="flex items-center justify-between"><b className="font-black flex items-center gap-2"><BookOpen size={18} className="text-brand-500" />낱말 도감</b><span className="text-xs font-bold text-brand-600 flex items-center">펼쳐 보기<ChevronRight size={14} /></span></span>
            <span className="text-xs font-bold text-slate-500">만난 낱말 {met.length}개 · 다 외운 낱말 {met.filter(i => cards[i.id].box >= 5).length}개</span>
          </button>
          <div className="bg-white rounded-[2rem] border border-slate-100 shadow-sm p-5 space-y-3">
            <div className="flex items-center justify-between"><b className="font-black">국어에서 모은 별</b><span className="flex items-center gap-1.5 text-xl font-black text-amber-700 font-display"><Star size={20} className="fill-amber-500 text-amber-500" />{stars}</span></div>
            <div className="flex justify-between gap-2">{BADGES.map(b => <div key={b.id} className="flex flex-col items-center gap-1 flex-1"><span className={`w-11 h-11 rounded-xl flex items-center justify-center ${stars >= b.need ? 'bg-brand-100 text-brand-600' : 'bg-slate-100 text-slate-400'}`}>{stars >= b.need ? <BadgeIcon name={b.iconName} size={20} /> : <Lock size={16} />}</span><span className="text-xs font-bold text-slate-500">{b.need}개</span></div>)}</div>
            {next && <p className="text-xs font-bold text-amber-700">뱃지 ‘{next.name}’까지 별 {next.need - stars}개 남았어요</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
