// 문제 자료와 출제 검사: npm test
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join as pj } from 'node:path';

const out = pj(mkdtempSync(pj(tmpdir(), 'korean-')), 'b.mjs');
await build({
  stdin: { contents: "export * from './src/engine/hangul'; export * from './src/engine/items'; export * from './src/engine/quiz'; export * from './src/data/themes'; export * from './src/data/levels'; export * from './src/engine/srs'; export * from './src/engine/note'; export * from './src/data/debates'; export * from './src/engine/story';", resolveDir: process.cwd(), loader: 'ts' },
  bundle: true, format: 'esm', outfile: out,
});
const m = await import(pathToFileURL(out));
const errs = [];
const ok = (c, msg) => { if (!c) errs.push(msg); };
const uniq = a => new Set(a).size === a.length;

// 한글: 모든 글자를 나눴다 합치면 그대로
for (let c = 0xac00; c <= 0xd7a3; c++) { const s = String.fromCharCode(c); if (m.join(m.split(s)) !== s) { ok(false, `한글 ${s}`); break; } }
// 자판: 눌러야 할 순서대로 치면 그 글자가 되고, 모두 자판에 있는 글자
const board = new Set([...m.KEY_ROWS.join(''), ...Object.values(m.SHIFTED)]);
const types = w => m.typed(m.keysOf(w)).join('') === w && m.keysOf(w).every(k => board.has(k));
for (let c = 0xac00; c <= 0xd7a3; c++) { const s = String.fromCharCode(c), t = s + String.fromCharCode(0xac00 + (c * 7919) % 11172); if (!types(s) || !types(t)) { ok(false, `자판으로 칠 수 없음 ${t}`); break; } }
ok(m.typed([...'ㅇㅣㅂ']).join() === '입' && m.typed([...'ㅇㅣㅂㅜ']).join() === '이,부', '받침이 다음 글자로 넘어가지 않음');
ok(m.weakSpots('밖', '박').join() === '받침' && m.weakSpots('개', '게').join() === 'ㅐ와 ㅔ' && m.weakSpots('찮', '찬').join() === '겹받침', '틀린 곳 이름');

ok(uniq(m.ITEMS.map(i => i.id)), 'id 겹침');
for (const i of m.ITEMS) {
  if (i.kind === 'build') ok([...i.word].every(m.isSyllable) && i.word.length <= 4 && types(i.word), `조립할 수 없는 낱말 ${i.id}`);
  if (i.kind === 'spell') {
    ok(i.at >= 0 && i.tip, `틀린 낱말 표시·설명 없음 ${i.id}`);
    ok(i.choices.length === 3 && uniq(i.choices), `보기 ${i.id}`);
    ok(!i.choices.includes(i.tokens[i.at].replace(/[.]$/, '')), `문장의 틀린 낱말이 보기에도 있음 ${i.id}`);
    ok(!/[.]/.test(i.right), `마침표 ${i.id}`);
  }
  if (i.kind === 'mean') ok(i.choices.length === 4 && uniq(i.choices) && i.tip, `보기·설명 ${i.id}`);
  if (i.kind === 'sent') {
    ok(uniq(i.tokens) && i.tokens.length >= 3 && i.tokens.length <= 8, `카드 ${i.id}`);
    ok(i.tokens.at(-1).endsWith('.') && i.orders.every(o => o.at(-1) === i.tokens.length - 1 && uniq(o)), `순서 ${i.id}`);
    ok(i.orders.some(o => o.every((v, k) => v === k)), `본디 순서가 정답이 아님 ${i.id}`);
    // 2026-12-24: 순서를 바꿔 맞혔는데 기본 문장을 읽어 준 일
    for (const o of i.orders) { const val = o.map(k => i.tokens[k]).join(' '); ok(m.saidOf(i, true, val) === val, `아이 문장과 다르게 읽음 ${val}`); }
  }
}
for (const t of m.THEMES) for (const k of ['words', 'spell', 'mean', 'sent']) ok(t[k].length >= 10, `주제 ${t.no} ${k} ${t[k].length}개`);

for (const p of m.PACKS) for (const k of ['words', 'spell', 'mean', 'sent']) ok(p[k].length === 24, `난이도 ${p.level} ${k} ${p[k].length}개`);

