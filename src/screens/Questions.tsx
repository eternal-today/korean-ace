/**
 * 네 가지 문제 화면. 문제마다 새로 만들어짐(key) → 고른 것은 이 안에서만 기억.
 * 답하면 onAnswer, 「다음」·「알겠어요」를 누르면 onNext.
 */
import React, { useEffect, useRef, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { BuildItem, MeanItem, Question, SentItem, SpellItem } from '../types';
import { Jamo, join, split, weakSpots } from '../engine/hangul';
import { fullText, saidOf } from '../engine/items';
import { speak } from '../engine/speech';
import { Explain, Frame } from '../components/Frame';
import { tap, toast } from '../components/ui';

export interface QProps {
  q: Question; retry: boolean; hintsLeft: number;
  /** 힌트를 하나 씀 (무료 → 별 1개). 별이 모자라면 false */
  takeHint: () => boolean;
  onAnswer: (a: { ok: boolean; val: string; weak: string[]; hint: boolean }) => void;
  onNext: () => void;
}
/** 잘못 눌림 방지: 문제가 나온 직후, 답을 고른 직후 이 시간(ms) 동안은 제출되지 않음 */
const GUARD_MS = 400;

function useShell(p: QProps) {
  const [ok, setOk] = useState<boolean | null>(null);
  const [hinted, setHinted] = useState(false);
  const ready = useRef(Date.now() + GUARD_MS);
  const wait = () => { ready.current = Date.now() + GUARD_MS; };
  const done = ok !== null;
  return {
    ok, done, wait,
    submit(right: boolean, val: string, weak: string[]) {
      if (done || Date.now() < ready.current) return;
      wait(); setOk(right);
      speak(saidOf(p.q.item, right, val));
      p.onAnswer({ ok: right, val, weak, hint: hinted });
    },
    next() { if (Date.now() >= ready.current) p.onNext(); },
    /** find: 보여 줄 힌트를 찾아 적용하는 함수를 돌려줌. 더 보여 줄 것이 없으면 null (별을 쓰지 않음) */
    hint(find: () => (() => void) | null) {
      return p.retry || done ? null : { left: p.hintsLeft, onPress: () => {
        const show = find();
        if (!show) { toast('이 문제에서 볼 수 있는 힌트는 다 봤어요'); return; }
        if (p.takeHint()) { show(); setHinted(true); }
      } };
    },
    tag: p.q.isReview && !p.retry ? '다시 만난 문제' : undefined,
  };
}
type Shell = ReturnType<typeof useShell>;
const mainOf = (s: Shell, label: string, can: boolean, go: () => void) =>
  s.done ? { label: s.ok ? '다음' : '알겠어요', onPress: s.next } : { label, onPress: go, disabled: !can };
const Listen = ({ onPress, big = false }: { onPress: () => void; big?: boolean }) => (
  <button onClick={onPress} className={`shrink-0 rounded-full bg-brand-50 text-brand-700 font-black flex items-center gap-2 active:scale-95 transition-transform ${big ? 'px-7 h-16 text-xl max-sm:h-11 max-sm:text-lg' : 'px-5 h-12 text-base max-sm:h-11'}`}>
    <Volume2 size={big ? 28 : 20} />다시 듣기
  </button>
);
const PRAISE = ['정답이야! 🌟', '딱 맞았어! 👏', '우아, 잘했어! ✨'];

/** 보기 단추의 색 */
function tone(st: 'idle' | 'sel' | 'right' | 'wrong' | 'dim' | 'gone') {
  return {
    idle: 'bg-white border-slate-200 text-slate-800 shadow-sm active:bg-brand-50',
    sel: 'bg-brand-100 border-brand-500 text-brand-900 ring-2 ring-brand-200',
    right: 'bg-emerald-50 border-emerald-500 text-emerald-800',
    wrong: 'bg-rose-50 border-rose-500 text-rose-700',
    dim: 'bg-slate-50 border-slate-100 text-slate-400',
    gone: 'bg-slate-50 border-slate-100 text-transparent',
  }[st];
}
function Choices({ list, right, sel, removed, done, onPick }: { list: string[]; right: string; sel: string | null; removed: string[]; done: boolean; onPick: (c: string) => void }) {
  return <>{list.map(c => {
    const gone = removed.includes(c) && !done;
    const st = done ? (c === right ? 'right' : c === sel ? 'wrong' : 'dim') : gone ? 'gone' : c === sel ? 'sel' : 'idle';
    return (
      <button key={c} disabled={done || gone} aria-pressed={c === sel} {...tap(() => onPick(c))}
        className={`flex-1 min-h-14 max-sm:min-h-10 rounded-3xl max-sm:rounded-2xl border-[3px] font-black text-[clamp(1.6rem,5.5vmin,2.6rem)] leading-tight select-none ${tone(st)}`}>
        {c}{done && (c === right || c === sel) && <span className="text-base ml-2">{c === right ? '정답' : '내가 고른 답'}</span>}
      </button>
    );
  })}</>;
}

// ════════ 글자 조립 ════════
const PARTS: { key: keyof Jamo; name: string }[] = [{ key: 'cho', name: '첫소리' }, { key: 'jung', name: '가운뎃소리' }, { key: 'jong', name: '받침' }];
function Build(p: QProps) {
  const item = p.q.item as BuildItem;
  const s = useShell(p);
  const right = [...item.word];
  const [made, setMade] = useState<Partial<Jamo>[]>(right.map(() => ({})));
  const [at, setAt] = useState(0);
  const [fixing, setFixing] = useState(false);   // 글자 칸을 직접 눌러 고치는 중 → 첫소리를 골라도 다음 글자로 넘어가지 않음
  const say = () => speak(item.word, fullText(item), item.word);
  useEffect(() => { const t = setTimeout(say, 350); return () => clearTimeout(t); }, []);

  const full = (m: Partial<Jamo>) => !!(m.cho && m.jung);   // 받침은 있을 때만 고름
  const val = made.map(join).join('');
  const turn = PARTS.find(x => !made[at][x.key])?.key;
  const put = (key: keyof Jamo, v: string) => {
    if (s.done) return;
    s.wait();
    // 자판처럼: 글자가 되어 있는데 첫소리를 또 고르면 다음 빈 글자의 첫소리로 봄
    const empty = made.findIndex((m, i) => i > at && !m.cho && !m.jung);
    const to = key === 'cho' && !fixing && full(made[at]) && empty >= 0 ? empty : at;
    const same = key === 'jong' && made[to].jong === v;   // 고른 받침을 다시 누르면 뺌
    const next = made.map((m, i) => (i === to ? { ...m, [key]: same ? '' : v } : m));
    setMade(next); setAt(to);
  };
  const hint = () => {
    // 지금 글자부터 보며, 비었거나 틀린 조각 하나를 바르게 놓아 줌
    for (const i of [at, ...made.keys()]) for (const x of PARTS) {
      const r = split(right[i])[x.key];
      if ((made[i][x.key] || '') !== r) {
        const next = made.map((m, k) => (k === i ? { ...m, [x.key]: r } : m));
        return () => { setMade(next); setAt(i); setFixing(false); };
      }
    }
    return null;
  };
  const weak = s.done && !s.ok ? weakSpots(item.word, val) : [];

  return (
    <Frame caption="소리를 듣고 글자를 만들어요" foldAnswer tag={s.tag} done={s.done}
      card={<>
        <Listen big={!s.done} onPress={say} />
        <div className="flex justify-center gap-2">
          {right.map((ch, i) => {
            const j = made[i], bad = s.done && val[i] !== ch;
            return (
              <button key={i} disabled={s.done} onClick={() => { setAt(i); setFixing(full(j)); }} aria-label={`${i + 1}번째 글자 ${join(j) || '빈칸'}`}
                className={`rounded-3xl border-[3px] flex items-center justify-center font-black ${right.length > 3 ? 'w-[18vmin] h-[18vmin]' : 'w-[22vmin] h-[22vmin]'} max-w-36 max-h-36 text-[min(13vmin,5.5rem)] ${s.done ? tone(bad ? 'wrong' : 'right') : i === at ? 'border-dashed border-brand-500 bg-white' : full(j) ? 'border-brand-200 bg-brand-50' : 'border-slate-200 bg-slate-50'}`}>
                {join(j)}
              </button>
            );
          })}
        </div>
        <div className="text-xl max-sm:text-lg font-bold text-slate-700">{item.before}<span className="inline-block min-w-20 border-b-[3px] border-brand-500 px-1 text-brand-700">{s.done ? item.word : '\u00a0'}</span>{item.after}</div>
        {s.done && (s.ok ? <Explain ok title={PRAISE[item.word.length % 3]} /> : <Explain ok={false} title={`바른 글자는 ‘${item.word}’`}>다시 볼 곳: {weak.join(', ')}</Explain>)}
      </>}
      answer={PARTS.map(x => (
        <div key={x.key} className={`flex-1 min-h-0 rounded-3xl border-2 px-3 py-2 max-sm:py-1.5 flex flex-col justify-center gap-1.5 max-sm:gap-1 ${!s.done && turn === x.key ? 'border-brand-500 bg-brand-50' : 'border-slate-200 bg-white'}`}>
          <div className={`text-sm font-black ${!s.done && turn === x.key ? 'text-brand-700' : 'text-slate-500'}`}>{x.name}{!s.done && turn === x.key && (x.key === 'jong' ? ' — 있으면 골라요' : ' — 지금 고를 차례')}</div>
          <div className="grid gap-2 flex-1 min-h-11 max-sm:min-h-9 max-h-24" style={{ gridTemplateColumns: `repeat(${p.q.tiles![x.key].length}, minmax(0, 1fr))` }}>
            {p.q.tiles![x.key].map(t => (
              <button key={t} disabled={s.done} aria-pressed={made[at][x.key] === t} aria-label={`${x.name} ${t}`} {...tap(() => put(x.key, t))}
                className={`rounded-2xl border-2 font-black select-none text-[clamp(1.4rem,4.5vmin,2.1rem)] ${tone(made[at][x.key] === t ? 'sel' : s.done ? 'dim' : 'idle')}`}>{t}</button>
            ))}
          </div>
        </div>
      ))}
      hint={s.hint(hint)} reset={s.done ? null : { label: '다시 고르기', onPress: () => { setMade(made.map((m, i) => (i === at ? {} : m))); setFixing(false); } }}
      main={mainOf(s, '확인', made.every(full), () => s.submit(val === item.word, val, weakSpots(item.word, val)))} />
  );
}

// ════════ 맞춤법 탐정 ════════
function Spell(p: QProps) {
  const item = p.q.item as SpellItem;
  const s = useShell(p);
  const [found, setFound] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const [removed, setRemoved] = useState<string[]>([]);
  const bad = item.tokens[item.at].replace('.', '');
  const search = (i: number) => {
    if (s.done || found) return;
    s.wait();
    if (i === item.at) setFound(true); else toast(`‘${item.tokens[i].replace('.', '')}’ — 이 낱말은 맞아요. 다른 낱말을 볼까?`);
  };
  const hint = () => {
    if (!found) return () => setFound(true);
    const w = item.choices.find(c => c !== item.right && !removed.includes(c));
    if (!w || removed.length) return null;
    return () => { setRemoved([w]); if (sel === w) setSel(null); };
  };
  return (
    <Frame caption={found ? '바른 글자를 골라요' : '틀린 낱말을 찾아 눌러요'} tag={s.tag} done={s.done}
      card={<>
        <div className="flex flex-wrap justify-center gap-2.5">
          {item.tokens.map((t, i) => (
            <button key={i} disabled={s.done || found} onClick={() => search(i)}
              className={`rounded-3xl border-[3px] px-4 h-20 max-sm:h-14 max-sm:px-3 font-black text-[clamp(1.6rem,5vmin,2.4rem)] ${i === item.at && found ? tone(s.done ? 'right' : 'sel') : tone('idle')}`}>
              {i === item.at && s.done ? item.right + (t.endsWith('.') ? '.' : '') : t}
            </button>
          ))}
        </div>
        {s.done && <><Explain ok={!!s.ok} title={s.ok ? PRAISE[item.id.length % 3] : `‘${item.right}’라고 써요`}>{item.tip}</Explain><Listen onPress={() => speak(fullText(item))} /></>}
      </>}
      answer={found
        ? <><div className="text-sm font-black text-brand-700 px-1">‘{bad}’ → 바르게 고치면?</div><Choices list={p.q.choices} right={item.right} sel={sel} removed={removed} done={s.done} onPick={c => { s.wait(); setSel(c); }} /></>
        : <div className="flex-1 rounded-3xl border-2 border-dashed border-slate-200 flex items-center justify-center text-slate-500 font-bold text-center p-6 break-keep">틀린 낱말을 찾으면<br />여기에 고칠 글자가 나와요</div>}
      hint={s.hint(hint)}
      main={mainOf(s, '확인', !!sel, () => s.submit(sel === item.right, sel!, ['맞춤법']))} />
  );
}

// ════════ 낱말 뜻 ════════
function Mean(p: QProps) {
  const item = p.q.item as MeanItem;
  const s = useShell(p);
  const [sel, setSel] = useState<string | null>(null);
  const [removed, setRemoved] = useState<string[]>([]);
  const [a, b] = item.ask.split('___');
  const hint = () => {
    const w = p.q.choices.find(c => c !== item.right && !removed.includes(c));
    if (!w || removed.length >= 2) return null;
    return () => { setRemoved([...removed, w]); if (sel === w) setSel(null); };
  };
  return (
    <Frame caption={b === undefined ? '알맞은 말을 골라요' : '빈칸에 어울리는 말을 골라요'} tag={s.tag} done={s.done}
      card={<>
        <div className="font-black text-[clamp(1.6rem,5.5vmin,2.6rem)] leading-relaxed text-slate-800">
          {a}{b !== undefined && <><span className={`inline-block min-w-24 border-b-4 px-1 ${s.done ? 'border-emerald-600 text-emerald-700' : 'border-brand-500'}`}>{s.done ? item.right : '\u00a0'}</span>{b}</>}
        </div>
        {s.done && <><Explain ok={!!s.ok} title={s.ok ? PRAISE[item.id.length % 3] : `답은 ‘${item.right}’`}>{item.tip}</Explain><Listen onPress={() => speak(fullText(item))} /></>}
      </>}
      answer={<Choices list={p.q.choices} right={item.right} sel={sel} removed={removed} done={s.done} onPick={c => { s.wait(); setSel(c); }} />}
      hint={s.hint(hint)}
      main={mainOf(s, '확인', !!sel, () => s.submit(sel === item.right, sel!, ['낱말 뜻']))} />
  );
}

// ════════ 문장 만들기 ════════
function Sent(p: QProps) {
  const item = p.q.item as SentItem;
  const s = useShell(p);
  const [put, setPut] = useState<number[]>([]);
  const n = item.tokens.length;
  const made = put.map(i => item.tokens[i]).join(' ');
  const fits = (list: number[]) => item.orders.find(o => list.every((v, k) => v === o[k]));
  const hint = () => {
    // 맞게 놓은 데까지 남기고 다음 카드 하나를 놓아 줌
    let keep = put; while (!fits(keep)) keep = keep.slice(0, -1);
    if (keep.length >= n) return null;
    return () => setPut([...keep, fits(keep)![keep.length]]);
  };
  return (
    <Frame caption="낱말을 차례대로 눌러 문장을 만들어요" foldAnswer tag={s.tag} done={s.done}
      card={<>
        <div className="flex flex-wrap justify-center gap-2">
          {Array.from({ length: n }, (_, i) => put[i] === undefined
            ? <div key={i} className="w-20 max-sm:w-16 h-16 max-sm:h-11 rounded-2xl border-[3px] border-dashed border-brand-300" />
            : <button key={i} disabled={s.done} onClick={() => setPut(put.filter((_, k) => k !== i))} aria-label={`${item.tokens[put[i]]} 빼기`}
              className={`h-16 max-sm:h-11 rounded-2xl border-[3px] px-4 max-sm:px-3 font-black text-[clamp(1.35rem,4.2vmin,2rem)] ${s.done ? tone(s.ok ? 'right' : 'wrong') : 'bg-brand-50 border-brand-200'}`}>{item.tokens[put[i]]}</button>)}
        </div>
        {!s.done && <div className="text-sm font-bold text-slate-500">놓은 낱말을 누르면 다시 돌아가요</div>}
        {s.done && <><Explain ok={!!s.ok} title={s.ok ? PRAISE[item.id.length % 3] : '이렇게 말하면 자연스러워요'}>{!s.ok && fullText(item)}</Explain><Listen onPress={() => speak(saidOf(item, !!s.ok, made))} /></>}
      </>}
      answer={<div className="flex-1 min-h-0 grid grid-cols-2 gap-2.5 auto-rows-fr">
        {p.q.deck.map(i => {
          const used = put.includes(i);
          return (
            <button key={i} disabled={used || s.done} {...tap(() => { s.wait(); setPut([...put, i]); })}
              className={`rounded-3xl border-[3px] font-black min-h-14 max-sm:min-h-10 select-none ${used || s.done ? `${tone('dim')} text-lg` : `${tone('idle')} text-[clamp(1.5rem,5vmin,2.3rem)]`}`}>{item.tokens[i]}</button>
          );
        })}
      </div>}
      hint={s.hint(hint)} reset={s.done ? null : { label: '처음부터', onPress: () => setPut([]) }}
      main={mainOf(s, '확인', put.length === n, () => s.submit(!!fits(put), made, ['문장 순서']))} />
  );
}

export function QuestionView(p: QProps) {
  const View = { build: Build, spell: Spell, mean: Mean, sent: Sent }[p.q.item.kind];
  return <View {...p} />;
}
