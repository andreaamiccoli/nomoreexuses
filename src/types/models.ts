export interface Category {
  id: string;
  name: string;
  color: string; // Hex color e.g. #22c55e
}

export interface SubFolder {
  id: string;
  categoryId: string;
  parentId: string | null;
  name: string;
}

export interface PantryItem {
  id: string;
  name: string;
  categoryId: string;
  subFolderId: string | null;
  currentStock: number;
  fullStock: number;
  minThreshold: number;
  autoAdd: boolean;
  unit: string;
}

export type ShoppingItemStatus = 'active' | 'completed';
export type ShoppingItemSource = 'manual' | 'auto' | 'ai';

export interface ShoppingListItem {
  id: string;
  pantryItemId: string | null;
  name: string;
  categoryId: string | null;
  quantity: number;
  unit: string;
  status: ShoppingItemStatus;
  source: ShoppingItemSource;
}

export interface Ingredient {
  id: string;
  name: string;
  barcode: string | null;
  unit: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  pantryItemId: string | null;
}

export interface RecipeItem {
  ingredientId?: string | null;
  pantryItemId?: string | null;
  name: string;
  quantity: number;
  unit: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface MacroTotals {
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface Recipe {
  id: string;
  name: string;
  category: string;
  servings: number;
  image: string | null; // Base64
  items: RecipeItem[];
  totals: MacroTotals;
  notes: string;
}

export type MealSlotType = 'colazione' | 'pranzo' | 'spuntino' | 'cena';
export type MealEntrySource = 'manual' | 'recipe' | 'ai' | 'barcode';

export interface MealEntry {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
  pantryItemId: string | null;
  recipeId?: string | null;
  source: MealEntrySource;
}

export interface MealPlan {
  date: string; // YYYY-MM-DD
  confirmed: boolean;
  colazione: MealEntry[];
  pranzo: MealEntry[];
  spuntino: MealEntry[];
  cena: MealEntry[];
}

export interface RoomSnapshot {
  categories: Category[];
  subFolders: SubFolder[];
  pantryItems: PantryItem[];
  shoppingList: ShoppingListItem[];
  ingredients: Ingredient[];
  recipes: Recipe[];
  mealPlans: MealPlan[];
}
