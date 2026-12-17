import { useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowLeft,
  Folder,
  FolderPlus,
  Minus,
  MoveRight,
  Pencil,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { db, generateId } from '../db/database';
import { addPantryItemToShoppingList, adjustPantryStock } from '../services/pantryLogic';
import { PantryItemModal } from '../components/PantryItemModal';
import type { Category, PantryItem, SubFolder } from '../types/models';

export function PantryView() {
  const categories = useLiveQuery(() => db.categories.toArray(), [], []) ?? [];
  const subFolders = useLiveQuery(() => db.subFolders.toArray(), [], []) ?? [];
  const pantryItems = useLiveQuery(() => db.pantryItems.toArray(), [], []) ?? [];

  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [folderStack, setFolderStack] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');

  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PantryItem | null>(null);
  const [movingItem, setMovingItem] = useState<PantryItem | null>(null);
  const [newFolderName, setNewFolderName] = useState('');
  const [showNewFolderInput, setShowNewFolderInput] = useState(false);

  // Edge-swipe back gesture tracking
  const swipeStartX = useRef<number | null>(null);

  const currentFolderId = folderStack.length > 0 ? folderStack[folderStack.length - 1] : null;
  const activeCategory: Category | undefined = categories.find((c) => c.id === selectedCategoryId);

  const handleBack = () => {
    if (folderStack.length > 0) {
      setFolderStack((prev) => prev.slice(0, -1));
    } else if (selectedCategoryId) {
      setSelectedCategoryId(null);
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    const touch = e.touches[0];
    if (touch && touch.clientX <= 36) {
      swipeStartX.current = touch.clientX;
    } else {
      swipeStartX.current = null;
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (swipeStartX.current === null) return;
    const touch = e.changedTouches[0];
    if (touch && touch.clientX - swipeStartX.current > 65) {
      handleBack();
    }
    swipeStartX.current = null;
  };

  const handleSaveItem = async (data: Omit<PantryItem, 'id'>, existingId?: string) => {
    if (existingId) {
      await db.pantryItems.update(existingId, data);
    } else {
      await db.pantryItems.add({ id: generateId(), ...data });
    }
  };

  const handleCreateSubFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim() || !selectedCategoryId) return;
    await db.subFolders.add({
      id: generateId(),
      categoryId: selectedCategoryId,
      parentId: currentFolderId,
      name: newFolderName.trim(),
    });
    setNewFolderName('');
    setShowNewFolderInput(false);
  };

  const handleDeleteItem = async (id: string) => {
    await db.pantryItems.delete(id);
  };

  const handleMoveItem = async (targetCategoryId: string, targetSubFolderId: string | null) => {
    if (!movingItem) return;
    await db.pantryItems.update(movingItem.id, {
      categoryId: targetCategoryId,
      subFolderId: targetSubFolderId,
    });
    setMovingItem(null);
  };

  const isSearching = searchQuery.trim().length > 0;
  const filteredSearchItems = isSearching
    ? pantryItems.filter((item) =>
        item.name.toLowerCase().includes(searchQuery.trim().toLowerCase())
      )
    : [];

  const currentSubFolders: SubFolder[] = selectedCategoryId
    ? subFolders.filter(
        (sf) => sf.categoryId === selectedCategoryId && sf.parentId === currentFolderId
      )
    : [];

  const currentItems: PantryItem[] = selectedCategoryId
    ? pantryItems.filter(
        (item) =>
          item.categoryId === selectedCategoryId &&
          (item.subFolderId ?? null) === currentFolderId
      )
    : [];

  const renderPantryCard = (item: PantryItem) => {
    const isLow = item.currentStock <= item.minThreshold;
    const cat = categories.find((c) => c.id === item.categoryId);

    return (
      <div
        key={item.id}
        className="flex flex-col justify-between rounded-2xl border border-zinc-800 bg-zinc-900 p-3.5 shadow-sm"
        style={cat ? { borderTopColor: cat.color, borderTopWidth: '2px' } : undefined}
      >
        <div>
          <div className="mb-2 flex items-start justify-between gap-1">
            <h4 className="line-clamp-2 text-sm font-semibold text-white">{item.name}</h4>
            <div className="flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                onClick={() => setMovingItem(item)}
                className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-white"
                title="Sposta"
                aria-label={`Sposta ${item.name}`}
              >
                <MoveRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingItem(item);
                  setItemModalOpen(true);
                }}
                className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-white"
                title="Modifica"
                aria-label={`Modifica ${item.name}`}
              >
                <Pencil className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleDeleteItem(item.id)}
                className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-rose-400"
                title="Elimina"
                aria-label={`Elimina ${item.name}`}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="mb-3 flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-zinc-400">
              {item.currentStock} / {item.fullStock} {item.unit}
            </span>
            {isLow && (
              <span className="rounded-full border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 text-[10px] font-semibold text-rose-300">
                Sotto soglia
              </span>
            )}
          </div>
        </div>

        {/* Footer: UnitStepper + +1 Spesa */}
        <div className="flex items-center justify-between gap-1.5 border-t border-zinc-800 pt-2.5">
          <div className="flex items-center rounded-xl border border-zinc-700 bg-zinc-950">
            <button
              type="button"
              onClick={() => adjustPantryStock(item.id, -1)}
              className="px-2.5 py-1.5 text-zinc-300 hover:text-white"
              aria-label={`Diminuisci ${item.name}`}
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-[2.2rem] text-center text-xs font-semibold text-white">
              {item.currentStock}
            </span>
            <button
              type="button"
              onClick={() => adjustPantryStock(item.id, 1)}
              className="px-2.5 py-1.5 text-zinc-300 hover:text-white"
              aria-label={`Aumenta ${item.name}`}
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => addPantryItemToShoppingList(item, 1, 'manual')}
            className="inline-flex items-center gap-1 rounded-xl bg-zinc-800 px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-zinc-700"
          >
            <ShoppingBag className="h-3 w-3" />
            +1 Spesa
          </button>
        </div>
      </div>
    );
  };

  return (
    <div
      className="min-h-[70vh] space-y-4"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Ricerca globale */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Cerca prodotti in tutta la dispensa..."
          className="w-full rounded-2xl border border-zinc-800 bg-zinc-900 py-3 pl-10 pr-4 text-sm text-white placeholder-zinc-500 focus:border-zinc-600 focus:outline-none"
        />
      </div>

      {isSearching ? (
        <div className="space-y-3">
          <div className="text-xs font-medium text-zinc-400">
            Risultati ricerca ({filteredSearchItems.length})
          </div>
          {filteredSearchItems.length === 0 ? (
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6 text-center text-sm text-zinc-500">
              Nessun prodotto trovato per &ldquo;{searchQuery}&rdquo;.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {filteredSearchItems.map(renderPantryCard)}
            </div>
          )}
        </div>
      ) : !selectedCategoryId ? (
        /* Livello 0 (Home): griglia a 2 colonne di CategoryCard con bordi colorati */
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-zinc-300">Categorie Dispensa</h2>
            {categories.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setEditingItem(null);
                  setItemModalOpen(true);
                }}
                className="inline-flex items-center gap-1 rounded-xl bg-white px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-zinc-200"
              >
                <Plus className="h-3.5 w-3.5" />
                Prodotto
              </button>
            )}
          </div>

          {categories.length === 0 ? (
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6 text-center text-sm text-zinc-400">
              Nessuna categoria configurata. Crea categorie o carica i dati demo da Impostazioni.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              {categories.map((cat) => {
                const count = pantryItems.filter((p) => p.categoryId === cat.id).length;
                const lowCount = pantryItems.filter(
                  (p) => p.categoryId === cat.id && p.currentStock <= p.minThreshold
                ).length;

                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setSelectedCategoryId(cat.id);
                      setFolderStack([]);
                    }}
                    className="flex flex-col items-start justify-between rounded-2xl border-2 bg-zinc-900 p-4 text-left transition hover:bg-zinc-800/80"
                    style={{ borderColor: cat.color }}
                  >
                    <span
                      className="mb-3 h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: cat.color }}
                    />
                    <div>
                      <div className="text-sm font-semibold text-white">{cat.name}</div>
                      <div className="mt-0.5 text-xs text-zinc-400">
                        {count} prodotti
                        {lowCount > 0 && (
                          <span className="ml-1.5 text-rose-400">· {lowCount} sotto soglia</span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* Livello 1+: SubFolderCard + PantryCard */
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleBack}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-medium text-white hover:bg-zinc-800"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>{activeCategory?.name ?? 'Indietro'}</span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowNewFolderInput((v) => !v)}
                className="inline-flex items-center gap-1 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800"
              >
                <FolderPlus className="h-3.5 w-3.5" />
                Cartella
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingItem(null);
                  setItemModalOpen(true);
                }}
                className="inline-flex items-center gap-1 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-zinc-950 hover:bg-zinc-200"
              >
                <Plus className="h-3.5 w-3.5" />
                Prodotto
              </button>
            </div>
          </div>

          {showNewFolderInput && (
            <form onSubmit={handleCreateSubFolder} className="flex gap-2">
              <input
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                placeholder="Nome sotto-cartella..."
                className="flex-1 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-white focus:border-white focus:outline-none"
                autoFocus
              />
              <button
                type="submit"
                className="rounded-xl bg-white px-4 py-2 text-xs font-semibold text-zinc-950"
              >
                Crea
              </button>
            </form>
          )}

          {currentSubFolders.length > 0 && (
            <div className="grid grid-cols-2 gap-3">
              {currentSubFolders.map((sf) => (
                <button
                  key={sf.id}
                  type="button"
                  onClick={() => setFolderStack((prev) => [...prev, sf.id])}
                  className="flex items-center gap-3 rounded-2xl border border-zinc-800 bg-zinc-900 p-3.5 text-left transition hover:border-zinc-600"
                >
                  <Folder className="h-5 w-5 shrink-0 text-zinc-300" />
                  <span className="truncate text-sm font-medium text-white">{sf.name}</span>
                </button>
              ))}
            </div>
          )}

          {currentItems.length === 0 && currentSubFolders.length === 0 ? (
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6 text-center text-sm text-zinc-500">
              Cartella vuota. Aggiungi un prodotto o una sotto-cartella.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">{currentItems.map(renderPantryCard)}</div>
          )}
        </div>
      )}

      <PantryItemModal
        isOpen={itemModalOpen}
        initialItem={editingItem}
        defaultCategoryId={selectedCategoryId ?? categories[0]?.id ?? ''}
        defaultSubFolderId={currentFolderId}
        categories={categories}
        subFolders={subFolders}
        onSave={handleSaveItem}
        onClose={() => {
          setItemModalOpen(false);
          setEditingItem(null);
        }}
      />

      {/* Move item modal */}
      {movingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-zinc-800 bg-zinc-900 p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-semibold text-white">Sposta {movingItem.name}</h3>
              <button
                type="button"
                onClick={() => setMovingItem(null)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="max-h-72 space-y-2 overflow-y-auto">
              {categories.map((cat) => (
                <div key={cat.id} className="space-y-1">
                  <button
                    type="button"
                    onClick={() => handleMoveItem(cat.id, null)}
                    className="flex w-full items-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-left text-sm font-medium text-white hover:border-zinc-600"
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: cat.color }}
                    />
                    {cat.name} (Radice)
                  </button>
                  {subFolders
                    .filter((sf) => sf.categoryId === cat.id)
                    .map((sf) => (
                      <button
                        key={sf.id}
                        type="button"
                        onClick={() => handleMoveItem(cat.id, sf.id)}
                        className="ml-4 flex w-[calc(100%-1rem)] items-center gap-2 rounded-xl border border-zinc-800/70 bg-zinc-950/60 px-3 py-2 text-left text-xs text-zinc-300 hover:border-zinc-600"
                      >
                        <Folder className="h-3.5 w-3.5" />
                        {sf.name}
                      </button>
                    ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
