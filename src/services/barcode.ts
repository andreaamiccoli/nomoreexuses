import { db } from '../db/database';
import type { Ingredient } from '../types/models';

export interface BarcodeLookupResult {
  name: string;
  barcode: string;
  unit: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  pantryItemId: string | null;
  fromLocal: boolean;
}

export async function lookupBarcodeProduct(barcode: string): Promise<BarcodeLookupResult | null> {
  const cleanCode = barcode.trim();
  if (!cleanCode) return null;

  const local: Ingredient | undefined = await db.ingredients
    .where('barcode')
    .equals(cleanCode)
    .first();

  if (local) {
    return {
      name: local.name,
      barcode: cleanCode,
      unit: local.unit,
      kcal: local.kcal,
      protein: local.protein,
      carbs: local.carbs,
      fat: local.fat,
      pantryItemId: local.pantryItemId,
      fromLocal: true,
    };
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return null;
  }

  try {
    const res = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(cleanCode)}.json`
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      status?: number;
      product?: {
        product_name?: string;
        product_name_it?: string;
        nutriments?: Record<string, number>;
      };
    };

    if (json.status !== 1 || !json.product) return null;

    const p = json.product;
    const nutr = p.nutriments ?? {};
    const name = p.product_name_it || p.product_name || `Prodotto ${cleanCode}`;

    return {
      name,
      barcode: cleanCode,
      unit: 'g',
      kcal: Math.round(nutr['energy-kcal_100g'] ?? nutr['energy-kcal'] ?? 0),
      protein: Math.round(nutr['proteins_100g'] ?? 0),
      carbs: Math.round(nutr['carbohydrates_100g'] ?? 0),
      fat: Math.round(nutr['fat_100g'] ?? 0),
      pantryItemId: null,
      fromLocal: false,
    };
  } catch {
    return null;
  }
}
