import { doc, onSnapshot, setDoc, serverTimestamp, type Firestore } from 'firebase/firestore';
import { db, type DispensaSmartDB } from '../db/database';
import { getFirebaseFirestore } from './firebase';
import type { RoomSnapshot } from '../types/models';

export type SyncStatus = 'offline' | 'local-only' | 'syncing' | 'synced' | 'error';

export interface CloudDocument extends RoomSnapshot {
  updatedBy?: string;
  updatedAt?: unknown;
}

export interface CloudSyncAdapter {
  subscribe(
    roomCode: string,
    onData: (data: CloudDocument | null, isPendingLocalWrite: boolean) => void,
    onError: (err: Error) => void
  ): () => void;
  push(roomCode: string, payload: CloudDocument): Promise<void>;
}

function createFirestoreAdapter(firestore: Firestore): CloudSyncAdapter {
  return {
    subscribe(roomCode, onData, onError) {
      const ref = doc(firestore, 'stanze', roomCode);
      return onSnapshot(
        ref,
        (snapshot) => {
          if (!snapshot.exists()) {
            onData(null, snapshot.metadata.hasPendingWrites);
            return;
          }
          onData(snapshot.data() as CloudDocument, snapshot.metadata.hasPendingWrites);
        },
        (err) => onError(err)
      );
    },
    async push(roomCode, payload) {
      const ref = doc(firestore, 'stanze', roomCode);
      await setDoc(ref, {
        ...payload,
        updatedAt: serverTimestamp(),
      });
    },
  };
}

export function normalizeSnapshot(snapshot: Partial<RoomSnapshot>): RoomSnapshot {
  const sortByKey = <T>(arr: T[] | undefined, key: keyof T): T[] =>
    [...(arr ?? [])].sort((a, b) => String(a[key]).localeCompare(String(b[key])));

  return {
    categories: sortByKey(snapshot.categories, 'id'),
    subFolders: sortByKey(snapshot.subFolders, 'id'),
    pantryItems: sortByKey(snapshot.pantryItems, 'id'),
    shoppingList: sortByKey(snapshot.shoppingList, 'id'),
    ingredients: sortByKey(snapshot.ingredients, 'id'),
    recipes: sortByKey(snapshot.recipes, 'id'),
    mealPlans: sortByKey(snapshot.mealPlans, 'date'),
  };
}

export function computeSnapshotHash(snapshot: RoomSnapshot): string {
  const normalized = normalizeSnapshot(snapshot);
  return JSON.stringify(normalized);
}

export async function exportLocalSnapshot(targetDb: DispensaSmartDB = db): Promise<RoomSnapshot> {
  const [categories, subFolders, pantryItems, shoppingList, ingredients, recipes, mealPlans] =
    await Promise.all([
      targetDb.categories.toArray(),
      targetDb.subFolders.toArray(),
      targetDb.pantryItems.toArray(),
      targetDb.shoppingList.toArray(),
      targetDb.ingredients.toArray(),
      targetDb.recipes.toArray(),
      targetDb.mealPlans.toArray(),
    ]);

  return normalizeSnapshot({
    categories,
    subFolders,
    pantryItems,
    shoppingList,
    ingredients,
    recipes,
    mealPlans,
  });
}

export async function applyRemoteSnapshot(
  targetDb: DispensaSmartDB,
  snapshot: RoomSnapshot
): Promise<void> {
  const clean = normalizeSnapshot(snapshot);
  await targetDb.transaction(
    'rw',
    [
      targetDb.categories,
      targetDb.subFolders,
      targetDb.pantryItems,
      targetDb.shoppingList,
      targetDb.ingredients,
      targetDb.recipes,
      targetDb.mealPlans,
    ],
    async () => {
      await Promise.all([
        targetDb.categories.clear(),
        targetDb.subFolders.clear(),
        targetDb.pantryItems.clear(),
        targetDb.shoppingList.clear(),
        targetDb.ingredients.clear(),
        targetDb.recipes.clear(),
        targetDb.mealPlans.clear(),
      ]);
      if (clean.categories.length) await targetDb.categories.bulkPut(clean.categories);
      if (clean.subFolders.length) await targetDb.subFolders.bulkPut(clean.subFolders);
      if (clean.pantryItems.length) await targetDb.pantryItems.bulkPut(clean.pantryItems);
      if (clean.shoppingList.length) await targetDb.shoppingList.bulkPut(clean.shoppingList);
      if (clean.ingredients.length) await targetDb.ingredients.bulkPut(clean.ingredients);
      if (clean.recipes.length) await targetDb.recipes.bulkPut(clean.recipes);
      if (clean.mealPlans.length) await targetDb.mealPlans.bulkPut(clean.mealPlans);
    }
  );
}

export class SyncEngine {
  private targetDb: DispensaSmartDB;
  private adapter: CloudSyncAdapter | null;
  private clientId: string;
  private roomCode: string | null = null;
  private unsubscribeCloud: (() => void) | null = null;
  private pushTimer: ReturnType<typeof setTimeout> | null = null;
  private isApplyingRemote = false;
  private lastSyncedHash = '';
  private status: SyncStatus = 'local-only';
  private listeners = new Set<(status: SyncStatus) => void>();
  private hooksAttached = false;

