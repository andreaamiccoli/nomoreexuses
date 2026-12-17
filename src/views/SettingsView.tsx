import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  Database,
  KeyRound,
  Minus,
  Plus,
  Sparkles,
  Tag,
  Trash2,
  Type,
  Users,
} from 'lucide-react';
import { db, generateId } from '../db/database';
import { seedInitialData } from '../db/seed';
import {
  getFontZoom,
  getGeminiApiKey,
  removeGeminiApiKey,
  setFontZoom,
  setGeminiApiKey,
} from '../services/storage';

interface SettingsViewProps {
  roomCode: string | null;
  onOpenShareCodeModal: () => void;
}

const ZOOM_PRESETS = [100, 115, 130, 145] as const;

export function SettingsView({ roomCode, onOpenShareCodeModal }: SettingsViewProps) {
  const categories = useLiveQuery(() => db.categories.toArray(), [], []) ?? [];

  // Category creation
  const [catName, setCatName] = useState('');
  const [catColor, setCatColor] = useState('#22c55e');

  // Font zoom
  const [zoom, setZoom] = useState<number>(() => getFontZoom());

  // Gemini API Key
  const [savedKey, setSavedKey] = useState<string>(() => getGeminiApiKey());
  const [keyInput, setKeyInput] = useState<string>(() => getGeminiApiKey());

  // Banner status
  const [banner, setBanner] = useState<string | null>(null);

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName.trim()) return;
    await db.categories.add({
      id: generateId(),
      name: catName.trim(),
      color: catColor,
    });
    setCatName('');
    setBanner('Categoria creata.');
  };

  const handleDeleteCategory = async (id: string) => {
    await db.categories.delete(id);
    setBanner('Categoria eliminata.');
  };

  const handleSeedDemo = async () => {
    await seedInitialData();
    setBanner('Dati demo caricati con successo in IndexedDB!');
  };

  const handleZoomChange = (next: number) => {
    const clamped = setFontZoom(next);
    setZoom(clamped);
  };

  const handleSaveKey = (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyInput.trim()) return;
    setGeminiApiKey(keyInput);
    setSavedKey(keyInput.trim());
    setBanner('Chiave Gemini AI salvata in locale.');
  };

  const handleRemoveKey = () => {
    removeGeminiApiKey();
    setSavedKey('');
    setKeyInput('');
    setBanner('Chiave Gemini AI rimossa.');
  };

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-white">Impostazioni</h2>

      {/* Banner stati */}
      {banner && (
        <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-300">
          {banner}
        </div>
      )}

      {/* 1. Dispensa Condivisa */}
      <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
        <div className="mb-3 flex items-center gap-2.5">
          <Users className="h-5 w-5 text-zinc-300" />
          <h3 className="text-base font-semibold text-white">Dispensa Condivisa</h3>
        </div>
        <div className="flex items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-950 p-3">
          <div>
            <div className="text-xs text-zinc-400">Codice Stanza attivo</div>
            <div className="font-mono text-base font-bold tracking-wider text-white">
              {roomCode ?? 'Non impostato'}
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenShareCodeModal}
            className="rounded-xl bg-white px-3.5 py-2 text-xs font-semibold text-zinc-950 hover:bg-zinc-200"
          >
            Cambia codice
          </button>
        </div>
      </section>

      {/* 2. Gestione Categorie */}
      <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
        <div className="mb-3 flex items-center gap-2.5">
          <Tag className="h-5 w-5 text-zinc-300" />
          <h3 className="text-base font-semibold text-white">Gestione Categorie</h3>
        </div>

        <form onSubmit={handleCreateCategory} className="mb-3 flex items-center gap-2">
          <input
            type="text"
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            placeholder="Nuova categoria..."
            className="min-w-0 flex-1 rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white placeholder-zinc-500 focus:border-white focus:outline-none"
          />
          <input
            type="color"
            value={catColor}
            onChange={(e) => setCatColor(e.target.value)}
            aria-label="Colore categoria"
            className="h-10 w-10 cursor-pointer rounded-xl border border-zinc-700 bg-zinc-950 p-1"
          />
          <button
            type="submit"
            aria-label="Crea categoria"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-zinc-950 hover:bg-zinc-200"
          >
            <Plus className="h-5 w-5" />
          </button>
        </form>

        <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
          {categories.length === 0 ? (
            <p className="py-2 text-center text-xs text-zinc-500">Nessuna categoria presente</p>
          ) : (
            categories.map((cat) => (
              <div
                key={cat.id}
                className="flex items-center justify-between rounded-xl border border-zinc-800 bg-zinc-950 px-3 py-2"
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: cat.color }}
                  />
                  <span className="text-sm text-white">{cat.name}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteCategory(cat.id)}
                  aria-label={`Elimina categoria ${cat.name}`}
                  className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-800 hover:text-rose-400"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </section>

      {/* 3. Dati di Esempio */}
      <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
        <div className="mb-2 flex items-center gap-2.5">
          <Database className="h-5 w-5 text-zinc-300" />
          <h3 className="text-base font-semibold text-white">Dati di Esempio</h3>
        </div>
        <p className="mb-3 text-xs text-zinc-400">
          Popola categorie, prodotti in dispensa, ricette, lista spesa e piano giornaliero di prova.
        </p>
        <button
          type="button"
          onClick={handleSeedDemo}
          className="w-full rounded-xl border border-zinc-700 bg-zinc-800 py-2.5 text-xs font-semibold text-white hover:bg-zinc-700"
        >
          Carica Dati Demo
        </button>
      </section>

      {/* 4. Accessibilità & Zoom Testo */}
      <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Type className="h-5 w-5 text-zinc-300" />
            <h3 className="text-base font-semibold text-white">Accessibilità &amp; Zoom Testo</h3>
          </div>
          <span className="font-mono text-xs font-semibold text-zinc-300">{zoom}%</span>
        </div>

        <div className="mb-3 flex items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950 p-2">
          <button
            type="button"
            onClick={() => handleZoomChange(zoom - 5)}
            disabled={zoom <= 90}
            className="flex h-10 w-12 items-center justify-center rounded-lg bg-zinc-800 text-white hover:bg-zinc-700 disabled:opacity-40"
            aria-label="Riduci zoom"
          >
            <Minus className="h-4 w-4" />
          </button>
          <span className="text-sm font-semibold text-white">{zoom}%</span>
          <button
            type="button"
            onClick={() => handleZoomChange(zoom + 5)}
            disabled={zoom >= 150}
            className="flex h-10 w-12 items-center justify-center rounded-lg bg-zinc-800 text-white hover:bg-zinc-700 disabled:opacity-40"
            aria-label="Aumenta zoom"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-4 gap-2">
          {ZOOM_PRESETS.map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => handleZoomChange(preset)}
              className={`rounded-xl py-2 text-xs font-semibold transition ${
                zoom === preset
                  ? 'bg-white text-zinc-950'
                  : 'border border-zinc-800 bg-zinc-950 text-zinc-400 hover:text-white'
              }`}
            >
              {preset}%
            </button>
          ))}
        </div>
      </section>

      {/* 5. Assistente AI (Gemini) */}
      <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-5 w-5 text-zinc-300" />
            <h3 className="text-base font-semibold text-white">Assistente AI (Gemini)</h3>
          </div>
          {savedKey && (
            <span className="rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
              Configurati
            </span>
          )}
        </div>

        <form onSubmit={handleSaveKey} className="space-y-3">
          <div className="relative">
            <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="password"
              value={keyInput}
              onChange={(e) => setKeyInput(e.target.value)}
              placeholder="Inserisci la tua Gemini API Key..."
              className="w-full rounded-xl border border-zinc-700 bg-zinc-950 py-2.5 pl-9 pr-3 text-sm text-white placeholder-zinc-500 focus:border-white focus:outline-none"
            />
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              className="flex-1 rounded-xl bg-white py-2.5 text-xs font-semibold text-zinc-950 hover:bg-zinc-200"
            >
              Salva Chiave
            </button>
            <button
              type="button"
              onClick={handleRemoveKey}
              disabled={!savedKey}
              className="rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2.5 text-xs font-semibold text-zinc-300 hover:bg-zinc-700 disabled:opacity-40"
            >
              Rimuovi
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
