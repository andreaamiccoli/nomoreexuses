import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DispensaSmartDB } from '../db/database';
import {
  SyncEngine,
  type CloudDocument,
  type CloudSyncAdapter,
} from '../services/sync';

describe('SyncEngine Anti-Loop Logic', () => {
  let testDb: DispensaSmartDB;
  let onDataCb: ((data: CloudDocument | null, isPending: boolean) => void) | null = null;
  let pushSpy: ReturnType<typeof vi.fn>;
  let engine: SyncEngine;

  beforeEach(() => {
    testDb = new DispensaSmartDB(`sync-test-${Math.random().toString(36).slice(2)}`);
    pushSpy = vi.fn().mockResolvedValue(undefined);
    const mockAdapter: CloudSyncAdapter = {
      subscribe: (_room, onData) => {
        onDataCb = onData;
        return () => {
          onDataCb = null;
        };
      },
      push: pushSpy as unknown as CloudSyncAdapter['push'],
    };
    engine = new SyncEngine(testDb, mockAdapter, 'client-local-1');
    engine.start('CASA-TEST');
  });

  afterEach(async () => {
    engine.stop();
    await testDb.delete();
  });

  it('ignores snapshots with pending local writes or matching clientId', async () => {
    expect(onDataCb).not.toBeNull();

    await onDataCb!(
      {
        categories: [{ id: 'c1', name: 'Ignored Pending', color: '#fff' }],
        subFolders: [],
        pantryItems: [],
        shoppingList: [],
        ingredients: [],
        recipes: [],
        mealPlans: [],
        updatedBy: 'other-client',
      },
      true
    );
    expect(await testDb.categories.count()).toBe(0);

    await onDataCb!(
      {
        categories: [{ id: 'c2', name: 'Echo Own Client', color: '#fff' }],
        subFolders: [],
        pantryItems: [],
        shoppingList: [],
        ingredients: [],
        recipes: [],
        mealPlans: [],
        updatedBy: 'client-local-1',
      },
      false
    );
    expect(await testDb.categories.count()).toBe(0);
    expect(pushSpy).not.toHaveBeenCalled();
  });

  it('applies remote snapshot without echoing a push back to Firestore', async () => {
    await onDataCb!(
      {
        categories: [{ id: 'cat-remote', name: 'Remota', color: '#22c55e' }],
        subFolders: [],
        pantryItems: [],
        shoppingList: [],
        ingredients: [],
        recipes: [],
        mealPlans: [],
        updatedBy: 'client-remote-2',
      },
      false
    );

    const cats = await testDb.categories.toArray();
    expect(cats).toHaveLength(1);
    expect(cats[0].name).toBe('Remota');

    // Wait past debounce window to ensure no echo push happens
    await new Promise((r) => setTimeout(r, 550));
    expect(pushSpy).not.toHaveBeenCalled();

    // Calling pushNow when hash matches lastSyncedHash must also skip
    const pushed = await engine.pushNow();
    expect(pushed).toBe(false);
    expect(pushSpy).not.toHaveBeenCalled();
  });

  it('pushes local changes once and suppresses duplicate push for identical state', async () => {
    await testDb.categories.add({ id: 'cat-local', name: 'Locale', color: '#38bdf8' });

    const firstPush = await engine.pushNow();
    expect(firstPush).toBe(true);
    expect(pushSpy).toHaveBeenCalledTimes(1);

    const secondPush = await engine.pushNow();
    expect(secondPush).toBe(false);
    expect(pushSpy).toHaveBeenCalledTimes(1);
  });
});
