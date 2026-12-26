import type { Data } from '@/domain/types';

/** Coluna: tipo + "?" quando aceita nulo. `bool` e `json` são convertidos na fronteira do banco. */
type Kind = 'text' | 'int' | 'real' | 'bool' | 'json';
type ColType = Kind | `${Kind}?`;
export type TableName = Exclude<keyof Data, 'settings'>;
interface TableDef { sql: string; cols: Record<string, ColType>; extra?: string[] }

const T = {
  accounts: { sql: 'accounts', cols: { id: 'text', name: 'text', institution: 'text', type: 'text', color: 'text', initialBalance: 'int', openingDate: 'text', dailyUse: 'bool', archived: 'bool', sort: 'int' } },
  cards: {
    sql: 'cards', cols: { id: 'text', name: 'text', institution: 'text', color: 'text', limitTotal: 'int', closingDay: 'int', dueDay: 'int', payAccountId: 'text?', closingDayGoesNext: 'bool', archived: 'bool', sort: 'int' },
    extra: ['FOREIGN KEY(payAccountId) REFERENCES accounts(id) ON DELETE SET NULL', 'CHECK(closingDay BETWEEN 1 AND 31)', 'CHECK(dueDay BETWEEN 1 AND 31)'],
  },
  envelopes: { sql: 'envelopes', cols: { id: 'text', name: 'text', icon: 'text', color: 'text', kind: 'text', protected: 'bool', rollover: 'bool', priority: 'int', sort: 'int', archived: 'bool' } },
  categories: { sql: 'categories', cols: { id: 'text', name: 'text', icon: 'text', color: 'text', kind: 'text', envelopeId: 'text?', archived: 'bool', sort: 'int' }, extra: ['FOREIGN KEY(envelopeId) REFERENCES envelopes(id) ON DELETE SET NULL'] },
  planItems: { sql: 'plan_items', cols: { id: 'text', incomeType: 'text', envelopeId: 'text', mode: 'text', value: 'int' }, extra: ['FOREIGN KEY(envelopeId) REFERENCES envelopes(id) ON DELETE CASCADE', 'UNIQUE(incomeType, envelopeId)'] },
  recurrences: {
    sql: 'recurrences', cols: { id: 'text', kind: 'text', name: 'text', amount: 'int', frequency: 'text', startDate: 'text', endDate: 'text?', anchorDay: 'int', categoryId: 'text?', accountId: 'text?', cardId: 'text?', subscription: 'bool', reminder: 'bool', incomeType: 'text', notes: 'text', archived: 'bool' },
    extra: ['FOREIGN KEY(categoryId) REFERENCES categories(id) ON DELETE SET NULL', 'FOREIGN KEY(accountId) REFERENCES accounts(id) ON DELETE SET NULL', 'FOREIGN KEY(cardId) REFERENCES cards(id)'],
  },
  recurrenceExceptions: { sql: 'recurrence_exceptions', cols: { id: 'text', recurrenceId: 'text', originalDate: 'text', newDate: 'text?', newAmount: 'int?', skipped: 'bool' }, extra: ['FOREIGN KEY(recurrenceId) REFERENCES recurrences(id) ON DELETE CASCADE', 'UNIQUE(recurrenceId, originalDate)'] },
  assets: { sql: 'assets', cols: { id: 'text', name: 'text', institution: 'text', assetClass: 'text', color: 'text', initialBalance: 'int', openingDate: 'text', archived: 'bool', sort: 'int' } },
  goals: { sql: 'goals', cols: { id: 'text', name: 'text', icon: 'text', color: 'text', target: 'int', deadline: 'text?', monthlyContribution: 'int', protected: 'bool', assetId: 'text?', archived: 'bool', sort: 'int', createdAt: 'text' }, extra: ['FOREIGN KEY(assetId) REFERENCES assets(id) ON DELETE SET NULL'] },
  transactions: {
    sql: 'transactions', cols: {
      id: 'text', opKey: 'text?', type: 'text', amount: 'int', description: 'text', date: 'text', cashDate: 'text?', settled: 'bool', method: 'text', categoryId: 'text?', envelopeId: 'text?',
      accountId: 'text?', toAccountId: 'text?', cardId: 'text?', assetId: 'text?', goalId: 'text?', recurrenceId: 'text?', occurrenceDate: 'text?', refundOf: 'text?', invoiceRef: 'text?',
      incomeType: 'text?', salaryRef: 'text?', downPayment: 'int', interest: 'int', fees: 'int', installments: 'int', notes: 'text', createdAt: 'text',
    },
    extra: [
      'UNIQUE(opKey)', 'FOREIGN KEY(categoryId) REFERENCES categories(id) ON DELETE SET NULL', 'FOREIGN KEY(envelopeId) REFERENCES envelopes(id) ON DELETE SET NULL',
      'FOREIGN KEY(accountId) REFERENCES accounts(id)', 'FOREIGN KEY(toAccountId) REFERENCES accounts(id)', 'FOREIGN KEY(cardId) REFERENCES cards(id)', 'FOREIGN KEY(assetId) REFERENCES assets(id)',
      'FOREIGN KEY(goalId) REFERENCES goals(id) ON DELETE SET NULL', 'FOREIGN KEY(recurrenceId) REFERENCES recurrences(id) ON DELETE SET NULL', 'FOREIGN KEY(refundOf) REFERENCES transactions(id) ON DELETE SET NULL',
      "CHECK(amount >= 0 OR type IN ('asset_update','adjustment'))",
    ],
  },
  installments: {
    sql: 'installments', cols: { id: 'text', transactionId: 'text', cardId: 'text', number: 'int', total: 'int', amount: 'int', invoiceRef: 'text', settledOutside: 'bool' },
    extra: ['FOREIGN KEY(transactionId) REFERENCES transactions(id) ON DELETE CASCADE', 'FOREIGN KEY(cardId) REFERENCES cards(id)', 'UNIQUE(transactionId, number)'],
  },
  distributions: { sql: 'distributions', cols: { id: 'text', transactionId: 'text', date: 'text', incomeType: 'text', incomeAmount: 'int', percentBase: 'int', leftover: 'int' }, extra: ['FOREIGN KEY(transactionId) REFERENCES transactions(id) ON DELETE CASCADE', 'UNIQUE(transactionId)'] },
  distributionItems: { sql: 'distribution_items', cols: { id: 'text', distributionId: 'text', envelopeId: 'text', envelopeName: 'text', mode: 'text', value: 'int', amount: 'int' }, extra: ['FOREIGN KEY(distributionId) REFERENCES distributions(id) ON DELETE CASCADE'] },
  envelopeMoves: { sql: 'envelope_moves', cols: { id: 'text', envelopeId: 'text', date: 'text', amount: 'int', note: 'text' }, extra: ['FOREIGN KEY(envelopeId) REFERENCES envelopes(id) ON DELETE CASCADE'] },
  goalMoves: { sql: 'goal_moves', cols: { id: 'text', goalId: 'text', date: 'text', amount: 'int', envelopeId: 'text?' }, extra: ['FOREIGN KEY(goalId) REFERENCES goals(id) ON DELETE CASCADE', 'FOREIGN KEY(envelopeId) REFERENCES envelopes(id) ON DELETE SET NULL'] },
  simulations: { sql: 'simulations', cols: { id: 'text', name: 'text', params: 'json', createdAt: 'text', updatedAt: 'text' } },
} satisfies Record<TableName, TableDef>;

