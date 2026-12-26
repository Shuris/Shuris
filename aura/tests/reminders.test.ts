import { describe, expect, it } from 'vitest';
import { plannedReminders } from '@/domain/reminders';
import { scenario, TODAY } from './helpers';

const on = (p = {}) => { const d = scenario(); d.settings.reminders = { ...d.settings.reminders, enabled: true, daysBefore: 1, hour: 9, bills: true, invoices: true, salary: true, ...p }; return d; };
describe('lembretes', () => {
  it('desligados não geram avisos', () => expect(plannedReminders(on({ enabled: false }), TODAY)).toEqual([]));
  it('avisa a conta com a antecedência escolhida e o salário no dia', () => {
    const r = plannedReminders(on(), TODAY);
    expect(r[0]).toMatchObject({ date: '2026-03-14', hour: 9, title: 'Aluguel' });
    expect(r[0].body).toContain('400,00');
    expect(r.some((x) => x.title === 'Dia do salário' && x.date === '2026-03-20')).toBe(true);
  });
  it('com valores ocultos, o aviso não mostra quantias', () => {
    const d = on();
    d.settings.hideValues = true;
    expect(plannedReminders(d, TODAY).some((x) => /\d,\d{2}/.test(x.body))).toBe(false);
  });
  it('se a antecedência já passou, avisa no vencimento', () => {
    const r = plannedReminders(on({ daysBefore: 7 }), TODAY);
    expect(r.every((x) => x.date >= TODAY)).toBe(true);
    expect(r.find((x) => x.title === 'Aluguel')?.date).toBe('2026-03-15');
  });
});
