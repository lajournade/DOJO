import type { AppState, LiveSession, Op, SessionLog } from '../src/types';

export function applyOp(state: AppState, op: Op): void;
export function applyBatch(state: AppState, ops: Op[]): number;

export function currentSession(state: Pick<AppState, "logs">, userId: string): LiveSession | undefined;
export function latestTodayLog(logs: SessionLog[], userId: string, date: string): SessionLog | undefined;
