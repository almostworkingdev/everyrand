import * as SQLite from 'expo-sqlite';

import type { Ledger } from '@/core/cycles';
import { DEFAULT_NOTIF_PREFS, type DateKey, type NotifPrefs, type PaySettings } from '@/core/types';
import { CREATE_SQL, SCHEMA_VERSION, TABLES, type Table } from './schema';

let db: SQLite.SQLiteDatabase | null = null;

function conn(): SQLite.SQLiteDatabase {
  if (!db) throw new Error('Database is not open yet.');
  return db;
}

export async function openDb(): Promise<void> {
  if (db) return;
  db = await SQLite.openDatabaseAsync('everyrand.db');
  await db.execAsync(`PRAGMA journal_mode = WAL;\n${CREATE_SQL}\nPRAGMA user_version = ${SCHEMA_VERSION};`);
}

export async function putRow(table: Table, id: string, value: unknown): Promise<void> {
  await conn().runAsync(`INSERT OR REPLACE INTO ${table} (id, json) VALUES (?, ?)`, id, JSON.stringify(value));
}

export async function deleteRow(table: Table, id: string): Promise<void> {
  await conn().runAsync(`DELETE FROM ${table} WHERE id = ?`, id);
}

async function all<T>(table: Table): Promise<T[]> {
  const rows = await conn().getAllAsync<{ json: string }>(`SELECT json FROM ${table}`);
  return rows.map((r) => JSON.parse(r.json) as T);
}

interface SettingsDoc {
  settings: PaySettings;
  notifPrefs: NotifPrefs;
  lateKeys: DateKey[];
  settingsChangedAt?: number;
}

/** Null until onboarding has saved pay settings. */
export async function loadLedger(): Promise<{ ledger: Ledger; outPaid: Record<string, string[]>; flags: Record<string, string> } | null> {
  const [doc] = await all<SettingsDoc>('settings');
  if (!doc) return null;
  const [outItems, goals, moves, spends, extras, cycles] = await Promise.all([
    all<Ledger['outItems'][number]>('out_items'),
    all<Ledger['goals'][number]>('goals'),
    all<Ledger['moves'][number]>('moves'),
    all<Ledger['spends'][number]>('spends'),
    all<Ledger['extras'][number]>('extras'),
    all<Ledger['cycles'][number]>('cycles'),
  ]);
  const paidRows = await all<{ cycleId: string; outIds: string[] }>('out_paid');
  const flagRows = await all<{ name: string; value: string }>('flags');
  return {
    ledger: {
      settings: doc.settings,
      notifPrefs: { ...DEFAULT_NOTIF_PREFS, ...doc.notifPrefs, on: { ...DEFAULT_NOTIF_PREFS.on, ...doc.notifPrefs?.on } },
      lateKeys: doc.lateKeys ?? [],
      settingsChangedAt: doc.settingsChangedAt,
      outItems,
      goals,
      moves,
      spends,
      extras,
      cycles,
    },
    outPaid: Object.fromEntries(paidRows.map((r) => [r.cycleId, r.outIds])),
    flags: Object.fromEntries(flagRows.map((r) => [r.name, r.value])),
  };
}

export async function saveSettingsDoc(settings: PaySettings, notifPrefs: NotifPrefs, lateKeys: DateKey[], settingsChangedAt?: number): Promise<void> {
  await putRow('settings', 'main', { settings, notifPrefs, lateKeys, settingsChangedAt } satisfies SettingsDoc);
}

export async function saveOutPaid(cycleId: string, outIds: string[]): Promise<void> {
  await putRow('out_paid', cycleId, { cycleId, outIds });
}

export async function setFlag(name: string, value: string): Promise<void> {
  await putRow('flags', name, { name, value });
}

/** Replaces every cycle row (cycles change together when they close). */
export async function saveCycles(cycles: Ledger['cycles']): Promise<void> {
  await conn().withTransactionAsync(async () => {
    await conn().runAsync('DELETE FROM cycles');
    for (const c of cycles) await putRow('cycles', c.id, c);
  });
}

export const BACKUP_VERSION = 1;

export async function exportAll(): Promise<string> {
  const data: Record<string, unknown[]> = {};
  for (const t of TABLES) data[t] = await conn().getAllAsync<{ id: string; json: string }>(`SELECT id, json FROM ${t}`);
  return JSON.stringify({ app: 'everyrand', version: BACKUP_VERSION, exportedAt: new Date().toISOString(), data });
}

/** Throws if the file is not an EveryRand backup. Replaces all data. */
export async function importAll(json: string): Promise<void> {
  const parsed = JSON.parse(json);
  if (parsed?.app !== 'everyrand' || parsed?.version !== BACKUP_VERSION || typeof parsed.data !== 'object') {
    throw new Error('This file is not an EveryRand backup.');
  }
  await conn().withTransactionAsync(async () => {
    for (const t of TABLES) {
      await conn().runAsync(`DELETE FROM ${t}`);
      for (const row of (parsed.data[t] ?? []) as { id: string; json: string }[]) {
        await conn().runAsync(`INSERT INTO ${t} (id, json) VALUES (?, ?)`, String(row.id), String(row.json));
      }
    }
  });
}

export async function wipeAll(): Promise<void> {
  await conn().withTransactionAsync(async () => {
    for (const t of TABLES) await conn().runAsync(`DELETE FROM ${t}`);
  });
}
