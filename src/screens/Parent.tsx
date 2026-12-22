import React, { useState } from 'react';
import { Home, Volume2 } from 'lucide-react';
import { Config, Kind } from '../types';
import { MAX_COUNT, MIN_COUNT, actions, earnedStars, useStore } from '../engine/store';
import { ITEMS, KINDS, KIND_NAME } from '../engine/items';
import { hasKoreanVoice, speak } from '../engine/speech';
import { THEMES } from '../data/themes';
import { AceSaveBar, confirmLeave } from '../ace/SaveBar';
import { toast } from '../components/ui';
import { roundName } from './Play';

const Card = ({ title, children }: { title: string; children: React.ReactNode }) => <section className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4"><h3 className="font-bold text-slate-900">{title}</h3>{children}</section>;
const Label = ({ children }: { children: React.ReactNode }) => <div className="text-xs font-bold text-slate-500">{children}</div>;
const pill = (on: boolean) => `px-4 py-2.5 rounded-xl border-2 text-sm font-bold ${on ? 'bg-trust-50 border-trust-500 text-trust-700' : 'bg-white border-slate-200 text-slate-600'}`;

export default function Parent({ onHome }: { onHome: () => void }) {
  const s = useStore();
  const [draft, setDraft] = useState<Config>(s.config);
  const [pin, setPin] = useState('');
  const [open, setOpen] = useState<number | null>(null);
  const set = (p: Partial<Config>) => setDraft({ ...draft, ...p });
  const dirty = JSON.stringify(draft) !== JSON.stringify(s.config);
  const save = () => { actions.saveConfig(draft); toast('저장했어요'); };

  // 최근 30판에서 틀린 까닭
  const weak: Record<string, number> = {};
  const recent = s.records.slice(0, 30);
  for (const it of recent.flatMap(r => r.items)) for (const w of it.weak || []) weak[w] = (weak[w] || 0) + 1;
  const weakList = Object.entries(weak).sort((a, b) => b[1] - a[1]);
  const solved = recent.reduce((a, r) => a + r.total, 0);

  return (
    <div className="min-h-[100dvh] p-5 break-keep">
      <div className="max-w-5xl mx-auto space-y-5">
        <header className="flex items-center justify-between"><h2 className="text-2xl font-black">국어 에이스 부모님 모드</h2><button onClick={() => { if (confirmLeave()) onHome(); }} className="h-11 px-4 bg-white rounded-xl border border-slate-200 font-bold text-slate-600 flex items-center gap-2"><Home size={16} />아이 화면</button></header>
        <div className="grid gap-5 lg:grid-cols-2 items-start">
          <div className="space-y-5">
            <Card title="문제 설정">
              <Label>이번 주 주제 (고른 주제까지 열리고, 지난 주제는 복습으로 나와요)</Label>
              <div className="grid gap-2">{THEMES.map(t => { const all = ITEMS.filter(i => i.theme === t.no); return <button key={t.no} onClick={() => set({ theme: t.no })} aria-pressed={draft.theme === t.no} className={`${pill(draft.theme === t.no)} text-left flex justify-between gap-3`}><span>{t.no}. {t.title}</span><span className="shrink-0 font-medium">{all.filter(i => s.cards[i.id]).length}/{all.length} 만남</span></button>; })}</div>
              <Label>한 판의 문제 수: {draft.count}문제</Label>
              <input type="range" aria-label="한 판의 문제 수" min={MIN_COUNT} max={MAX_COUNT} step={5} value={draft.count} onChange={e => set({ count: Number(e.target.value) })} className="w-full accent-trust-600" />
              <p className="text-xs text-slate-500">놀이터는 메뉴마다 주제당 10~12문제라, 첫 주제에서는 더 적게 나올 수 있어요.</p>
              <Label>글자 조립 타일</Label>
              <div className="flex gap-2">{[[1, '쉬움 (4개)'], [2, '보통 (6개)']].map(([v, n]) => <button key={v} onClick={() => set({ difficulty: v as number })} aria-pressed={draft.difficulty === v} className={pill(draft.difficulty === v)}>{n}</button>)}</div>
              <Label>오늘의 한 판에 섞을 메뉴 (하나 이상)</Label>
              <div className="flex flex-wrap gap-2">{KINDS.map((k: Kind) => <button key={k} aria-pressed={draft.mix[k]} onClick={() => { const mix = { ...draft.mix, [k]: !draft.mix[k] }; if (Object.values(mix).some(Boolean)) set({ mix }); }} className={pill(draft.mix[k])}>{KIND_NAME[k]}</button>)}</div>
            </Card>
            <Card title="아이 이름과 PIN">
              <input className="input-field" aria-label="아이 이름" placeholder="아이 이름" value={draft.childName} onChange={e => set({ childName: e.target.value })} />
              <div className="flex gap-2"><input className="input-field" aria-label="새 PIN" inputMode="numeric" maxLength={4} placeholder="새 PIN 4자리" value={pin} onChange={e => setPin(e.target.value.replace(/\D/g, ''))} /><button disabled={pin.length !== 4} onClick={() => { actions.setPin(pin); setPin(''); toast('PIN을 바꿨어요'); }} className="shrink-0 px-5 rounded-xl bg-trust-600 text-white font-bold disabled:opacity-40">바꾸기</button></div>
              {s.pin === '1234' && <p className="text-xs text-slate-500">지금 PIN은 처음 값 1234예요.</p>}
            </Card>
            <Card title="소리 확인">
              <p className="text-sm text-slate-600">{hasKoreanVoice() ? '한국어 목소리가 있어요. 눌러서 들어 보세요.' : '한국어 목소리를 찾지 못했어요. 태블릿 설정에서 한국어 음성 데이터를 설치해 주세요.'}</p>
              <div className="flex flex-wrap gap-2">{[['잠옷', '동생이 잠옷을 입고 자요.'], ['밖', '창문 밖에 눈이 와요.'], ['괜찮아', '넘어져도 괜찮아.']].map(([w, t]) => <button key={w} onClick={() => speak(w, t, w)} className={`${pill(false)} flex items-center gap-2`}><Volume2 size={16} />{w}</button>)}</div>
            </Card>
          </div>
          <div className="space-y-5">
            <Card title="약한 부분">
              {weakList.length ? <><p className="text-xs text-slate-500">최근 {recent.length}판, {solved}문제에서 틀린 까닭이에요.</p><div className="flex flex-wrap gap-2">{weakList.map(([w, n]) => <span key={w} className="bg-rose-50 text-rose-700 rounded-xl px-3 py-2 text-sm font-bold">{w} {n}번</span>)}</div></> : <p className="text-sm text-slate-500">아직 틀린 문제가 없어요.</p>}
            </Card>
            <Card title={`학습 기록 (${s.records.length}판, 번 별 ${earnedStars(s)}개)`}>
              {!s.records.length && <p className="text-sm text-slate-500">아직 푼 판이 없어요.</p>}
              <div className="space-y-2">{recent.map(r => (
                <div key={r.ts} className="border border-slate-200 rounded-xl">
                  <button onClick={() => setOpen(open === r.ts ? null : r.ts)} aria-expanded={open === r.ts} className="w-full p-3 flex justify-between text-sm font-bold text-slate-700"><span>{r.date} {roundName(r.kind)}</span><span>{r.correct}/{r.total} · 별 {r.stars}</span></button>
                  {open === r.ts && <div className="px-3 pb-3 space-y-1 text-sm">{r.items.map((i, n) => <div key={n} className={i.ok ? 'text-slate-600' : 'text-rose-700 font-bold'}>{i.ok ? '맞음' : '틀림'} · {i.ans}{!i.ok && ` (아이 답: ${i.val})`}{i.hint && ' · 힌트'}</div>)}</div>}
                </div>
              ))}</div>
            </Card>
          </div>
        </div>
        <AceSaveBar dirty={dirty} onSave={save} onRevert={() => setDraft(s.config)} />
      </div>
    </div>
  );
}
