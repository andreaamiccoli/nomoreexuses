import { db } from './database';
import type {
  Category,
  Ingredient,
  MealPlan,
  PantryItem,
  Recipe,
  ShoppingListItem,
  SubFolder,
} from '../types/models';

function formatDateYMD(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export async function seedInitialData(targetDb = db): Promise<void> {
  const categories: Category[] = [
    { id: 'cat-frigo', name: 'Frigo & Latticini', color: '#38bdf8' },
    { id: 'cat-dispensa', name: 'Dispensa Secca', color: '#f59e0b' },
    { id: 'cat-freschi', name: 'Frutta & Verdura', color: '#22c55e' },
    { id: 'cat-proteine', name: 'Carne, Pesce & Uova', color: '#ef4444' },
  ];

  const subFolders: SubFolder[] = [
    { id: 'sub-pasta', categoryId: 'cat-dispensa', parentId: null, name: 'Pasta & Cereali' },
    { id: 'sub-colazione', categoryId: 'cat-dispensa', parentId: null, name: 'Colazione' },
    { id: 'sub-formaggi', categoryId: 'cat-frigo', parentId: null, name: 'Formaggi & Yogurt' },
  ];

  const pantryItems: PantryItem[] = [
    {
      id: 'pan-latte',
      name: 'Latte Scremato',
      categoryId: 'cat-frigo',
      subFolderId: null,
      currentStock: 1,
      fullStock: 4,
      minThreshold: 1,
      autoAdd: true,
      unit: 'L',
    },
    {
      id: 'pan-yogurt',
      name: 'Yogurt Greco 0%',
      categoryId: 'cat-frigo',
      subFolderId: 'sub-formaggi',
      currentStock: 2,
      fullStock: 6,
      minThreshold: 2,
      autoAdd: true,
      unit: 'pz',
    },
    {
      id: 'pan-avena',
      name: 'Fiocchi d\'Avena',
      categoryId: 'cat-dispensa',
      subFolderId: 'sub-colazione',
      currentStock: 500,
      fullStock: 1000,
      minThreshold: 200,
      autoAdd: true,
      unit: 'g',
    },
    {
      id: 'pan-pasta',
      name: 'Pasta Integrale',
      categoryId: 'cat-dispensa',
      subFolderId: 'sub-pasta',
      currentStock: 400,
      fullStock: 1500,
      minThreshold: 500,
      autoAdd: true,
      unit: 'g',
    },
    {
      id: 'pan-pollo',
      name: 'Petto di Pollo',
      categoryId: 'cat-proteine',
      subFolderId: null,
      currentStock: 600,
      fullStock: 1000,
      minThreshold: 300,
      autoAdd: true,
      unit: 'g',
    },
    {
      id: 'pan-uova',
      name: 'Uova Bio',
      categoryId: 'cat-proteine',
      subFolderId: null,
      currentStock: 6,
      fullStock: 12,
      minThreshold: 4,
      autoAdd: true,
      unit: 'pz',
    },
    {
      id: 'pan-mele',
      name: 'Mele Fuji',
      categoryId: 'cat-freschi',
      subFolderId: null,
      currentStock: 4,
      fullStock: 8,
      minThreshold: 2,
      autoAdd: true,
      unit: 'pz',
    },
  ];

  const shoppingList: ShoppingListItem[] = [
    {
      id: 'shop-1',
      pantryItemId: 'pan-pasta',
      name: 'Pasta Integrale',
      categoryId: 'cat-dispensa',
      quantity: 1100,
      unit: 'g',
      status: 'active',
      source: 'auto',
    },
    {
      id: 'shop-2',
      pantryItemId: 'pan-latte',
      name: 'Latte Scremato',
      categoryId: 'cat-frigo',
      quantity: 3,
      unit: 'L',
      status: 'active',
      source: 'auto',
    },
  ];

  const ingredients: Ingredient[] = [
    {
      id: 'ing-avena',
      name: 'Fiocchi d\'Avena',
      barcode: '8001234567890',
      unit: 'g',
      kcal: 370,
      protein: 13,
      carbs: 60,
      fat: 7,
      pantryItemId: 'pan-avena',
    },
    {
      id: 'ing-pollo',
      name: 'Petto di Pollo',
      barcode: '8009876543210',
      unit: 'g',
      kcal: 110,
      protein: 23,
      carbs: 0,
      fat: 1.5,
      pantryItemId: 'pan-pollo',
    },
    {
      id: 'ing-pasta',
      name: 'Pasta Integrale',
      barcode: '8076809513753',
      unit: 'g',
      kcal: 350,
      protein: 13,
      carbs: 66,
      fat: 2.5,
      pantryItemId: 'pan-pasta',
    },
  ];

  const recipes: Recipe[] = [
    {
      id: 'rec-porridge',
      name: 'Porridge Proteico',
      category: 'Colazione',
      servings: 1,
      image: null,
      items: [
        {
          ingredientId: 'ing-avena',
          pantryItemId: 'pan-avena',
          name: 'Fiocchi d\'Avena',
          quantity: 60,
          unit: 'g',
          kcal: 222,
          protein: 8,
          carbs: 36,
          fat: 4,
        },
        {
          pantryItemId: 'pan-yogurt',
          name: 'Yogurt Greco 0%',
          quantity: 1,
          unit: 'pz',
          kcal: 90,
          protein: 15,
          carbs: 5,
          fat: 0,
        },
      ],
      totals: { kcal: 312, protein: 23, carbs: 41, fat: 4 },
      notes: 'Cuocere avena con acqua e aggiungere yogurt greco.',
    },
    {
      id: 'rec-pasta-pollo',
      name: 'Pasta Integrale e Pollo',
      category: 'Pranzo',
      servings: 1,
      image: null,
      items: [
        {
          ingredientId: 'ing-pasta',
          pantryItemId: 'pan-pasta',
          name: 'Pasta Integrale',
          quantity: 90,
          unit: 'g',
          kcal: 315,
          protein: 12,
          carbs: 59,
          fat: 2,
        },
        {
          ingredientId: 'ing-pollo',
          pantryItemId: 'pan-pollo',
          name: 'Petto di Pollo',
          quantity: 150,
          unit: 'g',
          kcal: 165,
          protein: 34,
          carbs: 0,
          fat: 2,
        },
      ],
      totals: { kcal: 480, protein: 46, carbs: 59, fat: 4 },
      notes: 'Piatto bilanciato ad alto contenuto proteico.',
    },
  ];

  const today = formatDateYMD(new Date());
  const mealPlans: MealPlan[] = [
    {
      date: today,
      confirmed: false,
      colazione: [
        {
          id: 'meal-1',
          name: 'Porridge con Avena',
          quantity: 60,
          unit: 'g',
          kcal: 222,
          protein: 8,
          carbs: 36,
          fat: 4,
          pantryItemId: 'pan-avena',
          source: 'recipe',
        },
        {
          id: 'meal-2',
          name: 'Yogurt Greco 0%',
          quantity: 1,
          unit: 'pz',
          kcal: 90,
          protein: 15,
          carbs: 5,
          fat: 0,
          pantryItemId: 'pan-yogurt',
          source: 'recipe',
        },
      ],
      pranzo: [
        {
          id: 'meal-3',
          name: 'Pasta Integrale',
          quantity: 90,
          unit: 'g',
          kcal: 315,
          protein: 12,
          carbs: 59,
          fat: 2,
          pantryItemId: 'pan-pasta',
          source: 'recipe',
        },
        {
          id: 'meal-4',
          name: 'Petto di Pollo',
          quantity: 150,
          unit: 'g',
          kcal: 165,
          protein: 34,
          carbs: 0,
          fat: 2,
          pantryItemId: 'pan-pollo',
          source: 'recipe',
        },
      ],
      spuntino: [
        {
          id: 'meal-5',
          name: 'Mele Fuji',
          quantity: 1,
          unit: 'pz',
          kcal: 85,
          protein: 0,
          carbs: 22,
          fat: 0,
          pantryItemId: 'pan-mele',
          source: 'manual',
        },
      ],
      cena: [
        {
          id: 'meal-6',
          name: 'Uova Bio (Omelette)',
          quantity: 2,
          unit: 'pz',
          kcal: 140,
          protein: 12,
          carbs: 1,
          fat: 10,
          pantryItemId: 'pan-uova',
          source: 'manual',
        },
      ],
    },
  ];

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
      await targetDb.categories.bulkPut(categories);
      await targetDb.subFolders.bulkPut(subFolders);
      await targetDb.pantryItems.bulkPut(pantryItems);
      await targetDb.shoppingList.bulkPut(shoppingList);
      await targetDb.ingredients.bulkPut(ingredients);
      await targetDb.recipes.bulkPut(recipes);
      await targetDb.mealPlans.bulkPut(mealPlans);
    }
  );
}
