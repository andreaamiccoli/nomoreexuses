import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { BookOpen, PenLine, QrCode, Sparkles, X } from 'lucide-react';
import { db, generateId } from '../db/database';
import { estimateMealNutrition } from '../services/gemini';
import { lookupBarcodeProduct } from '../services/barcode';
import { BarcodeScannerModal } from './BarcodeScannerModal';
import type { MealEntry, MealSlotType, Recipe } from '../types/models';

interface AddMealModalProps {
  isOpen: boolean;
  slot: MealSlotType;
  onAdd: (entries: MealEntry[]) => void;
  onClose: () => void;
}

type TabMode = 'manual' | 'recipe' | 'ai' | 'barcode';

const SLOT_LABELS: Record<MealSlotType, string> = {
  colazione: 'Colazione',
  pranzo: 'Pranzo',
  spuntino: 'Spuntino',
  cena: 'Cena',
};

export function AddMealModal({ isOpen, slot, onAdd, onClose }: AddMealModalProps) {
  const [tab, setTab] = useState<TabMode>('manual');
  const pantryItems = useLiveQuery(() => db.pantryItems.orderBy('name').toArray(), [], []) ?? [];
  const recipes = useLiveQuery(() => db.recipes.orderBy('name').toArray(), [], []) ?? [];

  // Manual state
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState(100);
  const [unit, setUnit] = useState('g');
  const [kcal, setKcal] = useState(0);
  const [protein, setProtein] = useState(0);
  const [carbs, setCarbs] = useState(0);
  const [fat, setFat] = useState(0);
  const [pantryItemId, setPantryItemId] = useState<string>('');

  // AI state
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');

  // Barcode state
  const [scannerOpen, setScannerOpen] = useState(false);
  const [barcodeLoading, setBarcodeLoading] = useState(false);
  const [barcodeError, setBarcodeError] = useState('');

  if (!isOpen) return null;

  const handleSelectPantryItem = (id: string) => {
    setPantryItemId(id);
    const found = pantryItems.find((p) => p.id === id);
    if (found) {
      setName(found.name);
      setUnit(found.unit);
      if (found.unit === 'pz' || found.unit === 'L') {
        setQuantity(1);
      }
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onAdd([
      {
        id: generateId(),
        name: name.trim(),
        quantity: Number(quantity) || 1,
        unit: unit.trim() || 'pz',
        kcal: Number(kcal) || 0,
        protein: Number(protein) || 0,
        carbs: Number(carbs) || 0,
        fat: Number(fat) || 0,
        pantryItemId: pantryItemId || null,
        source: 'manual',
      },
    ]);
    onClose();
  };

  const handleAddRecipe = (recipe: Recipe) => {
    const entries: MealEntry[] = recipe.items.map((item) => ({
      id: generateId(),
      name: item.name,
      quantity: item.quantity,
      unit: item.unit,
      kcal: item.kcal,
      protein: item.protein,
      carbs: item.carbs,
      fat: item.fat,
      pantryItemId: item.pantryItemId ?? null,
      recipeId: recipe.id,
      source: 'recipe',
    }));
    if (entries.length === 0) {
      entries.push({
        id: generateId(),
        name: recipe.name,
        quantity: 1,
        unit: 'porzione',
        kcal: recipe.totals.kcal,
        protein: recipe.totals.protein,
        carbs: recipe.totals.carbs,
        fat: recipe.totals.fat,
        pantryItemId: null,
        recipeId: recipe.id,
        source: 'recipe',
      });
    }
    onAdd(entries);
    onClose();
  };

  const handleAiEstimate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiPrompt.trim()) return;
    setAiLoading(true);
    setAiError('');
    try {
      const est = await estimateMealNutrition(aiPrompt);
      onAdd([
        {
          id: generateId(),
          name: est.name,
          quantity: est.quantity,
          unit: est.unit,
          kcal: est.kcal,
          protein: est.protein,
          carbs: est.carbs,
          fat: est.fat,
          pantryItemId: null,
          source: 'ai',
        },
      ]);
      onClose();
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Errore nella stima AI.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleBarcodeDetected = async (code: string) => {
    setScannerOpen(false);
    setBarcodeLoading(true);
    setBarcodeError('');
    try {
      const product = await lookupBarcodeProduct(code);
      if (!product) {
        setBarcodeError(`Nessun prodotto trovato per il codice ${code}.`);
        return;
      }
      setName(product.name);
      setUnit(product.unit);
      setQuantity(product.unit === 'g' ? 100 : 1);
      setKcal(product.kcal);
      setProtein(product.protein);
      setCarbs(product.carbs);
      setFat(product.fat);
      setPantryItemId(product.pantryItemId ?? '');
      setTab('manual');
    } finally {
      setBarcodeLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-zinc-800 bg-zinc-900 p-5 shadow-2xl sm:rounded-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-white">
            Aggiungi a {SLOT_LABELS[slot]}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Source Tabs */}
        <div className="mb-4 grid grid-cols-4 gap-1.5 rounded-xl bg-zinc-950 p-1">
          {(
            [
              { id: 'manual', label: 'Manuale', icon: PenLine },
              { id: 'recipe', label: 'Ricette', icon: BookOpen },
              { id: 'ai', label: 'Stima AI', icon: Sparkles },
              { id: 'barcode', label: 'Barcode', icon: QrCode },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`flex flex-col items-center gap-1 rounded-lg py-2 text-xs font-medium transition ${
                tab === id ? 'bg-zinc-800 text-white' : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {tab === 'manual' && (
          <form onSubmit={handleManualSubmit} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs text-zinc-400">Collega a Dispensa (opzionale)</label>
              <select
                value={pantryItemId}
                onChange={(e) => handleSelectPantryItem(e.target.value)}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-white focus:border-white focus:outline-none"
              >
                <option value="">-- Nessun collegamento --</option>
                {pantryItems.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.currentStock} {p.unit})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs text-zinc-400">Nome alimento</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Es. Pasta Integrale"
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-white focus:border-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-zinc-400">Quantità</label>
                <input
                  type="number"
                  step="any"
                  min="0.1"
                  required
                  value={quantity}
                  onChange={(e) => setQuantity(Number(e.target.value))}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-white focus:border-white focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-zinc-400">Unità</label>
                <input
                  type="text"
                  required
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-white focus:border-white focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2">
              <div>
                <label className="mb-1 block text-[11px] text-zinc-400">Kcal</label>
                <input
                  type="number"
                  value={kcal}
                  onChange={(e) => setKcal(Number(e.target.value))}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-zinc-400">Prot (g)</label>
                <input
                  type="number"
                  value={protein}
                  onChange={(e) => setProtein(Number(e.target.value))}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-zinc-400">Carb (g)</label>
                <input
                  type="number"
                  value={carbs}
                  onChange={(e) => setCarbs(Number(e.target.value))}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-zinc-400">Grassi (g)</label>
                <input
                  type="number"
                  value={fat}
                  onChange={(e) => setFat(Number(e.target.value))}
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-sm text-white"
                />
              </div>
            </div>

            <button
              type="submit"
              className="mt-2 w-full rounded-xl bg-white py-3 text-sm font-semibold text-zinc-950 hover:bg-zinc-200"
            >
              Aggiungi al Pasto
            </button>
          </form>
        )}

        {tab === 'recipe' && (
          <div className="space-y-2.5">
            {recipes.length === 0 ? (
              <p className="rounded-xl border border-zinc-800 bg-zinc-950 p-4 text-center text-sm text-zinc-500">
                Nessuna ricetta salvata. Carica i dati demo dalle Impostazioni per vederne alcune.
              </p>
            ) : (
              recipes.map((recipe) => (
                <button
                  key={recipe.id}
                  type="button"
                  onClick={() => handleAddRecipe(recipe)}
                  className="flex w-full items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950 p-3.5 text-left transition hover:border-zinc-600"
                >
                  <div>
                    <div className="font-medium text-white">{recipe.name}</div>
                    <div className="text-xs text-zinc-400">
                      {recipe.items.length} ingredienti · {recipe.totals.kcal} kcal · P {recipe.totals.protein}g
                    </div>
                  </div>
                  <span className="rounded-lg bg-zinc-800 px-2.5 py-1 text-xs font-medium text-white">
                    + Usa
                  </span>
                </button>
              ))
            )}
          </div>
        )}

        {tab === 'ai' && (
          <form onSubmit={handleAiEstimate} className="space-y-3">
            <p className="text-xs text-zinc-400">
              Descrivi il pasto (es. &ldquo;150g riso basmati con 120g salmone e zucchine&rdquo;). Gemini calcolerà calorie e macro con cache locale.
            </p>
            <textarea
              rows={3}
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder="Descrivi cosa hai mangiato o pianificato..."
              className="w-full rounded-xl border border-zinc-700 bg-zinc-950 p-3 text-sm text-white placeholder-zinc-500 focus:border-white focus:outline-none"
            />
            {aiError && <p className="text-xs text-rose-400">{aiError}</p>}
            <button
              type="submit"
              disabled={aiLoading}
              className="w-full rounded-xl bg-white py-3 text-sm font-semibold text-zinc-950 hover:bg-zinc-200 disabled:opacity-50"
            >
              {aiLoading ? 'Stima in corso...' : 'Stima con Gemini AI'}
            </button>
          </form>
        )}

        {tab === 'barcode' && (
          <div className="space-y-3 text-center">
            <p className="text-xs text-zinc-400">
              Scansiona il codice a barre di un prodotto per importare automaticamente nome e valori nutrizionali.
            </p>
            {barcodeError && <p className="text-xs text-rose-400">{barcodeError}</p>}
            <button
              type="button"
              onClick={() => setScannerOpen(true)}
              disabled={barcodeLoading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-white py-3 text-sm font-semibold text-zinc-950 hover:bg-zinc-200"
            >
              <QrCode className="h-4 w-4" />
              {barcodeLoading ? 'Ricerca prodotto...' : 'Apri Scanner Barcode'}
            </button>
          </div>
        )}
      </div>

      <BarcodeScannerModal
        isOpen={scannerOpen}
        onDetected={handleBarcodeDetected}
        onClose={() => setScannerOpen(false)}
      />
    </div>
  );
}
