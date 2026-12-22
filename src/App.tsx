import React, { useEffect, useRef, useState } from 'react';
import { RoundKind } from './types';
import { Milestone, actions, useStore } from './engine/store';
import { SavedRound, loadRound } from './engine/resume';
import { stopSpeak } from './engine/speech';
import { Overlays, askPin, fireConfetti } from './components/ui';
import { confirmLeave } from './ace/SaveBar';
import ChildHome from './screens/ChildHome';
import Dogam from './screens/Dogam';
import Parent from './screens/Parent';
import Play from './screens/Play';

type View = 'home' | 'dogam' | 'parent' | 'play';
interface Round { key: number; kind: RoundKind; extra: boolean; resume: SavedRound | null }

export default function App() {
  const { pin } = useStore();
  const [view, setView] = useState<View>('home');
  const [round, setRound] = useState<Round | null>(null);
  const [milestone, setMilestone] = useState<Milestone | null>(null);
  const playBack = useRef<null | (() => void)>(null);
  const viewRef = useRef(view); viewRef.current = view;
  const guard = useRef(false);

  useEffect(() => { document.getElementById('loading-fallback')?.remove(); }, []);
  // 기기의 뒤로가기: 풀이 중이면 확인창, 다른 화면이면 홈으로 (홈에서는 앱을 나감)
  useEffect(() => {
    const hold = () => { history.pushState({ korean: 1 }, ''); guard.current = true; };
    const onPop = () => {
      guard.current = false;
      if (viewRef.current === 'play') { hold(); playBack.current?.(); return; }
      if (viewRef.current === 'parent' && !confirmLeave()) { hold(); return; }
      stopSpeak(); setView('home');
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);
  useEffect(() => {
    if (view !== 'home' && !guard.current) { history.pushState({ korean: 1 }, ''); guard.current = true; }
    else if (view === 'home' && guard.current) { guard.current = false; history.back(); }
  }, [view]);

  const start = (kind: RoundKind) => {
    stopSpeak();
    setRound({ key: Date.now(), kind, extra: kind !== 'daily' && actions.startPlay(kind), resume: null });
    setView('play');
  };
  const resume = () => { const r = loadRound(); if (r) { setRound({ key: Date.now(), kind: r.kind, extra: r.extra, resume: r }); setView('play'); } };
  const home = () => { stopSpeak(); setView('home'); };

  return (
    <div className="min-h-[100dvh] bg-slate-50">
      <Overlays pin={pin} />
      {view === 'parent' ? <Parent onHome={home} /> : (
        <div className="h-[100dvh] bg-gradient-to-b from-brand-50 to-white flex flex-col overflow-hidden">
          {view === 'home' && <ChildHome onParent={() => askPin('', () => setView('parent'))} onDaily={() => start('daily')} onMenu={start} onResume={resume} onDogam={() => setView('dogam')} />}
          {view === 'dogam' && <Dogam onBack={home} />}
          {view === 'play' && round && <Play key={round.key} kind={round.kind} extra={round.extra} resume={round.resume} backRef={playBack} onExit={home} onAgain={() => start(round.kind)}
            onMilestone={m => { setMilestone(m); fireConfetti('big'); }} />}
        </div>
      )}
      {milestone && (
        <div className="fixed inset-0 z-[120] bg-slate-900/60 flex items-center justify-center p-6" onClick={() => setMilestone(null)}>
          <div role="dialog" aria-label="축하해요" onClick={e => e.stopPropagation()} className="bg-white rounded-[2.5rem] p-9 max-w-sm w-full text-center shadow-2xl animate-slide-up break-keep">
            <div className="text-7xl mb-4">{milestone.badge ? '🏅' : '🎉'}</div>
            <h2 className="text-3xl font-black">{milestone.value ? `국어 별 ${milestone.value}개를 모았어!` : '새 뱃지!'}</h2>
            {milestone.badge && <p className="text-slate-600 font-medium mt-2">뱃지 <b className="text-brand-700">‘{milestone.badge}’</b>를 받았어요!</p>}
            <button onClick={() => setMilestone(null)} className="btn-primary w-full mt-6 py-4 text-lg">좋아!</button>
          </div>
        </div>
      )}
    </div>
  );
}
