// Each table keeps one JSON document per row, keyed by id. Small data, simple code.
export const TABLES = ['settings', 'out_items', 'goals', 'moves', 'spends', 'extras', 'cycles', 'out_paid', 'flags'] as const;
export type Table = (typeof TABLES)[number];

export const SCHEMA_VERSION = 1;

export const CREATE_SQL = TABLES.map((t) => `CREATE TABLE IF NOT EXISTS ${t} (id TEXT PRIMARY KEY NOT NULL, json TEXT NOT NULL);`).join('\n');
