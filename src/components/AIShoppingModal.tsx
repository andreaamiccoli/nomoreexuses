import { useMemo, useState } from 'react';
import { Check, Copy, ImagePlus, Sparkles, Trash2, X } from 'lucide-react';
import {
  extractShoppingListFromImage,
  extractShoppingListFromText,
  type AiShoppingExtractedItem,
} from '../services/gemini';
import { db, generateId } from '../db/database';
import type { Category, ShoppingListItem } from '../types/models';

interface AIShoppingModalProps {
  isOpen: boolean;
  categories: Category[];
  activeItems: ShoppingListItem[];
  onClose: () => void;
}

export function AIShoppingModal({
  isOpen,
  categories,
  activeItems,
  onClose,
}: AIShoppingModalProps) {
  const [tab, setTab] = useState<'import' | 'export'>('import');
  const [inputText, setInputText] = useState('');
  const [previewItems, setPreviewItems] = useState<AiShoppingExtractedItem[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [exportFormat, setExportFormat] = useState<'whatsapp' | 'checklist'>('whatsapp');
  const [copied, setCopied] = useState(false);

  const exportedText = useMemo(() => {
    if (activeItems.length === 0) return 'Lista della spesa vuota.';

    if (exportFormat === 'checklist') {
      return activeItems
        .map((i) => `[ ] ${i.quantity} ${i.unit} x ${i.name}`)
        .join('\n');
    }

    const byCat = new Map<string, ShoppingListItem[]>();
    for (const item of activeItems) {
      const cat = categories.find((c) => c.id === item.categoryId)?.name ?? 'Altro';
      const list = byCat.get(cat) ?? [];
      list.push(item);
      byCat.set(cat, list);
    }

    const lines: string[] = ['*Lista della Spesa*'];
    for (const [catName, items] of byCat.entries()) {
      lines.push(`\n*${catName}*`);
      for (const item of items) {
        lines.push(`- ${item.quantity} ${item.unit} x ${item.name}`);
      }
    }
    return lines.join('\n');
  }, [activeItems, categories, exportFormat]);

  if (!isOpen) return null;

  const handleExtractText = async () => {
    if (!inputText.trim()) return;
    setLoading(true);
    setError('');
    try {
      const extracted = await extractShoppingListFromText(inputText, categories);
      setPreviewItems(extracted);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore estrazione AI');
    } finally {
      setLoading(false);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoading(true);
    setError('');
    try {
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Impossibile leggere il file immagine.'));
        reader.readAsDataURL(file);
      });
      const extracted = await extractShoppingListFromImage(dataUrl, categories);
      setPreviewItems(extracted);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Errore analisi foto');
    } finally {
      setLoading(false);
    }
  };

  const handleSavePreview = async () => {
    if (!previewItems || previewItems.length === 0) return;
    const rows: ShoppingListItem[] = previewItems.map((item) => {
      const cat = categories.find(
        (c) => c.name.toLowerCase() === (item.categoryName ?? '').toLowerCase()
      );
      return {
        id: generateId(),
        pantryItemId: null,
        name: item.name,
        categoryId: cat?.id ?? null,
        quantity: item.quantity,
        unit: item.unit,
        status: 'active',
        source: 'ai',
      };
    });
    await db.shoppingList.bulkAdd(rows);
    setPreviewItems(null);
    setInputText('');
    onClose();
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(exportedText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-zinc-800 bg-zinc-900 p-5 shadow-2xl sm:rounded-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-white" />
            <h3 className="text-lg font-semibold text-white">Assistente AI Spesa</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-1.5 rounded-xl bg-zinc-950 p-1">
          <button
            type="button"
            onClick={() => setTab('import')}
            className={`rounded-lg py-2 text-xs font-semibold transition ${
              tab === 'import' ? 'bg-zinc-800 text-white' : 'text-zinc-500 hover:text-zinc-300'
            }`}
          >
            Importa (Testo / Foto)
          </button>
          <button
            type="button"
            onClick={() => setTab('export')}
            className={`rounded-lg py-2 text-xs font-semibold transition ${
              tab === 'export' ? 'bg-zinc-800 text-white' : 'text-zinc-500 hover:text-zinc-300'
            }`}
          >
            Esporta Lista
          </button>
        </div>

        {tab === 'import' ? (
          <div className="space-y-3">
            {!previewItems ? (
              <>
                <textarea
                  rows={4}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder="Incolla una lista o ricetta (es. '2L latte, 500g pasta, 6 uova, mele')..."
                  className="w-full rounded-xl border border-zinc-700 bg-zinc-950 p-3 text-sm text-white placeholder-zinc-500 focus:border-white focus:outline-none"
                />

                <div className="flex gap-2">
                  <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-800 px-3 py-2.5 text-xs font-medium text-white hover:bg-zinc-700">
                    <ImagePlus className="h-4 w-4" />
                    <span>Carica Foto</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={handleExtractText}
                    disabled={loading || !inputText.trim()}
                    className="flex-1 rounded-xl bg-white px-4 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-zinc-200 disabled:opacity-50"
                  >
                    {loading ? 'Analisi...' : 'Estrai da Testo'}
                  </button>
                </div>
              </>
            ) : (
              <div className="space-y-3">
                <div className="text-xs font-medium text-zinc-300">
                  Anteprima articoli estratti ({previewItems.length}):
                </div>
                <ul className="max-h-56 space-y-1.5 overflow-y-auto">
                  {previewItems.map((item, idx) => (
                    <li
                      key={`${item.name}-${idx}`}
                      className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2 text-sm text-white"
                    >
                      <span>
                        {item.quantity} {item.unit} x {item.name}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewItems((prev) => prev?.filter((_, i) => i !== idx) ?? null)
                        }
                        className="rounded p-1 text-zinc-500 hover:text-rose-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewItems(null)}
                    className="flex-1 rounded-xl border border-zinc-700 bg-zinc-800 py-2.5 text-xs font-medium text-white"
                  >
                    Indietro
                  </button>
                  <button
                    type="button"
                    onClick={handleSavePreview}
                    className="flex-1 rounded-xl bg-white py-2.5 text-xs font-semibold text-zinc-950"
                  >
                    Salva in Lista
                  </button>
                </div>
              </div>
            )}
            {error && <p className="text-xs text-rose-400">{error}</p>}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setExportFormat('whatsapp')}
                className={`rounded-xl border px-3 py-2 text-xs font-medium ${
                  exportFormat === 'whatsapp'
                    ? 'border-white bg-zinc-800 text-white'
                    : 'border-zinc-800 bg-zinc-950 text-zinc-400'
                }`}
              >
                WhatsApp (per corsie)
              </button>
              <button
                type="button"
                onClick={() => setExportFormat('checklist')}
                className={`rounded-xl border px-3 py-2 text-xs font-medium ${
                  exportFormat === 'checklist'
                    ? 'border-white bg-zinc-800 text-white'
                    : 'border-zinc-800 bg-zinc-950 text-zinc-400'
                }`}
              >
                Checklist compatta
              </button>
            </div>

            <pre className="max-h-56 overflow-y-auto whitespace-pre-wrap rounded-xl border border-zinc-800 bg-zinc-950 p-3 font-sans text-xs text-zinc-200">
              {exportedText}
            </pre>

            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-white py-3 text-sm font-semibold text-zinc-950 hover:bg-zinc-200"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Copiato!' : 'Copia negli Appunti'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
