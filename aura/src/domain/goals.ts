import { addMonthsRef, diffMonths, monthOf, type ISODate, type MonthRef } from './dates';
import { assetSummaries } from './ledger';
import { sum, type Cents } from './money';
import type { Data, Goal } from './types';

export interface GoalProgress {
  goal: Goal; accumulated: Cents; missing: Cents; ratio: number;
  /** Contribuição mensal para cumprir o prazo; null sem prazo. */
  needed: Cents | null;
  /** Mês previsto só com os aportes planejados, sem rentabilidade. */
  forecast: MonthRef | null; done: boolean; late: boolean;
}
export function goalAccumulated(data: Data, goal: Goal, asOf: ISODate): Cents {
  if (goal.assetId) return assetSummaries(data, asOf).find((a) => a.asset.id === goal.assetId)?.balance ?? 0;
  return Math.max(0, sum(data.goalMoves.filter((m) => m.goalId === goal.id && m.date <= asOf).map((m) => m.amount)));
}
export function goalProgress(data: Data, goal: Goal, today: ISODate): GoalProgress {
  const accumulated = goalAccumulated(data, goal, today);
  const missing = Math.max(0, goal.target - accumulated);
  const months = goal.deadline ? Math.max(1, diffMonths(monthOf(today), monthOf(goal.deadline))) : null;
  const forecast = missing === 0 ? monthOf(today)
    : goal.monthlyContribution > 0 ? addMonthsRef(monthOf(today), Math.ceil(missing / goal.monthlyContribution)) : null;
  return {
    goal, accumulated, missing, ratio: goal.target > 0 ? Math.min(1, accumulated / goal.target) : 0,
    needed: missing === 0 ? 0 : months ? Math.ceil(missing / months) : null, forecast, done: missing === 0,
    late: missing > 0 && !!goal.deadline && (goal.deadline < today || (!!forecast && forecast > monthOf(goal.deadline))),
  };
}
