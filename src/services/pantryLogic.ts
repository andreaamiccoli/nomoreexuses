import { db, generateId, type DispensaSmartDB } from '../db/database';
import type {
  MealEntry,
  MealPlan,
  PantryItem,
  ShoppingItemSource,
  ShoppingListItem,
} from '../types/models';

function roundQty(value: number): number {
  return Math.round(value * 100) / 100;
}

async function upsertAutoShoppingItem(
  targetDb: DispensaSmartDB,
  item: PantryItem,
  newStock: number
): Promise<boolean> {
  if (!item.autoAdd || newStock > item.minThreshold) {
    return false;
  }

  const neededQty = Math.max(1, roundQty(item.fullStock - newStock));
  const existing = await targetDb.shoppingList
    .where('pantryItemId')
    .equals(item.id)
    .filter((row) => row.status === 'active')
    .first();

  if (existing) {
    if (existing.source === 'auto' && existing.quantity < neededQty) {
      await targetDb.shoppingList.update(existing.id, { quantity: neededQty });
    }
    return false;
  }

  const newRow: ShoppingListItem = {
    id: generateId(),
    pantryItemId: item.id,
    name: item.name,
    categoryId: item.categoryId,
    quantity: neededQty,
    unit: item.unit,
    status: 'active',
    source: 'auto',
  };
  await targetDb.shoppingList.add(newRow);
  return true;
}

export async function adjustPantryStock(
  itemId: string,
  delta: number,
  targetDb: DispensaSmartDB = db
): Promise<{ newStock: number; autoAdded: boolean } | null> {
  return targetDb.transaction('rw', [targetDb.pantryItems, targetDb.shoppingList], async () => {
    const item = await targetDb.pantryItems.get(itemId);
    if (!item) return null;

    const newStock = Math.max(0, roundQty(item.currentStock + delta));
    await targetDb.pantryItems.update(itemId, { currentStock: newStock });

    const autoAdded = await upsertAutoShoppingItem(targetDb, item, newStock);
    return { newStock, autoAdded };
  });
}

export async function addPantryItemToShoppingList(
  item: PantryItem,
  quantity = 1,
  source: ShoppingItemSource = 'manual',
  targetDb: DispensaSmartDB = db
): Promise<void> {
  await targetDb.transaction('rw', targetDb.shoppingList, async () => {
    const existing = await targetDb.shoppingList
      .where('pantryItemId')
      .equals(item.id)
      .filter((row) => row.status === 'active')
      .first();

    if (existing) {
      await targetDb.shoppingList.update(existing.id, {
        quantity: roundQty(existing.quantity + quantity),
      });
      return;
    }

    await targetDb.shoppingList.add({
      id: generateId(),
      pantryItemId: item.id,
      name: item.name,
      categoryId: item.categoryId,
      quantity: roundQty(quantity),
      unit: item.unit,
      status: 'active',
      source,
    });
  });
}

export async function addQuickShoppingItem(
  name: string,
  quantity: number,
  pantryMatch: PantryItem | null,
  source: ShoppingItemSource = 'manual',
  targetDb: DispensaSmartDB = db
): Promise<void> {
  const trimmed = name.trim();
  if (!trimmed) return;
  const qty = Math.max(1, roundQty(quantity));

  await targetDb.transaction('rw', targetDb.shoppingList, async () => {
    if (pantryMatch) {
      const existing = await targetDb.shoppingList
        .where('pantryItemId')
        .equals(pantryMatch.id)
        .filter((row) => row.status === 'active')
        .first();

      if (existing) {
        await targetDb.shoppingList.update(existing.id, {
          quantity: roundQty(existing.quantity + qty),
        });
        return;
      }
    }

    await targetDb.shoppingList.add({
      id: generateId(),
      pantryItemId: pantryMatch?.id ?? null,
      name: pantryMatch?.name ?? trimmed,
      categoryId: pantryMatch?.categoryId ?? null,
      quantity: qty,
      unit: pantryMatch?.unit ?? 'pz',
      status: 'active',
      source,
    });
  });
}

export interface ConfirmDayResult {
  confirmed: boolean;
  deductedCount: number;
  autoAddedCount: number;
}

export async function confirmDayMeals(
  date: string,
  targetDb: DispensaSmartDB = db
): Promise<ConfirmDayResult> {
  return targetDb.transaction(
    'rw',
    [targetDb.mealPlans, targetDb.pantryItems, targetDb.shoppingList],
    async () => {
      const plan = await targetDb.mealPlans.get(date);
      if (!plan || plan.confirmed) {
        return { confirmed: false, deductedCount: 0, autoAddedCount: 0 };
      }

      const allEntries: MealEntry[] = [
        ...plan.colazione,
        ...plan.pranzo,
        ...plan.spuntino,
        ...plan.cena,
      ];

      // Aggregate deductions per pantryItemId
      const deductions = new Map<string, number>();
      for (const entry of allEntries) {
        if (entry.pantryItemId && entry.quantity > 0) {
          deductions.set(
            entry.pantryItemId,
            (deductions.get(entry.pantryItemId) ?? 0) + entry.quantity
          );
        }
      }

      let deductedCount = 0;
      let autoAddedCount = 0;

      for (const [pantryItemId, totalUsed] of deductions.entries()) {
        const item = await targetDb.pantryItems.get(pantryItemId);
        if (!item) continue;

        const newStock = Math.max(0, roundQty(item.currentStock - totalUsed));
        await targetDb.pantryItems.update(pantryItemId, { currentStock: newStock });
        deductedCount += 1;

        const added = await upsertAutoShoppingItem(targetDb, item, newStock);
        if (added) autoAddedCount += 1;
      }

      const updatedPlan: MealPlan = { ...plan, confirmed: true };
      await targetDb.mealPlans.put(updatedPlan);

      return { confirmed: true, deductedCount, autoAddedCount };
    }
  );
}
