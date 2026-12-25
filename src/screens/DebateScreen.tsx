/**
 * 토론 한 판. 순서는 늘 같음 (에이스 홈 PIN으로 엶, App.tsx)
 *   내 편 고르기 → [아이 → 부모 → 사회자 질문] 두 번 → 아이의 마지막 한마디 → 결과
 * 한 번에 한 사람 차례만 보이고, 말을 마치면 저절로 다음 차례로 넘어감. 말하지 않고 넘어갈 수도 있음
 */
import React, { useEffect, useRef, useState } from 'react';
import { Mic, Square, Volume2 } from 'lucide-react';
import { Debate, Turn } from '../types';
import { TOPICS } from '../data/debates';
import { CRITERIA, Review, Setting, Talk, askQuestion, emptyReview, review as askReview } from '../engine/debate';
import { MAX_MS, Recording, startRecording } from '../engine/recorder';
import { actions, getState } from '../engine/store';
import { hasGeminiKey } from '../engine/gemini';
import { speak, stopSpeak } from '../engine/speech';
import { toast } from '../components/ui';
import { TopBar } from '../components/Frame';

const STEPS = ['내 편 고르기', '첫 번째 말하기', '두 번째 말하기', '마지막 한마디', '결과 보기'];
/** 차례. ask: 이 사람이 말한 뒤 사회자가 질문함 */
const ORDER: { who: 'child' | 'parent'; step: number; ask?: boolean; say: (partner: string) => string }[] = [
  { who: 'child', step: 1, say: () => '왜 그렇게 생각하는지 말해요' },
  { who: 'parent', step: 1, ask: true, say: () => '반대편 이유를 말해요' },
  { who: 'child', step: 2, say: p => `질문에 답하고, ${p} 말에도 대답해요` },
  { who: 'parent', step: 2, ask: true, say: () => '아이 말에 대답해요' },
  { who: 'child', step: 3, say: () => '질문에 답하고, 마지막으로 한마디 해요' },
];