// 출제: 주제·난이도·종류·문제 수마다, 30판을 이어서 풀어 봄
const mixes = { build: true, spell: true, mean: true, sent: true };
let rounds = 0;
for (const level of [1, 2, 3]) for (const theme of level === 1 ? [1, 2, 3, 4] : [1]) for (const kind of ['daily', ...m.KINDS]) for (const count of [5, 10, 30]) {
  // 더 쉬운 난이도에서 틀린 것 하나와 맞힌 것 하나를 가지고 시작
  const cards = {}, easy = m.ITEMS.filter(i => i.level === 1 && i.theme === 1 && i.kind === (kind === 'daily' ? 'build' : kind));
  if (level > 1) { cards[easy[0].id] = { box: 1, due: 0, seen: 1, wrong: 1, last: 1 }; cards[easy[1].id] = { box: 2, due: 0, seen: 1, wrong: 0, last: 1 }; }
  for (let r = 0; r < 30; r++) {
    const qs = m.planRound({ theme, level, count, mix: mixes, childName: '' }, cards, kind);
    rounds++;
    ok(qs.length >= Math.min(count, 10) && qs.length <= count, `문제 수 ${kind} ${count} → ${qs.length}`);
    ok(uniq(qs.map(q => q.item.id)), `한 판에 같은 문제 ${kind}`);
    if (r === 0 && kind === 'daily') ok(m.KINDS.every(k => qs.some(q => q.item.kind === k)), '오늘의 한 판에 빠진 메뉴');
    if (r === 0 && level > 1) ok(qs.some(q => q.item.id === easy[0].id) && !qs.some(q => q.item.id === easy[1].id), '쉬운 난이도에서 틀린 것만 복습에 나와야 함');
    for (const q of qs) {
      ok(level === 1 ? q.item.level === 1 && q.item.theme <= theme : q.item.level === level || q.item.id === easy[0].id, '고른 난이도나 주제가 아닌 문제');
      if (q.item.kind === 'sent') ok(!q.item.orders.some(o => o.every((v, k) => v === q.deck[k])), `카드가 처음부터 정답 순서 ${q.item.id}`);
      cards[q.item.id] = m.applyAnswer(cards[q.item.id], Math.random() < 0.7, false);
    }
  }
}
// 공책 받아쓰기: 문장 3개, 맞힌 낱말을 이어서 세어 5개마다 별 1개
{
  let cards = {}, records = [], right = 0;
  for (let r = 0; r < 200; r++) {
    const sheet = m.newSheet({ theme: 1 + (r % 4), level: 1 + (Math.floor(r / 70) % 3), count: 10, mix: mixes, childName: '' }, cards);
    ok(sheet.lines.length === m.NOTE_LINES && uniq(sheet.lines.map(l => l.text)), '받아쓰기 문장 수');
    ok(sheet.lines.every(l => m.wordsOf(l.text).length >= 2 && (!l.buildId || l.text.slice(l.at, l.at + l.len) === m.ITEM_BY_ID[l.buildId].word)), '받아쓰기 문장이나 낱말 자리');
    const wrong = sheet.lines.map(l => (Math.random() < 0.4 ? [l.at ?? 0] : []));
    const g = m.gradeSheet(sheet, wrong, records, cards);
    ok(g.record.total - g.record.correct === wrong.filter(w => w.length).length, '틀린 낱말 수');
    right += g.record.correct; cards = { ...cards, ...g.cards }; records = [g.record, ...records];
    ok(records.reduce((a, x) => a + x.stars, 0) === Math.floor(right / 5), `받아쓰기 별 ${right}`);
    ok(sheet.lines.every((l, i) => !wrong[i].length || (cards[l.id].box === 1 && (!l.buildId || cards[l.buildId].box === 1))), '틀린 것이 복습에 들어가지 않음');
  }
  const line = m.newSheet({ theme: 1, level: 2 }, {}).lines[2];
  ok(m.newSheet({ theme: 1, level: 2 }, { [line.id]: { wrong: 1, box: 1, due: 0, seen: 1, last: 1 } }).lines[0].id === line.id, '틀린 문장이 먼저 나오지 않음');
}
ok(m.TOPICS.length === m.THEMES.length && m.TOPICS.every((t, i) => t.title === m.THEMES[i].title && t.questions.length >= 3), '토론 주제가 이번 주 주제와 다름');

// 이야기: 네 쪽, 다섯 문제, 보기 셋. 별은 다 맞혔을 때 책마다 한 번
ok(uniq(m.TALES.map(b => b.id)) && uniq(m.taleTexts()), '이야기 id나 읽을 말이 겹침');
for (const b of m.TALES) {
  ok(b.pages.length === 4 && b.quiz.length === 5 && b.talk, `이야기 쪽·문제 수 ${b.title}`);
  for (const q of b.quiz) ok(m.isGood(q) && q.tip, `이야기 문제 ${b.title} ${q.ask}`);
  const items = b.quiz.map((q, n) => ({ id: `${n}`, ok: true })), miss = items.map((x, n) => ({ ...x, ok: n > 0 }));
  const a = m.finishBook(b, miss, undefined), c = m.finishBook(b, items, a.card), d = m.finishBook(b, items, c.card), e = m.finishBook(b, miss, c.card);
  ok(a.record.stars === 0 && c.record.stars === 1 && d.record.stars === 0 && m.starOf(e.card), `이야기 별 ${b.title}`);
  ok(m.finishBook(b, items.slice(0, 4), undefined).record.stars === 0, '다섯 문제보다 적은데 별을 줌');
}

if (errs.length) { console.error([...new Set(errs)].join('\n')); process.exit(1); }
console.log(`문제 ${m.ITEMS.length}개, 출제 ${rounds}판 검사 통과`);
