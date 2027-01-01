// The analyses kept in this browser's IndexedDB, never with their video (ADR 0012). No React here.
import type { ResultV1 } from "../types/result";
import type { Analysis } from "./analyze";
import { type ClipIdentity, identify } from "./identity";

const DATABASE = "openspotter.analyses";
const STORE = "analyses";

export interface SavedAnalysis {
  savedAt: Date;
  clip: ClipIdentity;
  analysis: Analysis;
}

/** What the list shows of each one. */
export interface SavedSummary {
  id: number;
  savedAt: Date;
  name: string;
  result: ResultV1;
}

const open = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DATABASE, 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore(STORE, { autoIncrement: true });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("no database"));
  });

/** Gives what `work` returned once the transaction is over, so a full disk counts as a failure. */
async function transact<T>(
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore) => T,
): Promise<T> {
  const database = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(STORE, mode);
      const value = work(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(value);
      transaction.onabort = () => reject(transaction.error ?? new Error("not saved"));
    });
  } finally {
    database.close();
  }
}

/** Saves a new one, or over the one with `id`. Gives its id, or null when the browser refused. */
export async function saveAnalysis(
  analysis: Analysis,
  file: File,
  id: number | null,
): Promise<number | null> {
  try {
    const saved: SavedAnalysis = { savedAt: new Date(), clip: await identify(file), analysis };
    const request = await transact("readwrite", (store) => store.put(saved, id ?? undefined));
    askToPersist();
    return request.result as number;
  } catch {
    return null;
  }
}

/** Asks the browser not to clear them when it runs short of space. It may say no. */
function askToPersist() {
  if ("storage" in navigator) navigator.storage.persist().catch(() => undefined);
}

/** The newest first, or null when the browser refuses. One at a time: a track is big for a phone. */
export async function listAnalyses(): Promise<SavedSummary[] | null> {
  try {
    return await transact("readonly", (store) => {
      const summaries: SavedSummary[] = [];
      const request = store.openCursor(null, "prev");
      request.onsuccess = () => {
        const cursor = request.result;
        if (!cursor) return;
        const { savedAt, clip, analysis } = cursor.value as SavedAnalysis;
        const id = cursor.primaryKey as number;
        summaries.push({ id, savedAt, name: clip.name, result: analysis.result });
        cursor.continue();
      };
      return summaries;
    });
  } catch {
    return null;
  }
}

/** Null when it is not there any more: another tab may have deleted it. */
export async function readAnalysis(id: number): Promise<SavedAnalysis | null> {
  try {
    const request = await transact("readonly", (store) => store.get(id));
    return (request.result as SavedAnalysis | undefined) ?? null;
  } catch {
    return null;
  }
}

/** When the browser refuses, it is still there the next time they are listed. */
export const deleteAnalysis = (id: number) =>
  transact("readwrite", (store) => store.delete(id)).catch(() => undefined);