export default function DebateScreen({ backRef, onExit }: { backRef: React.MutableRefObject<null | (() => void)>; onExit: () => void }) {
  const [started, setStarted] = useState(false);
  const [turn, setTurn] = useState(0);   // ORDER의 번호. ORDER.length면 말하기가 모두 끝남
  const [ended, setEnded] = useState(false);
  const step = !started ? 0 : ended ? 4 : ORDER[turn]?.step ?? 3;
  const [topic, setTopic] = useState(TOPICS.find(t => t.no === getState().config.theme) || TOPICS[0]);
  const [partner, setPartner] = useState('아빠');
  const [side, setSide] = useState<number | null>(null);
  const [last, setLast] = useState<number | null>(null);
  const [talks, setTalks] = useState<Talk[]>([]);
  const [busy, setBusy] = useState('');
  const [mic, setMic] = useState<'off' | 'ready' | 'on'>('off');   // ready: 마이크를 켜는 중
  const [secs, setSecs] = useState(0);
  const [result, setResult] = useState<Review | null>(null);
  const [failed, setFailed] = useState('');
  const [askQuit, setAskQuit] = useState(false);
  const rec = useRef<Recording | null>(null), gone = useRef(false), used = useRef(0), bottom = useRef<HTMLDivElement>(null);
  const set: Setting = { topic: topic.title, partner, side: topic.sides[side ?? 0], other: topic.sides[1 - (side ?? 0)] };

  useEffect(() => { gone.current = false; return () => { gone.current = true; rec.current?.stop(); stopSpeak(); }; }, []);
  useEffect(() => { bottom.current?.scrollIntoView({ block: 'end' }); }, [talks, busy, turn]);
  useEffect(() => { if (mic !== 'on') return; setSecs(0); const t = setInterval(() => setSecs(s => s + 1), 1000); return () => clearInterval(t); }, [mic]);
  const leave = () => { if (step === 0) onExit(); else setAskQuit(v => !v); };
  useEffect(() => { backRef.current = leave; return () => { backRef.current = null; }; });

  const now = ORDER[turn], name = now?.who === 'parent' ? partner : '나';
  const speakNow = async () => {
    if (mic === 'on') { rec.current?.stop(); return; }
    stopSpeak(); setMic('ready');
    let audio: Blob | null = null;
    try {
      const r = await startRecording();
      if (gone.current) { r.stop(); return; }
      rec.current = r; setMic('on');
      audio = await r.done;
    } catch (e: any) { if (!gone.current) toast(e?.message || '녹음하지 못했어요'); }
    rec.current = null;
    if (gone.current) return;
    setMic('off');
    if (audio?.size) next([...talks, { who: now.who, text: '', audio }]);
  };
  /** 다음 차례로. 부모님 차례가 끝나면 사회자가 질문함 */
  const next = async (list: Talk[]) => {
    setTalks(list);
    if (now.ask) await question(list);
    if (!gone.current) setTurn(turn + 1);
  };
  const addQuestion = (list: Talk[], text: string) => { setTalks([...list, { who: 'ai', text }]); speak(text); };
  const readyMade = () => topic.questions[used.current++ % topic.questions.length];
  /** AI가 안 되거나 늦으면 미리 써 둔 질문 (녹음은 남겨 두었다가 다음에 다시 보냄) */
  const question = async (list: Talk[]) => {
    if (!list.some(t => t.audio)) { addQuestion(list, readyMade()); return; }
    setBusy('사회자가 질문을 생각하고 있어요');
    try { const r = await askQuestion(set, list); if (gone.current) return; addQuestion(r.talks, r.question); }
    catch (e: any) { if (gone.current) return; toast(`미리 써 둔 질문을 쓸게요. ${e?.message || ''}`); addQuestion(list, readyMade()); }
    setBusy('');
  };
  /** 방금 한 말을 지우고 다시. 사회자가 질문한 뒤에는 되돌리지 않음 */
  const canRedo = mic === 'off' && !busy && !!talks[talks.length - 1]?.audio;
  const redo = () => { const who = talks[talks.length - 1].who; setTalks(talks.slice(0, -1)); for (let i = turn - 1; i >= 0; i--) if (ORDER[i].who === who) { setTurn(i); break; } };
  const finish = async () => {
    setEnded(true); setFailed(''); stopSpeak();
    if (!talks.some(t => t.who === 'child')) { setResult(emptyReview()); return; }
    setBusy('토론을 돌아보고 있어요');
    const said = last === null || last === side ? '' : `(마지막에 아이의 생각이 "${topic.sides[last]}"로 바뀜)`;
    try { const r = await askReview(set, said ? [...talks, { who: 'ai', text: said }] : talks); if (gone.current) return; setTalks(said ? r.talks.slice(0, -1) : r.talks); setResult(r.review); }
    catch (e: any) { if (gone.current) return; setFailed(e?.message || '결과를 만들지 못했어요'); }
    setBusy('');
  };

  const quit = askQuit && (
    <div className="fixed inset-0 z-[110] bg-slate-900/50 flex items-center justify-center p-6" onClick={() => setAskQuit(false)}>
      <div role="dialog" aria-label="토론을 그만둘까요?" onClick={e => e.stopPropagation()} className="bg-white rounded-[2rem] p-7 max-w-xs w-full text-center shadow-2xl space-y-4">
        <h3 className="text-xl font-black">토론을 그만둘까요?</h3>
        <p className="text-sm font-bold text-slate-500 break-keep">기록을 남기기 전이라 지금까지 한 말이 사라져요.</p>
        <div className="flex gap-2"><button className="btn-secondary flex-1 px-2" onClick={onExit}>그만두기</button><button className="btn-primary flex-1 px-2" onClick={() => setAskQuit(false)}>계속하기</button></div>
      </div>
    </div>
  );
  const steps = <div className="shrink-0 px-4 pb-3 flex gap-1.5">{STEPS.map((n, i) => <div key={n} aria-current={i === step ? 'step' : undefined} className={`flex-1 rounded-full py-2 text-center text-xs sm:text-sm font-black whitespace-nowrap overflow-hidden ${i === step ? 'bg-brand-600 text-white' : `max-sm:flex-none max-sm:w-7 ${i < step ? 'bg-brand-200 text-brand-800' : 'bg-slate-200 text-slate-600'}`}`}><span className={i === step ? '' : 'max-sm:hidden'}>{n}</span><span className={i === step ? 'hidden' : 'sm:hidden'}>{i + 1}</span></div>)}</div>;
  const choice = (on: boolean) => `rounded-3xl border-[3px] px-4 font-black active:scale-95 transition-transform ${on ? 'bg-brand-100 border-brand-500 text-brand-900' : 'bg-white border-slate-200 text-slate-700'}`;

  if (step === 0) return (
    <div className="flex flex-col h-full max-w-6xl mx-auto w-full">
      <TopBar title="토론 한 판" onHome={leave} />{steps}
      <div className="flex-1 min-h-0 overflow-y-auto px-4 pb-4 grid gap-4 landscape:grid-cols-2 content-start break-keep">
        <div className="space-y-2.5">
          <div className="text-sm font-black text-slate-500 px-1">무엇을 이야기할까?</div>
          {TOPICS.map(t => <button key={t.no} aria-pressed={topic.no === t.no} onClick={() => { setTopic(t); setSide(null); }} className={`${choice(topic.no === t.no)} w-full py-3.5 text-left text-lg max-sm:text-base`}>{t.title}</button>)}
        </div>
        <div className="space-y-2.5">
          <div className="text-sm font-black text-slate-500 px-1">누구와 이야기해?</div>
          <div className="grid grid-cols-2 gap-2.5">{['아빠', '엄마'].map(p => <button key={p} aria-pressed={partner === p} onClick={() => setPartner(p)} className={`${choice(partner === p)} h-14 text-lg`}>{p}</button>)}</div>
          <div className="text-sm font-black text-slate-500 px-1 pt-1">나는 어느 편이야? <span className="font-bold">{partner}는 반대편이 돼요</span></div>
          <div className="grid grid-cols-2 gap-2.5">{topic.sides.map((x, i) => <button key={x} aria-pressed={side === i} onClick={() => setSide(i)} className={`${choice(side === i)} h-24 max-sm:h-20 text-2xl`}>{x}</button>)}</div>
          <button className="btn-primary w-full h-16 text-xl font-black" disabled={side === null || !hasGeminiKey()} onClick={() => { setLast(side); setStarted(true); }}>토론 시작</button>
          <p className="text-sm font-black text-slate-600 text-center">나 → {partner} → 질문, 이렇게 두 번 하고 마지막 한마디</p>
          <p className="text-xs font-bold text-slate-500 text-center">{hasGeminiKey() ? '목소리는 Gemini로 보내 글로 바꾸고, 앱에는 글만 남겨요.' : '에이스 홈 부모님 화면에 Gemini 키를 먼저 넣어 주세요.'}</p>
        </div>
      </div>
    </div>
  );

  if (step === 4) return (
    <div className="flex flex-col h-full max-w-6xl mx-auto w-full">
      <TopBar title="토론 결과" onHome={leave}><span className="max-sm:hidden text-slate-500 text-sm font-bold">{topic.title} · {set.side}</span></TopBar>
      {busy ? <div role="status" className="m-auto text-center space-y-3 p-6"><div className="text-6xl animate-pulse">💭</div><p className="text-xl font-black text-slate-600">{busy}</p></div>
        : result ? <Look talks={talks} setTalks={setTalks} partner={partner} value={result} setValue={setResult} onSave={() => {
          const d: Debate = { ts: Date.now(), date: new Date().toLocaleDateString('ko-KR'), topic: topic.title, partner, first: set.side, last: topic.sides[last ?? side ?? 0], turns: talks.map(({ who, text }) => ({ who, text })), ...result };
          actions.saveDebate(d); toast('토론 기록을 남겼어요'); onExit();
        }} />
          : <div className="m-auto max-w-md text-center space-y-4 p-6 break-keep"><div className="text-6xl">🌧️</div><p className="font-bold text-slate-600">{failed}</p><button className="btn-primary w-full h-14" onClick={finish}>다시 해 보기</button><button className="btn-secondary w-full h-14" onClick={() => { setTalks(t => t.map(x => (x.audio ? { who: x.who, text: '(글로 바꾸지 못했어요)' } : x))); setResult(emptyReview()); }}>AI 없이 부모님이 적기</button></div>}
      {quit}
    </div>
  );

  const lastAi = [...talks].reverse().find(t => t.who === 'ai');
  return (
    <div className="flex flex-col h-full max-w-6xl mx-auto w-full">
      <TopBar title={topic.title} onHome={leave} />{steps}
      {/* 대화가 길어져도 늘 보이는 두 사람의 편. 지금 차례인 쪽을 진하게 */}
      <div className="shrink-0 px-4 pb-2.5 grid grid-cols-2 gap-2.5">
        <div className={`rounded-2xl border-2 px-4 max-sm:px-3 py-2 flex items-center gap-2 font-black ${now?.who === 'child' ? 'bg-brand-100 border-brand-500 text-brand-900' : 'bg-white border-brand-200 text-brand-700'}`}><span className="text-sm">나</span><span className="text-xl max-sm:text-lg">{set.side}</span></div>
        <div className={`rounded-2xl border-2 px-4 max-sm:px-3 py-2 flex items-center justify-end gap-2 font-black ${now?.who === 'parent' ? 'bg-trust-100 border-trust-600 text-trust-800' : 'bg-white border-trust-200 text-trust-700'}`}><span className="text-sm">{partner}</span><span className="text-xl max-sm:text-lg">{set.other}</span></div>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto mx-4 bg-white rounded-[2rem] border border-slate-100 shadow-xl shadow-slate-200/50 p-5 max-sm:p-4 flex flex-col gap-3 break-keep">
        {talks.map((t, i) => t.who === 'ai' ? (
          <div key={i} className="self-center w-full max-w-2xl rounded-3xl bg-amber-50 border-2 border-amber-200 p-4 text-center">
            <div className="text-xs font-black text-amber-800">AI 사회자의 질문</div><div className="text-xl max-sm:text-lg font-black mt-1">{t.text}</div>
            {t === lastAi && i === talks.length - 1 && mic === 'off' && <div className="flex justify-center gap-2 mt-3"><button className="btn-secondary h-11 !px-4 text-sm flex items-center gap-1.5" onClick={() => speak(t.text)}><Volume2 size={16} />다시 듣기</button><button className="btn-secondary h-11 !px-4 text-sm" onClick={() => addQuestion(talks.slice(0, i), readyMade())}>다른 질문</button></div>}
          </div>
        ) : <div key={i} className={`max-w-[80%] rounded-3xl px-5 py-3 text-lg max-sm:text-base font-bold ${t.who === 'child' ? 'self-start bg-brand-50 text-slate-800' : 'self-end bg-trust-50 text-slate-800'}`}>{t.audio ? <span className="flex items-center gap-2 text-slate-500"><Mic size={16} />말했어요</span> : t.text}</div>)}
        <div ref={bottom} />
      </div>
      <div className="shrink-0 p-4 pt-3 space-y-2.5 break-keep">
        {step === 3 && <div className="flex items-center justify-center gap-2.5 max-sm:gap-2"><b className="font-black text-slate-700 max-sm:text-sm">지금 내 생각은?</b>{topic.sides.map((x, i) => <button key={x} aria-pressed={last === i} onClick={() => setLast(i)} className={`${choice(last === i)} h-12 !px-6 max-sm:!px-4`}>{x}</button>)}</div>}
        <p role="status" className={`text-center text-lg max-sm:text-base font-black ${busy ? 'text-amber-700 animate-pulse' : now?.who === 'parent' ? 'text-trust-700' : 'text-brand-700'}`}>{busy || (now ? `${now.who === 'parent' ? partner : '내'} 차례 — ${now.say(partner)}` : '토론이 끝났어요. 결과를 볼까요?')}</p>
        <div className="grid grid-cols-2 sm:grid-cols-[2fr_1fr_1fr] gap-2.5">
          {now ? <button onClick={speakNow} disabled={!!busy || mic === 'ready'} className={`max-sm:col-span-2 h-20 max-sm:h-16 rounded-3xl px-2 font-black text-xl max-sm:text-lg flex items-center justify-center gap-3 active:scale-95 transition-transform disabled:opacity-40 text-white ${mic === 'on' ? 'bg-rose-600' : now.who === 'child' ? 'bg-brand-600' : 'bg-trust-700'}`}>
            {mic === 'on' ? <><Square size={22} className="shrink-0 fill-current" />다 말했으면 누르기 ({Math.max(0, MAX_MS / 1000 - secs)}초)</> : <><Mic size={28} className="shrink-0" />{mic === 'ready' ? '마이크 켜는 중' : `${name === '나' ? '내가' : `${name}가`} 말하기`}</>}
          </button> : <button className="btn-primary max-sm:col-span-2 h-20 max-sm:h-16 text-xl font-black" onClick={finish}>결과 보기</button>}
          <button className="btn-secondary h-20 max-sm:h-14 !px-2 max-sm:text-sm" disabled={!canRedo} onClick={redo}>방금 말 다시 하기</button>
          <button className="btn-secondary h-20 max-sm:h-14 !px-2 max-sm:text-sm" disabled={!!busy || mic !== 'off' || !now} onClick={() => (step === 3 ? finish() : next(talks))}>{step === 3 ? '바로 결과 보기' : '말 안 하고 넘어가기'}</button>
        </div>
      </div>
      {quit}
    </div>
  );
}

