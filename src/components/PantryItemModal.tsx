import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { Category, PantryItem, SubFolder } from '../types/models';

interface PantryItemModalProps {
  isOpen: boolean;
  initialItem: PantryItem | null;
  defaultCategoryId: string;
  defaultSubFolderId: string | null;
  categories: Category[];
  subFolders: SubFolder[];
  onSave: (data: Omit<PantryItem, 'id'>, existingId?: string) => void;
  onClose: () => void;
}

export function PantryItemModal({
  isOpen,
  initialItem,
  defaultCategoryId,
  defaultSubFolderId,
  categories,
  subFolders,
  onSave,
  onClose,
}: PantryItemModalProps) {
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState(defaultCategoryId);
  const [subFolderId, setSubFolderId] = useState<string>(defaultSubFolderId ?? '');
  const [currentStock, setCurrentStock] = useState(1);
  const [fullStock, setFullStock] = useState(2);
  const [minThreshold, setMinThreshold] = useState(1);
  const [unit, setUnit] = useState('pz');
  const [autoAdd, setAutoAdd] = useState(true);

  useEffect(() => {
    if (initialItem) {
      setName(initialItem.name);
      setCategoryId(initialItem.categoryId);
      setSubFolderId(initialItem.subFolderId ?? '');
      setCurrentStock(initialItem.currentStock);
      setFullStock(initialItem.fullStock);
      setMinThreshold(initialItem.minThreshold);
      setUnit(initialItem.unit);
      setAutoAdd(initialItem.autoAdd);
    } else {
      setName('');
      setCategoryId(defaultCategoryId || categories[0]?.id || '');
      setSubFolderId(defaultSubFolderId ?? '');
      setCurrentStock(1);
      setFullStock(2);
      setMinThreshold(1);
      setUnit('pz');
      setAutoAdd(true);
    }
  }, [initialItem, defaultCategoryId, defaultSubFolderId, categories, isOpen]);

  if (!isOpen) return null;

  const availableSubFolders = subFolders.filter((sf) => sf.categoryId === categoryId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !categoryId) return;
    onSave(
      {
        name: name.trim(),
        categoryId,
        subFolderId: subFolderId || null,
        currentStock: Math.max(0, Number(currentStock) || 0),
        fullStock: Math.max(1, Number(fullStock) || 1),
        minThreshold: Math.max(0, Number(minThreshold) || 0),
        unit: unit.trim() || 'pz',
        autoAdd,
      },
      initialItem?.id
    );
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-3xl border border-zinc-800 bg-zinc-900 p-5 shadow-2xl sm:rounded-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-semibold text-white">
            {initialItem ? 'Modifica Prodotto' : 'Nuovo Prodotto'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="mb-1 block text-xs text-zinc-400">Nome prodotto</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Es. Latte Scremato"
              className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-white focus:border-white focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs text-zinc-400">Categoria</label>
              <select
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setSubFolderId('');
                }}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-white focus:border-white focus:outline-none"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs text-zinc-400">Sotto-cartella</label>
              <select
                value={subFolderId}
                onChange={(e) => setSubFolderId(e.target.value)}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2.5 text-sm text-white focus:border-white focus:outline-none"
              >
                <option value="">-- Radice --</option>
                {availableSubFolders.map((sf) => (
                  <option key={sf.id} value={sf.id}>
                    {sf.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2">
            <div>
              <label className="mb-1 block text-[11px] text-zinc-400">Attuale</label>
              <input
                type="number"
                step="any"
                min="0"
                value={currentStock}
                onChange={(e) => setCurrentStock(Number(e.target.value))}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-zinc-400">Pieno</label>
              <input
                type="number"
                step="any"
                min="1"
                value={fullStock}
                onChange={(e) => setFullStock(Number(e.target.value))}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-zinc-400">Soglia</label>
              <input
                type="number"
                step="any"
                min="0"
                value={minThreshold}
                onChange={(e) => setMinThreshold(Number(e.target.value))}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-sm text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-zinc-400">Unità</label>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-2.5 py-2 text-sm text-white"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2.5 text-sm text-zinc-200">
            <input
              type="checkbox"
              checked={autoAdd}
              onChange={(e) => setAutoAdd(e.target.checked)}
              className="h-4 w-4 rounded accent-white"
            />
            <span>Aggiungi automaticamente in Lista Spesa se sotto soglia</span>
          </label>

          <button
            type="submit"
            className="w-full rounded-xl bg-white py-3 text-sm font-semibold text-zinc-950 hover:bg-zinc-200"
          >
            {initialItem ? 'Salva Modifiche' : 'Aggiungi in Dispensa'}
          </button>
        </form>
      </div>
    </div>
  );
}
