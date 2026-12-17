import { useEffect, useId, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { Camera, Keyboard, X } from 'lucide-react';

interface BarcodeScannerModalProps {
  isOpen: boolean;
  onDetected: (barcode: string) => void;
  onClose: () => void;
}

export function BarcodeScannerModal({ isOpen, onDetected, onClose }: BarcodeScannerModalProps) {
  const scannerId = useId().replace(/:/g, '');
  const readerElementId = `qr-reader-${scannerId}`;
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState('');

  useEffect(() => {
    if (!isOpen) return;

    let cancelled = false;
    const html5QrCode = new Html5Qrcode(readerElementId);
    scannerRef.current = html5QrCode;

    html5QrCode
      .start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 250, height: 140 } },
        (decodedText) => {
          if (cancelled) return;
          cancelled = true;
          void html5QrCode
            .stop()
            .catch(() => {})
            .finally(() => {
              onDetected(decodedText);
            });
        },
        () => {
          // Ignore per-frame decode misses
        }
      )
      .catch(() => {
        if (!cancelled) {
          setCameraError('Fotocamera non disponibile o permesso negato. Usa l\'inserimento manuale.');
        }
      });

    return () => {
      cancelled = true;
      if (scannerRef.current?.isScanning) {
        void scannerRef.current.stop().catch(() => {});
      }
      scannerRef.current = null;
    };
  }, [isOpen, readerElementId, onDetected]);

  if (!isOpen) return null;

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    onDetected(manualCode.trim());
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-900 p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Camera className="h-5 w-5 text-white" />
            <h3 className="text-base font-semibold text-white">Scansiona Barcode</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-800 hover:text-white"
            aria-label="Chiudi"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">
          <div id={readerElementId} className="min-h-[220px] w-full" />
        </div>

        {cameraError && (
          <p className="mt-3 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
            {cameraError}
          </p>
        )}

        <form onSubmit={handleManualSubmit} className="mt-4 flex gap-2">
          <div className="relative flex-1">
            <Keyboard className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
              placeholder="Oppure digita EAN (es. 8076809513753)"
              className="w-full rounded-xl border border-zinc-700 bg-zinc-950 py-2.5 pl-9 pr-3 text-sm text-white placeholder-zinc-500 focus:border-white focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-zinc-950 hover:bg-zinc-200"
          >
            Cerca
          </button>
        </form>
      </div>
    </div>
  );
}
