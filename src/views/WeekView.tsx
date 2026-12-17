import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { CheckCircle2, ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { db } from '../db/database';
import { confirmDayMeals } from '../services/pantryLogic';
import { AddMealModal } from '../components/AddMealModal';
import type { MealEntry, MealPlan, MealSlotType } from '../types/models';

const WEEK_OPTIONS = [
  { offset: -1, label: 'Precedente' },
  { offset: 0, label: 'Attuale' },
  { offset: 1, label: 'Prossima' },
] as const;

const DAY_NAMES = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];

const MEAL_SLOTS: Array<{ key: MealSlotType; label: string }> = [
  { key: 'colazione', label: 'Colazione' },
  { key: 'pranzo', label: 'Pranzo' },
  { key: 'spuntino', label: 'Spuntino' },
  { key: 'cena', label: 'Cena' },
];

function getMondayOfWeek(offsetWeeks: number): Date {
  const now = new Date();
  const day = now.getDay(); // 0=Sun..6=Sat
  const diffToMonday = day === 0 ? -6 : 1 - day;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToMonday + offsetWeeks * 7);
  return monday;
}

function formatYMD(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getTodayDayIndex(): number {
  const day = new Date().getDay();
  return day === 0 ? 6 : day - 1;
}

export function WeekView() {
  const [weekOffset, setWeekOffset] = useState<number>(0);
  const [dayIndex, setDayIndex] = useState<number>(getTodayDayIndex);
  const [modalSlot, setModalSlot] = useState<MealSlotType | null>(null);
  const [confirmFeedback, setConfirmFeedback] = useState<string | null>(null);

  const weekDates = useMemo(() => {
    const monday = getMondayOfWeek(weekOffset);
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
      return {
        date: d,
        ymd: formatYMD(d),
        label: DAY_NAMES[i],
        dayNum: d.getDate(),
      };
    });
  }, [weekOffset]);

  const activeDay = weekDates[dayIndex];

  const mealPlan = useLiveQuery(
    () => db.mealPlans.get(activeDay.ymd),
    [activeDay.ymd]
  );

  const currentPlan: MealPlan = mealPlan ?? {
    date: activeDay.ymd,
    confirmed: false,
    colazione: [],
    pranzo: [],
    spuntino: [],
    cena: [],
  };

  const totals = useMemo(() => {
    const all = [
      ...currentPlan.colazione,
      ...currentPlan.pranzo,
      ...currentPlan.spuntino,
      ...currentPlan.cena,
    ];
    return all.reduce(
      (acc, item) => ({
        kcal: acc.kcal + item.kcal,
        protein: acc.protein + item.protein,
        carbs: acc.carbs + item.carbs,
        fat: acc.fat + item.fat,
      }),
      { kcal: 0, protein: 0, carbs: 0, fat: 0 }
    );
  }, [currentPlan]);

  const handleAddEntries = async (slot: MealSlotType, entries: MealEntry[]) => {
    const updated: MealPlan = {
      ...currentPlan,
      [slot]: [...currentPlan[slot], ...entries],
    };
    await db.mealPlans.put(updated);
  };

  const handleRemoveEntry = async (slot: MealSlotType, entryId: string) => {
    const updated: MealPlan = {
      ...currentPlan,
      [slot]: currentPlan[slot].filter((e) => e.id !== entryId),
    };
    await db.mealPlans.put(updated);
  };

  const handleConfirmDay = async () => {
    const result = await confirmDayMeals(activeDay.ymd);
    if (result.confirmed) {
      setConfirmFeedback(
        `Giorno confermato! Scaricati ${result.deductedCount} prodotti dalla dispensa${
          result.autoAddedCount > 0 ? ` (${result.autoAddedCount} aggiunti alla lista spesa)` : ''
        }.`
      );
    }
  };

  return (
    <div className="space-y-4">
      {/* Selettore 3 settimane */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl border border-zinc-800 bg-zinc-900 p-1">
        {WEEK_OPTIONS.map((w) => (
          <button
            key={w.offset}
            type="button"
            onClick={() => {
              setWeekOffset(w.offset);
              setConfirmFeedback(null);
            }}
            className={`rounded-xl py-2 text-xs font-semibold transition ${
              weekOffset === w.offset
                ? 'bg-white text-zinc-950'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            {w.label}
          </button>
        ))}
      </div>

      {/* Navigatore giorno Lun-Dom */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900 p-3">
        <div className="mb-3 flex items-center justify-between">
          <button
            type="button"
            onClick={() => {
              setDayIndex((prev) => (prev > 0 ? prev - 1 : 6));
              setConfirmFeedback(null);
            }}
            className="rounded-xl border border-zinc-800 bg-zinc-950 p-2 text-zinc-300 hover:bg-zinc-800 hover:text-white"
            aria-label="Giorno precedente"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>

          <div className="text-center">
            <div className="text-sm font-semibold text-white">
              {activeDay.label} {activeDay.date.toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })}
            </div>
            <div className="text-xs text-zinc-400">
              {Math.round(totals.kcal)} kcal · P {Math.round(totals.protein)}g · C {Math.round(totals.carbs)}g · G {Math.round(totals.fat)}g
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setDayIndex((prev) => (prev < 6 ? prev + 1 : 0));
              setConfirmFeedback(null);
            }}
            className="rounded-xl border border-zinc-800 bg-zinc-950 p-2 text-zinc-300 hover:bg-zinc-800 hover:text-white"
            aria-label="Giorno successivo"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1">
          {weekDates.map((d, idx) => (
            <button
              key={d.ymd}
              type="button"
              onClick={() => {
                setDayIndex(idx);
                setConfirmFeedback(null);
              }}
              className={`flex flex-col items-center rounded-xl py-1.5 text-xs transition ${
                idx === dayIndex
                  ? 'bg-white font-bold text-zinc-950'
                  : 'bg-zinc-950/60 text-zinc-400 hover:bg-zinc-800 hover:text-white'
              }`}
            >
              <span className="text-[10px]">{d.label}</span>
              <span>{d.dayNum}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Azione Conferma Giorno */}
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-zinc-900 p-3.5">
        <div>
          <div className="text-sm font-semibold text-white">
            {currentPlan.confirmed ? 'Giornata Confermata' : 'Valida Pasti del Giorno'}
          </div>
          <div className="text-xs text-zinc-400">
            {currentPlan.confirmed
              ? 'Prodotti già scaricati dalla dispensa.'
              : 'Scarica i prodotti dalla dispensa e aggiorna la spesa.'}
          </div>
        </div>
        <button
          type="button"
          onClick={handleConfirmDay}
          disabled={currentPlan.confirmed}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-semibold transition ${
            currentPlan.confirmed
              ? 'border border-emerald-500/30 bg-emerald-500/15 text-emerald-300'
              : 'bg-white text-zinc-950 hover:bg-zinc-200'
          }`}
        >
          <CheckCircle2 className="h-4 w-4" />
          {currentPlan.confirmed ? 'Confermato' : 'Conferma Giorno'}
        </button>
      </div>

      {confirmFeedback && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-300">
          {confirmFeedback}
        </div>
      )}

      {/* 4 Blocchi Pasto */}
      <div className="space-y-3">
        {MEAL_SLOTS.map(({ key, label }) => {
          const entries = currentPlan[key];
          const slotKcal = entries.reduce((sum, e) => sum + e.kcal, 0);

          return (
            <section
              key={key}
              className="rounded-2xl border border-zinc-800 bg-zinc-900 p-4"
            >
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-semibold text-white">{label}</h3>
                  <p className="text-xs text-zinc-400">{Math.round(slotKcal)} kcal</p>
                </div>
                <button
                  type="button"
                  onClick={() => setModalSlot(key)}
                  className="inline-flex items-center gap-1 rounded-xl border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-700"
                >
                  <Plus className="h-4 w-4" />
                  Aggiungi
                </button>
              </div>

              {entries.length === 0 ? (
                <p className="rounded-xl bg-zinc-950/70 px-3 py-3 text-center text-xs text-zinc-500">
                  Nessun alimento pianificato
                </p>
              ) : (
                <ul className="space-y-2">
                  {entries.map((entry) => (
                    <li
                      key={entry.id}
                      className="flex items-center justify-between rounded-xl border border-zinc-800/80 bg-zinc-950 px-3 py-2.5"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium text-white">
                            {entry.name}
                          </span>
                          {entry.pantryItemId && (
                            <span className="rounded-md bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-300">
                              Dispensa
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-zinc-400">
                          {entry.quantity} {entry.unit} · {Math.round(entry.kcal)} kcal · P {Math.round(entry.protein)}g
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveEntry(key, entry.id)}
                        className="ml-2 rounded-lg p-2 text-zinc-500 hover:bg-zinc-800 hover:text-rose-400"
                        aria-label={`Rimuovi ${entry.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>

      {modalSlot && (
        <AddMealModal
          isOpen={true}
          slot={modalSlot}
          onAdd={(entries) => handleAddEntries(modalSlot, entries)}
          onClose={() => setModalSlot(null)}
        />
      )}
    </div>
  );
}
