import Dexie, { type Table } from 'dexie';
import type {
  Category,
  Ingredient,
  MealPlan,
  PantryItem,
  Recipe,
  ShoppingListItem,
  SubFolder,
} from '../types/models';

export class DispensaSmartDB extends Dexie {
  categories!: Table<Category, string>;
  subFolders!: Table<SubFolder, string>;
  pantryItems!: Table<PantryItem, string>;
  shoppingList!: Table<ShoppingListItem, string>;
  ingredients!: Table<Ingredient, string>;
  recipes!: Table<Recipe, string>;
  mealPlans!: Table<MealPlan, string>;

  constructor(name = 'DispensaSmartAppDB') {
    super(name);
    this.version(2).stores({
      categories: '&id, name',
      subFolders: '&id, categoryId, parentId, name',
      pantryItems: '&id, name, categoryId, subFolderId',
      shoppingList: '&id, pantryItemId, categoryId, status, source',
      ingredients: '&id, name, barcode, pantryItemId',
      recipes: '&id, name, category',
      mealPlans: '&date, confirmed',
    });
  }
}

export const db = new DispensaSmartDB();

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
