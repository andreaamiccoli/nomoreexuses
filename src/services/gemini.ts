import { getAiCache, getGeminiApiKey, setAiCache } from './storage';
import type { Category } from '../types/models';

const GEMINI_ENDPOINT =
  'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';

export interface AiMealEstimate {
  name: string;
  quantity: number;
  unit: string;
  kcal: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface AiShoppingExtractedItem {
  name: string;
  quantity: number;
  unit: string;
  categoryName?: string;
}

async function callGemini(parts: Array<Record<string, unknown>>): Promise<string> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new Error('Chiave Gemini API non configurata. Vai in Impostazioni per inserirla.');
  }

  const res = await fetch(`${GEMINI_ENDPOINT}?key=${encodeURIComponent(apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts }],
      generationConfig: {
        temperature: 0.2,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Errore Gemini (${res.status}): ${errText || res.statusText}`);
  }

  const data = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };

  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error('Risposta AI vuota o non valida.');
  }
  return text;
}

export async function estimateMealNutrition(description: string): Promise<AiMealEstimate> {
  const normalized = description.trim().toLowerCase();
  const cacheKey = `meal:${normalized}`;
  const cached = getAiCache<AiMealEstimate>(cacheKey);
  if (cached) return cached;

  const prompt = `Sei un nutrizionista. Analizza questa descrizione pasto in italiano e restituisci SOLO un oggetto JSON valido con questi campi esatti:
{"name": string, "quantity": number, "unit": "g"|"ml"|"pz", "kcal": number, "protein": number, "carbs": number, "fat": number}.
Descrizione: "${description.trim()}"`;

  const raw = await callGemini([{ text: prompt }]);
  const parsed = JSON.parse(raw) as AiMealEstimate;
  const result: AiMealEstimate = {
    name: parsed.name || description.trim(),
    quantity: Number(parsed.quantity) || 1,
    unit: parsed.unit || 'pz',
    kcal: Math.round(Number(parsed.kcal) || 0),
    protein: Math.round(Number(parsed.protein) || 0),
    carbs: Math.round(Number(parsed.carbs) || 0),
    fat: Math.round(Number(parsed.fat) || 0),
  };

  setAiCache(cacheKey, result);
  return result;
}

export async function extractShoppingListFromText(
  text: string,
  categories: Category[]
): Promise<AiShoppingExtractedItem[]> {
  const cacheKey = `shop_txt:${text.trim().toLowerCase()}`;
  const cached = getAiCache<AiShoppingExtractedItem[]>(cacheKey);
  if (cached) return cached;

  const catNames = categories.map((c) => c.name).join(', ');
  const prompt = `Estrai gli articoli della spesa dal seguente testo. Restituisci SOLO un array JSON di oggetti:
[{"name": string, "quantity": number, "unit": string, "categoryName": string}].
Categorie disponibili: [${catNames}].
Testo: "${text.trim()}"`;

  const raw = await callGemini([{ text: prompt }]);
  const parsed = JSON.parse(raw) as AiShoppingExtractedItem[];
  const clean = (Array.isArray(parsed) ? parsed : []).map((item) => ({
    name: String(item.name || '').trim(),
    quantity: Math.max(1, Number(item.quantity) || 1),
    unit: String(item.unit || 'pz').trim(),
    categoryName: item.categoryName,
  }));

  setAiCache(cacheKey, clean);
  return clean.filter((i) => i.name.length > 0);
}

export async function extractShoppingListFromImage(
  base64DataUrl: string,
  categories: Category[]
): Promise<AiShoppingExtractedItem[]> {
  const match = base64DataUrl.match(/^data:(.+?);base64,(.+)$/);
  if (!match) {
    throw new Error('Formato immagine non valido.');
  }
  const mimeType = match[1];
  const data = match[2];

  const catNames = categories.map((c) => c.name).join(', ');
  const prompt = `Leggi gli alimenti o prodotti da acquistare presenti in questa immagine (lista scritta a mano, scontrino o dispensa). Restituisci SOLO un array JSON:
[{"name": string, "quantity": number, "unit": string, "categoryName": string}].
Categorie disponibili: [${catNames}].`;

  const raw = await callGemini([
    { text: prompt },
    { inlineData: { mimeType, data } },
  ]);
  const parsed = JSON.parse(raw) as AiShoppingExtractedItem[];
  return (Array.isArray(parsed) ? parsed : [])
    .map((item) => ({
      name: String(item.name || '').trim(),
      quantity: Math.max(1, Number(item.quantity) || 1),
      unit: String(item.unit || 'pz').trim(),
      categoryName: item.categoryName,
    }))
    .filter((i) => i.name.length > 0);
}
