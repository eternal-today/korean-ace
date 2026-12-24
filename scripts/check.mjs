// 문제 자료와 출제 검사: npm test
import { build } from 'esbuild';
import { pathToFileURL } from 'node:url';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join as pj } from 'node:path';

const out = pj(mkdtempSync(pj(tmpdir(), 'korean-')), 'b.mjs');
await build({
  stdin: { contents: "export * from './src/engine/hangul'; export * from './src/engine/items'; export * from './src/engine/quiz'; export * from './src/data/themes'; export * from './src/engine/srs'; export * from './src/engine/note'; export * from './src/data/debates';", resolveDir: process.cwd(), loader: 'ts' },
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
  if (i.kind === 'build') ok([...i.word].every(m.isSyllable) && types(i.word), `조립할 수 없는 낱말 ${i.id}`);
  if (i.kind === 'spell') {
    ok(i.at >= 0 && i.tip, `틀린 낱말 표시·설명 없음 ${i.id}`);
    ok(i.choices.length === 3 && uniq(i.choices), `보기 ${i.id}`);
    ok(!i.choices.includes(i.tokens[i.at].replace(/[.]$/, '')), `문장의 틀린 낱말이 보기에도 있음 ${i.id}`);
    ok(!/[.]/.test(i.right), `마침표 ${i.id}`);
  }
  if (i.kind === 'mean') ok(i.choices.length === 4 && uniq(i.choices) && i.tip, `보기·설명 ${i.id}`);
  if (i.kind === 'sent') {
    ok(uniq(i.tokens) && i.tokens.length >= 3 && i.tokens.length <= 6, `카드 ${i.id}`);
    ok(i.tokens.at(-1).endsWith('.') && i.orders.every(o => o.at(-1) === i.tokens.length - 1 && uniq(o)), `순서 ${i.id}`);
    ok(i.orders.some(o => o.every((v, k) => v === k)), `본디 순서가 정답이 아님 ${i.id}`);
    // 2026-12-24: 순서를 바꿔 맞혔는데 기본 문장을 읽어 준 일
    for (const o of i.orders) { const val = o.map(k => i.tokens[k]).join(' '); ok(m.saidOf(i, true, val) === val, `아이 문장과 다르게 읽음 ${val}`); }
  }
}
for (const t of m.THEMES) for (const k of ['words', 'spell', 'mean', 'sent']) ok(t[k].length >= 10, `주제 ${t.no} ${k} ${t[k].length}개`);

// 출제: 주제·난이도·종류·문제 수마다, 30판을 이어서 풀어 봄
const mixes = { build: true, spell: true, mean: true, sent: true };
let rounds = 0;
for (const theme of [1, 2, 3, 4]) for (const kind of ['daily', ...m.KINDS]) for (const count of [5, 10, 30]) {
  const cards = {};
  for (let r = 0; r < 30; r++) {
    const qs = m.planRound({ theme, count, mix: mixes, childName: '' }, cards, kind);
    rounds++;
    ok(qs.length >= Math.min(count, 10) && qs.length <= count, `문제 수 ${kind} ${count} → ${qs.length}`);
    ok(uniq(qs.map(q => q.item.id)), `한 판에 같은 문제 ${kind}`);
    if (r === 0 && kind === 'daily') ok(m.KINDS.every(k => qs.some(q => q.item.kind === k)), '오늘의 한 판에 빠진 메뉴');
    for (const q of qs) {
      ok(q.item.theme <= theme, '아직 열지 않은 주제');
      if (q.item.kind === 'sent') ok(!q.item.orders.some(o => o.every((v, k) => v === q.deck[k])), `카드가 처음부터 정답 순서 ${q.item.id}`);
      cards[q.item.id] = m.applyAnswer(cards[q.item.id], Math.random() < 0.7, false);
    }
  }
}
// 공책 받아쓰기: 한 장에 5개, 맞힌 수를 이어서 세어 5개마다 별 1개
{
  let cards = {}, records = [], right = 0;
  for (let r = 0; r < 200; r++) {
    const sheet = m.newSheet({ theme: 1 + (r % 4), count: 10, mix: mixes, childName: '' }, cards);
    ok(sheet.words.length === m.NOTE_WORDS && uniq(sheet.words.map(w => w.id)), '받아쓰기 낱말 수');
    const g = m.gradeSheet(sheet, sheet.words.map(w => (Math.random() < 0.4 ? [w.word.length - 1] : [])), records, cards);
    right += g.record.correct; cards = g.cards; records = [g.record, ...records];
    ok(records.reduce((a, x) => a + x.stars, 0) === Math.floor(right / 5), `받아쓰기 별 ${right}`);
    ok(sheet.words.every((w, i) => g.record.items[i].ok || cards[w.id].box === 1), '틀린 낱말이 복습에 들어가지 않음');
  }
  const bad = { wrong: 1, box: 1, due: 0, seen: 1, last: 1 }, one = m.ITEMS.find(i => i.kind === 'build' && i.theme === 1);
  ok(m.newSheet({ theme: 1 }, { [one.id]: bad }).words[0].id === one.id, '틀린 낱말이 먼저 나오지 않음');
}
ok(m.TOPICS.length === m.THEMES.length && m.TOPICS.every((t, i) => t.title === m.THEMES[i].title && t.questions.length >= 3), '토론 주제가 이번 주 주제와 다름');

if (errs.length) { console.error([...new Set(errs)].join('\n')); process.exit(1); }
console.log(`문제 ${m.ITEMS.length}개, 출제 ${rounds}판 검사 통과`);
