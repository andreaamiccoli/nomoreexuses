import { useState } from 'react';
import { KeyRound, Sparkles, X } from 'lucide-react';
import { ROOM_CODE_REGEX } from '../services/storage';

interface ShareCodeModalProps {
  isOpen: boolean;
  isGate?: boolean;
  currentCode: string | null;
  onSave: (code: string) => void;
  onClose?: () => void;
}

function generateRandomRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i += 1) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `CASA-${suffix}`;
}

export function ShareCodeModal({
  isOpen,
  isGate = false,
  currentCode,
  onSave,
  onClose,
}: ShareCodeModalProps) {
  const [input, setInput] = useState(currentCode ?? '');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = input.trim().toUpperCase();
    if (!ROOM_CODE_REGEX.test(normalized)) {
      setError('Il codice deve avere il formato CASA-XXXX (es. CASA-A1B2)');
      return;
    }
    setError('');
    onSave(normalized);
  };

  const handleGenerate = () => {
    const code = generateRandomRoomCode();
    setInput(code);
    setError('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-800 text-white">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">Codice Stanza</h2>
              <p className="text-xs text-zinc-400">
                Sincronizzazione senza account (formato CASA-XXXX)
              </p>
            </div>
          </div>
          {!isGate && onClose && (
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-800 hover:text-white"
              aria-label="Chiudi"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="room-code-input" className="mb-1.5 block text-xs font-medium text-zinc-300">
              Inserisci o genera il codice della tua casa
            </label>
            <input
              id="room-code-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value.toUpperCase())}
              placeholder="CASA-A1B2"
              maxLength={9}
              className="w-full rounded-xl border border-zinc-700 bg-zinc-950 px-4 py-3 text-center font-mono text-lg tracking-widest text-white placeholder-zinc-600 focus:border-white focus:outline-none"
              autoFocus
            />
            {error && <p className="mt-2 text-xs text-rose-400">{error}</p>}
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleGenerate}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-3 text-sm font-medium text-zinc-200 transition hover:bg-zinc-700"
            >
              <Sparkles className="h-4 w-4" />
              Genera
            </button>
            <button
              type="submit"
              className="flex-1 rounded-xl bg-white px-4 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-zinc-200"
            >
              Entra nella Stanza
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
