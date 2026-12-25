/** 문제 종류 = 놀이터 메뉴 */
export type Kind = 'build' | 'spell' | 'mean' | 'sent';
/** 한 판의 종류: 오늘의 한 판(섞음), 놀이터 메뉴 하나 */
export type RoundKind = 'daily' | Kind;
/** 기록의 종류: 한 판 + 공책 받아쓰기 + 이야기·책 퀴즈 */
export type RecordKind = RoundKind | 'note' | 'story';

/** level: 난이도 1 쉬움, 2 보통, 3 어려움. theme: 주제 번호(쉬움) 또는 난이도 묶음 번호(102, 103) */
interface Base { id: string; theme: number; level: number }
/** 글자 조립: sent의 [ ] 안이 답 */
export interface BuildItem extends Base { kind: 'build'; word: string; before: string; after: string }
/** 맞춤법 탐정: tokens[at]이 틀린 낱말 */
export interface SpellItem extends Base { kind: 'spell'; tokens: string[]; at: number; right: string; choices: string[]; tip: string }
/** 낱말 뜻: ask에 ___ 가 있으면 빈칸 문제, 없으면 물음 */
export interface MeanItem extends Base { kind: 'mean'; ask: string; choices: string[]; right: string; tip: string }
/** 문장 만들기: orders는 정답으로 볼 순서 전부 (tokens 번호) */
export interface SentItem extends Base { kind: 'sent'; tokens: string[]; orders: number[][] }
export type Item = BuildItem | SpellItem | MeanItem | SentItem;

/** 출제된 문제: 섞은 보기를 함께 담아 이어서 풀 때 그대로 나오게 함 */
export type Question = { item: Item; isReview: boolean; choices: string[]; deck: number[] };

export interface RoundItem { id: string; kind: Kind; q: string; ans: string; val: string; ok: boolean; hint: boolean; weak: string[] }
export interface RoundRecord {
  ts: number; date: string; kind: RecordKind;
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
  theme: number;        // 이번 주 주제 번호 (1부터). 쉬움 문제와 토론에 쓰임
  level: number;        // 난이도 1 쉬움, 2 보통, 3 어려움
  mix: Record<Kind, boolean>;   // 오늘의 한 판에 섞을 메뉴
}

/** 받아쓰기 문장. buildId·at·len: 글자 조립에 나온 낱말이 들어 있으면 그 카드와 자리 */
export interface SheetLine { id: string; text: string; buildId?: string; at?: number; len?: number }
/** 공책 받아쓰기 한 장 (이 기기에만 저장). step: 지금 쓰는 문장 번호, 끝까지 쓰면 lines.length → 채점을 기다림 */
export interface Sheet { ts: number; lines: SheetLine[]; step: number }

export type Side = 0 | 1;
export interface Turn { who: 'child' | 'parent' | 'ai'; text: string }
export type ScoreKey = 'reason' | 'logic' | 'listen' | 'voice' | 'manner';
/** level 0 = 아직 고르지 않음 (AI가 판단하지 못함) */
export interface Score { level: number; why: string }
/** 토론 기록 (이 기기에만 저장. 소리는 남기지 않음) */
export interface Debate {
  ts: number; date: string; topic: string; partner: string; first: string; last: string;
  turns: Turn[]; scores: Record<ScoreKey, Score>;
  best: { quote: string; why: string }; next: { tip: string; example: string };
}

export interface BookQuiz { ask: string; right: string; wrong: string[]; tip: string }
/** 이야기 또는 우리 집 책. 우리 집 책은 문제만 이 기기에 저장 (사진·글은 남기지 않음) */
export interface Book { id: string; title: string; quiz: BookQuiz[]; talk: string }
