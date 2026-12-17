import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Check, ChevronDown, ChevronUp, Plus, Sparkles, Trash2 } from 'lucide-react';
import { db } from '../db/database';
import { addQuickShoppingItem } from '../services/pantryLogic';
import { AIShoppingModal } from '../components/AIShoppingModal';
import type { PantryItem, ShoppingListItem } from '../types/models';

export function ShoppingListView() {
  const categories = useLiveQuery(() => db.categories.toArray(), [], []) ?? [];
  const pantryItems = useLiveQuery(() => db.pantryItems.toArray(), [], []) ?? [];
  const allShopping = useLiveQuery(() => db.shoppingList.toArray(), [], []) ?? [];

  const [quickQty, setQuickQty] = useState(1);
  const [quickName, setQuickName] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [completedOpen, setCompletedOpen] = useState(false);
  const [aiModalOpen, setAiModalOpen] = useState(false);

  const activeItems = useMemo(
    () => allShopping.filter((item) => item.status === 'active'),
    [allShopping]
  );

  const completedItems = useMemo(
    () => allShopping.filter((item) => item.status === 'completed'),
    [allShopping]
  );

  const suggestions = useMemo(() => {
    const q = quickName.trim().toLowerCase();
    if (!q) return [];
    return pantryItems
      .filter((p) => p.name.toLowerCase().includes(q))
      .slice(0, 5);
  }, [quickName, pantryItems]);

  const groupedActive = useMemo(() => {
    const groups = new Map<
      string,
      { label: string; color: string; items: ShoppingListItem[] }
    >();

    for (const item of activeItems) {
      const cat = categories.find((c) => c.id === item.categoryId);
      const key = cat?.id ?? 'uncategorized';
      if (!groups.has(key)) {
        groups.set(key, {
          label: cat?.name ?? 'Altro',
          color: cat?.color ?? '#71717a',
          items: [],
        });
      }
      groups.get(key)!.items.push(item);
    }

    return Array.from(groups.entries());
  }, [activeItems, categories]);

  const handleQuickAdd = async (e: React.FormEvent, selectedPantry?: PantryItem) => {
    e.preventDefault();
    const targetName = selectedPantry ? selectedPantry.name : quickName;
    if (!targetName.trim()) return;

    const match =
      selectedPantry ??
      pantryItems.find((p) => p.name.toLowerCase() === targetName.trim().toLowerCase()) ??
      null;

    await addQuickShoppingItem(targetName, quickQty, match, 'manual');
    setQuickName('');
    setQuickQty(1);
    setShowSuggestions(false);
  };

  const toggleStatus = async (item: ShoppingListItem) => {
    const nextStatus = item.status === 'active' ? 'completed' : 'active';
    await db.shoppingList.update(item.id, { status: nextStatus });
  };

  const incrementQuantity = async (item: ShoppingListItem) => {
    await db.shoppingList.update(item.id, {
      quantity: Math.round((item.quantity + 1) * 100) / 100,
    });
  };

  const deleteItem = async (id: string) => {
    await db.shoppingList.delete(id);
  };

  const clearCompleted = async () => {
    const ids = completedItems.map((i) => i.id);
    if (ids.length > 0) {
      await db.shoppingList.bulkDelete(ids);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold text-white">Lista della Spesa</h2>
        <button
          type="button"
          onClick={() => setAiModalOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
        >
          <Sparkles className="h-4 w-4" />
          AI
        </button>
      </div>

      {/* QuickAddInput */}
      <div className="relative">
        <form
          onSubmit={(e) => handleQuickAdd(e)}
          className="flex items-center gap-2 rounded-2xl border border-zinc-800 bg-zinc-900 p-2"
        >
          <input
            type="number"
            min="1"
            step="any"
            value={quickQty}
            onChange={(e) => setQuickQty(Math.max(1, Number(e.target.value)))}
            aria-label="Quantità"
            className="w-16 rounded-xl border border-zinc-700 bg-zinc-950 px-2 py-2.5 text-center text-sm font-semibold text-white focus:border-white focus:outline-none"
          />
          <input
            type="text"
            value={quickName}
            onChange={(e) => {
              setQuickName(e.target.value);
              setShowSuggestions(true);
            }}
            onFocus={() => setShowSuggestions(true)}
            placeholder="Aggiungi prodotto (es. Latte)..."
            className="min-w-0 flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-white placeholder-zinc-500 focus:border-white focus:outline-none"
          />
          <button
            type="submit"
            aria-label="Aggiungi alla lista"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-zinc-950 hover:bg-zinc-200"
          >
            <Plus className="h-5 w-5" />
          </button>
        </form>

        {showSuggestions && suggestions.length > 0 && (
          <ul className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-xl border border-zinc-700 bg-zinc-900 shadow-xl">
            {suggestions.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={(e) => handleQuickAdd(e, p)}
                  className="flex w-full items-center justify-between px-4 py-2.5 text-left text-sm text-white hover:bg-zinc-800"
                >
                  <span>{p.name}</span>
                  <span className="text-xs text-zinc-400">
                    Dispensa: {p.currentStock} {p.unit}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Sezione Da Comprare */}
      <div className="space-y-3">
        {groupedActive.length === 0 ? (
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6 text-center text-sm text-zinc-500">
            Nessun articolo da comprare!
          </div>
        ) : (
          groupedActive.map(([groupKey, group]) => (
            <section
              key={groupKey}
              className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900"
              style={{
                borderLeftWidth: '4px',
                borderLeftColor: group.color,
                boxShadow: `inset 2px 0 10px -6px ${group.color}`,
              }}
            >
              <div className="flex items-center gap-2 border-b border-zinc-800/80 px-4 py-2.5">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{
                    backgroundColor: group.color,
                    boxShadow: `0 0 8px ${group.color}`,
                  }}
                />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-300">
                  {group.label}
                </h3>
              </div>

              <ul className="divide-y divide-zinc-800/70">
                {group.items.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-2 px-3 py-2.5"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <button
                        type="button"
                        onClick={() => toggleStatus(item)}
                        aria-label={`Segna ${item.name} come completato`}
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-zinc-700 bg-zinc-950 text-zinc-400 transition hover:border-white hover:text-white"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-medium text-white">
                            {item.quantity} {item.unit} x {item.name}
                          </span>
                          {item.source === 'auto' && (
                            <span className="rounded-md border border-sky-500/40 bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-sky-300">
                              auto
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => incrementQuantity(item)}
                        className="rounded-xl border border-zinc-700 bg-zinc-800 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-zinc-700"
                      >
                        +1
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteItem(item.id)}
                        aria-label={`Elimina ${item.name}`}
                        className="rounded-xl p-2 text-zinc-500 hover:bg-zinc-800 hover:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          ))
        )}
      </div>

      {/* Sezione Completati */}
      {completedItems.length > 0 && (
        <section className="rounded-2xl border border-zinc-800 bg-zinc-900">
          <div className="flex items-center justify-between px-4 py-3">
            <button
              type="button"
              onClick={() => setCompletedOpen((o) => !o)}
              className="flex items-center gap-2 text-sm font-semibold text-zinc-300"
            >
              {completedOpen ? (
                <ChevronUp className="h-4 w-4" />
              ) : (
                <ChevronDown className="h-4 w-4" />
              )}
              <span>Completati ({completedItems.length})</span>
            </button>
            <button
              type="button"
              onClick={clearCompleted}
              className="rounded-lg px-2.5 py-1 text-xs font-medium text-rose-400 hover:bg-rose-500/10"
            >
              Pulisci completati
            </button>
          </div>

          {completedOpen && (
            <ul className="divide-y divide-zinc-800/70 border-t border-zinc-800">
              {completedItems.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between gap-2 px-3 py-2.5 opacity-60"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <button
                      type="button"
                      onClick={() => toggleStatus(item)}
                      aria-label={`Ripristina ${item.name}`}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-500/50 bg-emerald-500/20 text-emerald-300"
                    >
                      <Check className="h-5 w-5" />
                    </button>
                    <span className="truncate text-sm text-zinc-400 line-through">
                      {item.quantity} {item.unit} x {item.name}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteItem(item.id)}
                    className="rounded-xl p-2 text-zinc-500 hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <AIShoppingModal
        isOpen={aiModalOpen}
        categories={categories}
        activeItems={activeItems}
        onClose={() => setAiModalOpen(false)}
      />
    </div>
  );
}