export const TABLES: Record<TableName, TableDef> = T;
/** Ordem que respeita as chaves estrangeiras. */
export const TABLE_ORDER = Object.keys(T) as TableName[];
export const SCHEMA_VERSION = 1;

const SQL_TYPE: Record<Kind, string> = { text: 'TEXT', int: 'INTEGER', real: 'REAL', bool: 'INTEGER', json: 'TEXT' };
export const splitType = (t: ColType): { kind: Kind; nullable: boolean } => ({ kind: t.replace('?', '') as Kind, nullable: t.endsWith('?') });

export function createStatements(): string[] {
  const out = TABLE_ORDER.map((name) => {
    const def = TABLES[name];
    const cols = Object.entries(def.cols).map(([c, t]) => {
      const { kind, nullable } = splitType(t);
      return `"${c}" ${SQL_TYPE[kind]}${c === 'id' ? ' PRIMARY KEY' : ''}${nullable ? '' : ' NOT NULL'}`;
    });
    return `CREATE TABLE IF NOT EXISTS ${def.sql} (${[...cols, ...(def.extra ?? [])].join(', ')})`;
  });
  out.push('CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL)');
  out.push('CREATE INDEX IF NOT EXISTS ix_tx_date ON transactions(date)', 'CREATE INDEX IF NOT EXISTS ix_inst_card ON installments(cardId, invoiceRef)', 'CREATE INDEX IF NOT EXISTS ix_tx_rec ON transactions(recurrenceId, occurrenceDate)');
  return out;
}
