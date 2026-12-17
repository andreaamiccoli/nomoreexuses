import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DispensaSmartDB } from '../db/database';
import { seedInitialData } from '../db/seed';
import {
  adjustPantryStock,
  addQuickShoppingItem,
  confirmDayMeals,
} from '../services/pantryLogic';

describe('Pantry & MealPlan Dexie Transactions (Offline)', () => {
  let testDb: DispensaSmartDB;

  beforeEach(async () => {
    testDb = new DispensaSmartDB(`test-db-${Math.random().toString(36).slice(2)}`);
    await seedInitialData(testDb);
  });

  afterEach(async () => {
    await testDb.delete();
  });

  it('auto-adds item to shoppingList when stock drops to or below minThreshold', async () => {
    // pan-uova starts at 6 / 12, minThreshold: 4, autoAdd: true
    const res1 = await adjustPantryStock('pan-uova', -1, testDb);
    expect(res1).toEqual({ newStock: 5, autoAdded: false });

    const res2 = await adjustPantryStock('pan-uova', -1, testDb);
    expect(res2).toEqual({ newStock: 4, autoAdded: true });

    const shopRow = await testDb.shoppingList
      .where('pantryItemId')
      .equals('pan-uova')
      .first();

    expect(shopRow).toBeDefined();
    expect(shopRow?.source).toBe('auto');
    expect(shopRow?.status).toBe('active');
    expect(shopRow?.quantity).toBe(8); // fullStock (12) - currentStock (4)
  });

  it('confirmDayMeals deducts planned meals from pantry, triggers auto-add, and is idempotent', async () => {
    const plans = await testDb.mealPlans.toArray();
    expect(plans.length).toBe(1);
    const today = plans[0].date;

    // Before: pan-yogurt is 2 (minThreshold: 2), pan-pollo is 600 (minThreshold: 300)
    const result = await confirmDayMeals(today, testDb);
    expect(result.confirmed).toBe(true);
    expect(result.deductedCount).toBeGreaterThanOrEqual(4);

    const yogurt = await testDb.pantryItems.get('pan-yogurt');
    expect(yogurt?.currentStock).toBe(1); // 2 - 1

    const pollo = await testDb.pantryItems.get('pan-pollo');
    expect(pollo?.currentStock).toBe(450); // 600 - 150

    const yogurtShop = await testDb.shoppingList
      .where('pantryItemId')
      .equals('pan-yogurt')
      .first();
    expect(yogurtShop).toBeDefined();
    expect(yogurtShop?.source).toBe('auto');

    // Second call must be a no-op
    const secondResult = await confirmDayMeals(today, testDb);
    expect(secondResult).toEqual({ confirmed: false, deductedCount: 0, autoAddedCount: 0 });
  });

  it('addQuickShoppingItem merges with existing active item when matched to pantry', async () => {
    const mele = await testDb.pantryItems.get('pan-mele');
    expect(mele).toBeDefined();

    await addQuickShoppingItem('Mele Fuji', 2, mele!, 'manual', testDb);
    await addQuickShoppingItem('Mele Fuji', 3, mele!, 'manual', testDb);

    const rows = await testDb.shoppingList
      .where('pantryItemId')
      .equals('pan-mele')
      .toArray();
    expect(rows.length).toBe(1);
    expect(rows[0].quantity).toBe(5);
  });
});
