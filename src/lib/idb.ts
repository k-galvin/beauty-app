import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { BeautyItem, BeautyRoutine } from '../types/beauty';

interface BeautyDB extends DBSchema {
  items: {
    key: string;
    value: BeautyItem;
  };
  routines: {
    key: string;
    value: BeautyRoutine;
  };
}

const DB_NAME = 'archival-beauty-v1';
const DB_VERSION = 1;

let dbPromise: Promise<IDBPDatabase<BeautyDB>> | null = null;

function getDB(): Promise<IDBPDatabase<BeautyDB>> {
  if (!dbPromise) {
    dbPromise = openDB<BeautyDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('items')) {
          db.createObjectStore('items', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('routines')) {
          db.createObjectStore('routines', { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
}

export async function getCachedItems(): Promise<BeautyItem[]> {
  try {
    const db = await getDB();
    const all = await db.getAll('items');
    return all.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  } catch {
    return [];
  }
}

export async function setCachedItems(items: BeautyItem[]): Promise<void> {
  try {
    const db = await getDB();
    const tx = db.transaction('items', 'readwrite');
    await tx.store.clear();
    for (const item of items) {
      await tx.store.put(item);
    }
    await tx.done;
  } catch (err) {
    console.error('Failed to cache beauty items:', err);
  }
}

export async function putCachedItem(item: BeautyItem): Promise<void> {
  try {
    const db = await getDB();
    await db.put('items', item);
  } catch (err) {
    console.error('Failed to put beauty item:', err);
  }
}

export async function deleteCachedItem(id: string): Promise<void> {
  try {
    const db = await getDB();
    await db.delete('items', id);
  } catch (err) {
    console.error('Failed to delete beauty item:', err);
  }
}

export async function getCachedRoutines(): Promise<BeautyRoutine[]> {
  try {
    const db = await getDB();
    const all = await db.getAll('routines');
    return all.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
  } catch {
    return [];
  }
}

export async function setCachedRoutines(routines: BeautyRoutine[]): Promise<void> {
  try {
    const db = await getDB();
    const tx = db.transaction('routines', 'readwrite');
    await tx.store.clear();
    for (const routine of routines) {
      await tx.store.put(routine);
    }
    await tx.done;
  } catch (err) {
    console.error('Failed to cache beauty routines:', err);
  }
}

export async function putCachedRoutine(routine: BeautyRoutine): Promise<void> {
  try {
    const db = await getDB();
    await db.put('routines', routine);
  } catch (err) {
    console.error('Failed to put beauty routine:', err);
  }
}

export async function deleteCachedRoutine(id: string): Promise<void> {
  try {
    const db = await getDB();
    await db.delete('routines', id);
  } catch (err) {
    console.error('Failed to delete beauty routine:', err);
  }
}

export function getNextCatalogCode(items: BeautyItem[]): string {
  let maxNum = 0;
  for (const item of items) {
    const match = item.catalogCode?.match(/(\d+)$/);
    if (match) {
      const num = parseInt(match[1], 10);
      if (num > maxNum) maxNum = num;
    }
  }
  return `ARC-BTY-${String(maxNum + 1).padStart(3, '0')}`;
}
