import { useEffect, useState } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { BottomNav } from './components/BottomNav';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ShareCodeModal } from './components/ShareCodeModal';
import { SyncBadge } from './components/SyncBadge';
import { applyFontZoom, getFontZoom, getRoomCode, setRoomCode } from './services/storage';
import { syncEngine } from './services/sync';
import { PantryView } from './views/PantryView';
import { SettingsView } from './views/SettingsView';
import { ShoppingListView } from './views/ShoppingListView';
import { WeekView } from './views/WeekView';

export function App() {
  const [roomCode, setRoomCodeState] = useState<string | null>(() => getRoomCode());
  const [shareModalOpen, setShareModalOpen] = useState<boolean>(() => !getRoomCode());

  useEffect(() => {
    applyFontZoom(getFontZoom());
  }, []);

  useEffect(() => {
    if (roomCode) {
      syncEngine.start(roomCode);
    }
    return () => {
      syncEngine.stop();
    };
  }, [roomCode]);

  const handleSaveRoomCode = (code: string) => {
    setRoomCode(code);
    setRoomCodeState(code);
    setShareModalOpen(false);
  };

  return (
    <ErrorBoundary>
      <HashRouter>
        <div className="min-h-screen bg-[#0f0f11] pb-24 text-white">
        <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-[#0f0f11]/90 backdrop-blur-md">
          <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
            <div>
              <h1 className="text-base font-bold tracking-tight text-white">
                Dispensa Smart
              </h1>
              <p className="text-[11px] text-zinc-400">Dispensa &amp; Dietamelo</p>
            </div>
            <SyncBadge roomCode={roomCode} />
          </div>
        </header>

        <main className="mx-auto max-w-2xl px-4 py-4">
          <Routes>
            <Route path="/" element={<PantryView />} />
            <Route path="/settimana" element={<WeekView />} />
            <Route path="/lista" element={<ShoppingListView />} />
            <Route
              path="/impostazioni"
              element={
                <SettingsView
                  roomCode={roomCode}
                  onOpenShareCodeModal={() => setShareModalOpen(true)}
                />
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>

        <BottomNav />

        <ShareCodeModal
          isOpen={shareModalOpen}
          isGate={!roomCode}
          currentCode={roomCode}
          onSave={handleSaveRoomCode}
          onClose={roomCode ? () => setShareModalOpen(false) : undefined}
        />
        </div>
      </HashRouter>
    </ErrorBoundary>
  );
}

export default App;
