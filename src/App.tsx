import React, { useEffect, useRef, useState } from 'react';
import { RoundKind } from './types';
import { BADGES, Milestone, useStore } from './engine/store';
import { KIND_NAME } from './engine/items';
import { SavedRound, loadRound } from './engine/resume';
import { stopSpeak } from './engine/speech';
import { checkJobs } from './engine/voice';
import { Overlays, askHubPin, askPin, fireConfetti } from './components/ui';
import { confirmLeave } from './ace/SaveBar';
import { initCelebration, migrateRecords } from './ace/wallet';
import { startAceSync } from './ace/aceSync';
import { AceRewardsSheet } from './ace/Rewards';
import { clearPaid, usePlayGate } from './ace/playground';
import ChildHome from './screens/ChildHome';
import Dogam from './screens/Dogam';
import Parent from './screens/Parent';
import Play from './screens/Play';
import Note from './screens/Note';
import DebateScreen from './screens/DebateScreen';
import StoryScreen from './screens/StoryScreen';

type View = 'home' | 'dogam' | 'parent' | 'play' | 'note' | 'debate' | 'story';
interface Round { key: number; kind: RoundKind; resume: SavedRound | null }

initCelebration();          // 처음이면 지금까지 모은 별은 조용히 '축하 완료'로
migrateRecords('korean');   // 처음 한 번: 연결 전에 푼 국어 기록도 별에 들어가게 서버로 올림

export default function App() {
  const { pin, config } = useStore();
  const [rewards, setRewards] = useState(false);
  const play = usePlayGate('korean');
  const [view, setView] = useState<View>('home');
  const [round, setRound] = useState<Round | null>(null);
  const [milestone, setMilestone] = useState<Milestone | null>(null);
  const playBack = useRef<null | (() => void)>(null);
  const viewRef = useRef(view); viewRef.current = view;
  const guard = useRef(false);

  useEffect(() => { startAceSync({ pullMath: true }); document.getElementById('loading-fallback')?.remove(); }, []);
  // 맡겨 둔 Gemini 소리가 다 됐으면 받아 옴
  useEffect(() => { checkJobs(); const t = setInterval(checkJobs, 30000); return () => clearInterval(t); }, []);
  // 기기의 뒤로가기: 풀이 중이면 확인창, 다른 화면이면 홈으로 (홈에서는 앱을 나감)
  useEffect(() => {
    const hold = () => { history.pushState({ korean: 1 }, ''); guard.current = true; };
    const onPop = () => {
      guard.current = false;
      if (['play', 'debate', 'story'].includes(viewRef.current)) { hold(); playBack.current?.(); return; }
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

  const begin = (kind: RoundKind, resume: SavedRound | null = null) => { stopSpeak(); setRound({ key: Date.now(), kind, resume }); setView('play'); };
  /** 놀이터는 메뉴마다 하루 2번 그냥, 그 뒤로는 별 1개 또는 부모님 허락 (에이스 공통 규칙) */
  const start = (kind: RoundKind) => {
    if (kind === 'daily') { clearPaid('korean'); begin(kind); } else play.gate(kind, KIND_NAME[kind], () => begin(kind));
  };
  const resume = () => { const r = loadRound(); if (r) begin(r.kind, r); };
  const home = () => { stopSpeak(); setView('home'); };

  return (
    <div className="min-h-[100dvh] bg-slate-50">
      <Overlays pin={pin} />
      {view === 'parent' ? <Parent onHome={home} /> : (
        <div className="h-[100dvh] bg-gradient-to-b from-brand-50 to-white flex flex-col overflow-hidden">
          {view === 'home' && <ChildHome onParent={() => askPin('', () => setView('parent'))} onDaily={() => start('daily')} onMenu={start} onResume={resume} onStory={() => setView('story')} onNote={() => setView('note')} onDebate={() => askHubPin('토론은 부모님과 함께 해요. 에이스 홈 PIN을 입력하세요', () => setView('debate'))} onDogam={() => setView('dogam')} onRewards={() => setRewards(true)} />}
          {view === 'dogam' && <Dogam onBack={home} />}
          {view === 'note' && <Note onExit={home} onMilestone={setMilestone} />}
          {view === 'story' && <StoryScreen backRef={playBack} onExit={home} onMilestone={setMilestone} />}
          {view === 'debate' && <DebateScreen backRef={playBack} onExit={home} />}
          {view === 'play' && round && <Play key={round.key} kind={round.kind} resume={round.resume} backRef={playBack} onExit={home} onAgain={() => start(round.kind)}
            onMilestone={m => { setMilestone(m); fireConfetti('big'); }} />}
        </div>
      )}
      {play.dialog}
      <AceRewardsSheet open={rewards && view === 'home'} onClose={() => setRewards(false)} childName={config.childName} subject="korean" badges={BADGES} />
      {milestone && (
        <div className="fixed inset-0 z-[120] bg-slate-900/60 flex items-center justify-center p-6" onClick={() => setMilestone(null)}>
          <div role="dialog" aria-label="축하해요" onClick={e => e.stopPropagation()} className="bg-white rounded-[2.5rem] p-9 max-w-sm w-full text-center shadow-2xl animate-slide-up break-keep">
            <div className="text-7xl mb-4">{milestone.hall ? '👑' : milestone.value ? '🎉' : '🏅'}</div>
            <h2 className="text-3xl font-black">{milestone.hall ? '명예의 전당!' : milestone.value ? `별 ${milestone.value}개를 모았어!` : '새 뱃지!'}</h2>
            {milestone.value > 0 && <p className="text-slate-600 font-medium mt-2">모든 과목에서 모은 별이 {milestone.value}개가 됐어요</p>}
            {milestone.badge && <p className="text-slate-600 font-medium mt-2">뱃지 <b className="text-brand-700">‘{milestone.badge}’</b>를 받았어요!</p>}
            <button onClick={() => setMilestone(null)} className="btn-primary w-full mt-6 py-4 text-lg">좋아!</button>
          </div>
        </div>
      )}
    </div>
  );
}