/** 말한 글 보기·고치기 */
export function Turns({ turns, partner, onEdit }: { turns: Turn[]; partner: string; onEdit?: (i: number, text: string) => void }) {
  return <div className="space-y-2">{turns.map((t, i) => <div key={i} className="text-sm"><b className={`font-black ${t.who === 'child' ? 'text-brand-700' : t.who === 'ai' ? 'text-amber-700' : 'text-trust-700'}`}>{t.who === 'child' ? '아이' : t.who === 'ai' ? '사회자' : partner}</b>{onEdit && t.who !== 'ai' ? <textarea rows={2} aria-label={`${i + 1}번째 말 고치기`} value={t.text} onChange={e => onEdit(i, e.target.value)} className="input-field w-full mt-1 text-sm" /> : <div className="text-slate-700">{t.text}</div>}</div>)}</div>;
}

function Look({ talks, setTalks, partner, value, setValue, onSave }: { talks: Talk[]; setTalks: (t: Talk[]) => void; partner: string; value: Review; setValue: (r: Review) => void; onSave: () => void }) {
  const [text, setText] = useState(false);
  const { best, next, scores } = value;
  return (
    <div className="flex-1 min-h-0 overflow-y-auto landscape:overflow-visible px-4 pb-4 grid gap-4 landscape:grid-cols-[1fr_1.1fr] content-start landscape:content-stretch break-keep">
      <div className="landscape:min-h-0 landscape:overflow-y-auto space-y-3">
        <div className="text-sm font-black text-slate-500 px-1">아이와 함께 보는 칸</div>
        <div className="bg-brand-50 border-2 border-brand-200 rounded-[2rem] p-5 space-y-2"><div className="text-sm font-black text-brand-700">오늘의 멋진 말</div>{best.quote && <div className="text-2xl max-sm:text-xl font-black">“{best.quote}”</div>}<div className="font-bold text-slate-600">{best.why || '끝까지 생각을 말해 줘서 멋졌어!'}</div></div>
        <div className="bg-white border-2 border-slate-100 rounded-[2rem] p-5 space-y-2"><div className="text-sm font-black text-slate-500">다음에 해 볼 것</div><div className="text-xl font-black">{next.tip || '이유를 하나 더 말해 보기'}</div>{next.example && <div className="font-bold text-slate-600">“{next.example}”</div>}</div>
      </div>
      <div className="flex flex-col gap-3 landscape:min-h-0">
        <div className="bg-white rounded-[2rem] border border-slate-200 p-5 max-sm:p-4 landscape:flex-1 landscape:min-h-0 landscape:overflow-y-auto">
          <div className="flex justify-between gap-2 text-xs font-bold text-slate-500 mb-2"><b className="font-black text-trust-700">부모님만 보는 칸</b><span>{text ? '잘못 적힌 글은 고칠 수 있어요' : '누르면 단계를 고칠 수 있어요'}</span></div>
          {text ? <Turns turns={talks} partner={partner} onEdit={(i, t) => setTalks(talks.map((x, k) => (k === i ? { ...x, text: t } : x)))} /> : CRITERIA.map(c => (
            <div key={c.key} className="flex items-center gap-3 border-t border-slate-100 py-2.5">
              <div className="w-14 shrink-0"><div className="font-black text-slate-800">{c.name}</div><div className="text-xs font-bold text-slate-500">비중 {c.weight}</div></div>
              <div className="flex-1 min-w-0 text-sm text-slate-600">{scores[c.key].why || '부모님이 골라 주세요'}</div>
              <div className="flex gap-1.5 shrink-0">{[1, 2, 3].map(n => <button key={n} aria-label={`${c.name} ${n}단계`} aria-pressed={scores[c.key].level === n} onClick={() => setValue({ ...value, scores: { ...scores, [c.key]: { ...scores[c.key], level: n } } })} className={`w-10 h-10 rounded-xl border-2 font-black ${scores[c.key].level === n ? 'bg-trust-700 border-trust-700 text-white' : 'bg-white border-slate-300 text-slate-600'}`}>{n}</button>)}</div>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2.5 shrink-0"><button className="btn-secondary h-14 !px-2" onClick={() => setText(!text)}>{text ? '단계 보기' : '토론 글 보기'}</button><button className="btn-primary h-14 !px-2 font-black" onClick={onSave}>기록 남기기</button></div>
      </div>
    </div>
  );
}