  constructor(
    targetDb: DispensaSmartDB = db,
    adapter: CloudSyncAdapter | null = null,
    clientId?: string
  ) {
    this.targetDb = targetDb;
    this.adapter = adapter;
    this.clientId =
      clientId ??
      (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `client-${Math.random().toString(36).slice(2, 10)}`);
  }

  getStatus(): SyncStatus {
    return this.status;
  }

  getClientId(): string {
    return this.clientId;
  }

  getIsApplyingRemote(): boolean {
    return this.isApplyingRemote;
  }

  onStatusChange(cb: (status: SyncStatus) => void): () => void {
    this.listeners.add(cb);
    cb(this.status);
    return () => {
      this.listeners.delete(cb);
    };
  }

  private setStatus(next: SyncStatus): void {
    if (this.status !== next) {
      this.status = next;
      for (const cb of this.listeners) cb(next);
    }
  }

  private attachDexieHooks(): void {
    if (this.hooksAttached) return;
    this.hooksAttached = true;

    const tables = [
      this.targetDb.categories,
      this.targetDb.subFolders,
      this.targetDb.pantryItems,
      this.targetDb.shoppingList,
      this.targetDb.ingredients,
      this.targetDb.recipes,
      this.targetDb.mealPlans,
    ];

    for (const table of tables) {
      table.hook('creating', () => {
        if (!this.isApplyingRemote) this.schedulePush();
      });
      table.hook('updating', () => {
        if (!this.isApplyingRemote) this.schedulePush();
      });
      table.hook('deleting', () => {
        if (!this.isApplyingRemote) this.schedulePush();
      });
    }
  }

  start(roomCode: string): void {
    this.stop();
    this.roomCode = roomCode;
    this.attachDexieHooks();

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      this.setStatus('offline');
    }

    if (!this.adapter) {
      const firestore = getFirebaseFirestore();
      if (firestore) {
        this.adapter = createFirestoreAdapter(firestore);
      }
    }

    if (!this.adapter) {
      this.setStatus(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'local-only');
      return;
    }

    this.setStatus('syncing');
    this.unsubscribeCloud = this.adapter.subscribe(
      roomCode,
      async (data, isPendingLocalWrite) => {
        // Anti-loop 1: Ignore local optimistic writes not yet committed
        if (isPendingLocalWrite) return;

        // If room does not exist yet on Firestore, seed it with local data
        if (!data) {
          await this.pushNow();
          return;
        }

        // Anti-loop 2: Ignore echo of our own client write
        if (data.updatedBy === this.clientId) {
          this.setStatus('synced');
          return;
        }

        const remoteSnapshot = normalizeSnapshot(data);
        const remoteHash = computeSnapshotHash(remoteSnapshot);

        // Anti-loop 3: Ignore identical payload hash
        if (remoteHash === this.lastSyncedHash) {
          this.setStatus('synced');
          return;
        }

        try {
          this.isApplyingRemote = true;
          await applyRemoteSnapshot(this.targetDb, remoteSnapshot);
          this.lastSyncedHash = remoteHash;
          this.setStatus('synced');
        } catch {
          this.setStatus('error');
        } finally {
          this.isApplyingRemote = false;
        }
      },
      () => {
        this.setStatus(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'error');
      }
    );
  }

  stop(): void {
    if (this.unsubscribeCloud) {
      this.unsubscribeCloud();
      this.unsubscribeCloud = null;
    }
    if (this.pushTimer) {
      clearTimeout(this.pushTimer);
      this.pushTimer = null;
    }
    this.roomCode = null;
  }

  schedulePush(delayMs = 450): void {
    if (this.isApplyingRemote || !this.roomCode || !this.adapter) return;
    if (this.pushTimer) clearTimeout(this.pushTimer);
    this.pushTimer = setTimeout(() => {
      void this.pushNow();
    }, delayMs);
  }

  async pushNow(): Promise<boolean> {
    if (this.isApplyingRemote || !this.roomCode) return false;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      this.setStatus('offline');
      return false;
    }
    if (!this.adapter) {
      this.setStatus('local-only');
      return false;
    }

    const snapshot = await exportLocalSnapshot(this.targetDb);
    const hash = computeSnapshotHash(snapshot);

    // Anti-loop 4: Do not push if local state matches last synced hash
    if (hash === this.lastSyncedHash) {
      this.setStatus('synced');
      return false;
    }

    try {
      this.setStatus('syncing');
      await this.adapter.push(this.roomCode, {
        ...snapshot,
        updatedBy: this.clientId,
      });
      this.lastSyncedHash = hash;
      this.setStatus('synced');
      return true;
    } catch {
      this.setStatus('error');
      return false;
    }
  }
}

export const syncEngine = new SyncEngine(db);
