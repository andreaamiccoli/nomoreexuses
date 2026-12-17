import { useEffect, useState } from 'react';
import { syncEngine, type SyncStatus } from '../services/sync';

interface SyncBadgeProps {
  roomCode: string | null;
}

const STATUS_META: Record<SyncStatus, { label: string; dotClass: string; textClass: string }> = {
  synced: {
    label: 'Sync Cloud',
    dotClass: 'bg-emerald-400 shadow-[0_0_8px_#34d399]',
    textClass: 'text-emerald-300',
  },
  syncing: {
    label: 'Sincronizzo...',
    dotClass: 'bg-amber-400 animate-pulse',
    textClass: 'text-amber-300',
  },
  'local-only': {
    label: 'Locale (Offline-First)',
    dotClass: 'bg-sky-400',
    textClass: 'text-sky-300',
  },
  offline: {
    label: 'Offline',
    dotClass: 'bg-zinc-500',
    textClass: 'text-zinc-400',
  },
  error: {
    label: 'Errore Sync',
    dotClass: 'bg-rose-500',
    textClass: 'text-rose-300',
  },
};

export function SyncBadge({ roomCode }: SyncBadgeProps) {
  const [status, setStatus] = useState<SyncStatus>(() => syncEngine.getStatus());

  useEffect(() => {
    return syncEngine.onStatusChange(setStatus);
  }, []);

  const meta = STATUS_META[status];

  return (
    <div
      className="inline-flex items-center gap-2 rounded-full border border-zinc-800 bg-zinc-900/90 px-3 py-1.5 text-xs font-medium backdrop-blur-md"
      title={`Stanza: ${roomCode ?? 'Non impostata'}`}
    >
      <span className={`h-2 w-2 rounded-full ${meta.dotClass}`} />
      <span className={meta.textClass}>{meta.label}</span>
      {roomCode && <span className="border-l border-zinc-700 pl-2 font-mono text-zinc-400">{roomCode}</span>}
    </div>
  );
}
