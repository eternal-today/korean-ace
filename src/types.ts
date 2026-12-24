/** 문제 종류 = 놀이터 메뉴 */
export type Kind = 'build' | 'spell' | 'mean' | 'sent';
/** 한 판의 종류: 오늘의 한 판(섞음) 또는 놀이터 메뉴 하나 */
export type RoundKind = 'daily' | Kind;

interface Base { id: string; theme: number }
/** 글자 조립: sent의 [ ] 안이 답 */
export interface BuildItem extends Base { kind: 'build'; word: string; before: string; after: string }
/** 맞춤법 탐정: tokens[at]이 틀린 낱말 */
export interface SpellItem extends Base { kind: 'spell'; tokens: string[]; at: number; right: string; choices: string[]; tip: string }
/** 낱말 뜻: ask에 ___ 가 있으면 빈칸 문제, 없으면 물음 */
export interface MeanItem extends Base { kind: 'mean'; ask: string; choices: string[]; right: string; tip: string }
/** 문장 만들기: orders는 정답으로 볼 순서 전부 (tokens 번호) */
export interface SentItem extends Base { kind: 'sent'; tokens: string[]; orders: number[][] }
export type Item = BuildItem | SpellItem | MeanItem | SentItem;

/** 출제된 문제: 섞은 보기·타일을 함께 담아 이어서 풀 때 그대로 나오게 함 */
export type Question = { item: Item; isReview: boolean; choices: string[]; tiles: Tiles | null; deck: number[] };
export interface Tiles { cho: string[]; jung: string[]; jong: string[] }

export interface RoundItem { id: string; kind: Kind; q: string; ans: string; val: string; ok: boolean; hint: boolean; weak: string[] }
export interface RoundRecord {
  ts: number; date: string; kind: RoundKind;
  correct: number; total: number; stars: number;
  lowAcc?: boolean;     // 정답이 40%보다 적어 별을 받지 못한 판
  paidPlay?: boolean;   // 별을 내거나 허락받아 더 한 놀이터 판 (별 없음)
  items: RoundItem[];
}

/** 기억 상자 속 카드 한 장 (다른 에이스와 같은 모양) */
export interface Card { box: number; due: number; seen: number; wrong: number; last: number }

export interface Config {
  childName: string;
  count: number;        // 한 판의 문제 수 (5~30)
  difficulty: number;   // 글자 조립 타일 수: 1 쉬움(4개), 2 보통(6개)
  theme: number;        // 이번 주 주제 번호 (1부터)
  mix: Record<Kind, boolean>;   // 오늘의 한 판에 섞을 메뉴
}
