import Tesseract from 'tesseract.js';

export interface ScanResult {
  name: string;
  email: string;
  phone: string;
  company: string;
  source: 'gemini' | 'tesseract';
}

const USER_KEY = 'wwww-gemini-key';
const GEMINI_MODELS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite'] as const;

/** Gemini API key: baked in at build time via VITE_GEMINI_API_KEY, or entered by the user in Settings. */
export function getGeminiKey(): string {
  try {
    const stored = localStorage.getItem(USER_KEY);
    if (stored) return stored;
  } catch {
    /* storage unavailable */
  }
  return (import.meta.env.VITE_GEMINI_API_KEY as string | undefined) ?? '';
}

export function hasGeminiKey(): boolean {
  return getGeminiKey().length > 0;
}

export function setUserGeminiKey(key: string): void {
  try {
    if (key.trim()) localStorage.setItem(USER_KEY, key.trim());
    else localStorage.removeItem(USER_KEY);
  } catch {
    /* storage unavailable */
  }
}

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not decode the selected image'));
    };
    img.src = url;
  });
}

/** Downscale an image file to a JPEG data URL (max 1024px on the long side) for the Gemini request. */
async function fileToJpegBase64(file: File): Promise<{ base64: string; mimeType: string }> {
  const maxSide = 1024;
  const canvas = document.createElement('canvas');

  let bitmap: ImageBitmap | null = null;
  let imgEl: HTMLImageElement | null = null;
  let width = 0;
  let height = 0;

  if (typeof createImageBitmap === 'function') {
    try {
      bitmap = await createImageBitmap(file);
      width = bitmap.width;
      height = bitmap.height;
    } catch {
      bitmap = null;
    }
  }

  if (!bitmap) {
    imgEl = await loadImageElement(file);
    width = imgEl.naturalWidth || imgEl.width;
    height = imgEl.naturalHeight || imgEl.height;
  }

  try {
    if (!width || !height) throw new Error('Could not read the image dimensions');
    const scale = Math.min(1, maxSide / Math.max(width, height));
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not read the image');
    if (bitmap) {
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    } else if (imgEl) {
      ctx.drawImage(imgEl, 0, 0, canvas.width, canvas.height);
    }
  } finally {
    bitmap?.close();
  }

  const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
  return { base64: dataUrl.split(',')[1], mimeType: 'image/jpeg' };
}

function stripMarkdownFences(raw: string): string {
  const trimmed = raw.trim();
  const fenced = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return (fenced ? fenced[1] : trimmed).trim();
}

async function callGeminiModel(
  model: string,
  base64: string,
  mimeType: string,
  key: string,
): Promise<Omit<ScanResult, 'source'>> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
    {
      method: 'POST',
      headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: 'Extract the contact details from this business card photo. Return ONLY a JSON object with keys "name", "email", "phone", "company". Use an empty string for any field that is absent. No markdown, no explanation.',
              },
              { inlineData: { mimeType, data: base64 } },
            ],
          },
        ],
        generationConfig: { responseMimeType: 'application/json' },
      }),
    },
  );
  if (!res.ok) throw new Error(`Gemini ${model} request failed (${res.status})`);
  const json = (await res.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const rawText = json.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ?? '';
  const cleaned = stripMarkdownFences(rawText);
  const parsed = JSON.parse(cleaned) as { name?: string; email?: string; phone?: string; company?: string };
  return {
    name: parsed.name ?? '',
    email: parsed.email ?? '',
    phone: parsed.phone ?? '',
    company: parsed.company ?? '',
  };
}

async function scanWithGemini(file: File, key: string): Promise<Omit<ScanResult, 'source'>> {
  const { base64, mimeType } = await fileToJpegBase64(file);
  let lastError: unknown;
  for (const model of GEMINI_MODELS) {
    try {
      return await callGeminiModel(model, base64, mimeType, key);
    } catch (err) {
      lastError = err;
      console.warn(`Gemini model ${model} failed`, err);
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Gemini scan failed');
}

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE_RE = /(?:\+?1[-.\s]?)?(?:\(?\d{3}\)?[-.\s]?)\d{3}[-.\s]?\d{4}/;

export function parseCardText(text: string): Omit<ScanResult, 'source'> {
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  const email = EMAIL_RE.exec(text)?.[0] ?? '';
  const phone = PHONE_RE.exec(text)?.[0] ?? '';
  const skip = /@|www\.|http|\d{3}[-.)\s]\d{3}|tel|fax|email|phone|mobile|address|suite|street|ave|blvd|road|dr\.|ln\.|ct\.|p\.o\. box/i;
  const nameLike = lines.find((l) => {
    if (skip.test(l)) return false;
    const words = l.split(/\s+/).filter((w) => /^[A-Z][a-zA-Z'’-]+$/.test(w));
    return words.length >= 2 && words.length <= 4 && l.length <= 40;
  });
  const companyLike =
    lines.find((l) => /inc\.?|llc|ltd\.?|corp\.?|company|co\.?$/i.test(l) && l !== nameLike) ??
    lines.find((l) => l !== nameLike && l !== email && l !== phone && !skip.test(l) && /^[A-Za-z][A-Za-z0-9 &.'-]+$/.test(l));
  return {
    name: nameLike ?? '',
    email,
    phone,
    company: companyLike ?? '',
  };
}

async function scanWithTesseract(file: File): Promise<Omit<ScanResult, 'source'>> {
  let worker: Awaited<ReturnType<typeof Tesseract.createWorker>> | null = null;
  try {
    worker = await Tesseract.createWorker('eng');
    const { data } = await worker.recognize(file);
    return parseCardText(data.text || '');
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const offline =
      (typeof navigator !== 'undefined' && navigator.onLine === false) ||
      /network|fetch|load|failed|cdn|jsdelivr|traineddata|importScripts/i.test(msg);
    if (offline) {
      throw new Error(
        'On-device OCR needs an internet connection on first run to download its language pack (~3 MB). Connect once and retry, or enter details manually.',
      );
    }
    throw err;
  } finally {
    if (worker) {
      await worker.terminate();
    }
  }
}

/**
 * Scan a business-card photo and extract contact details.
 * Uses Gemini (gemini-3.8-flash with gemini-3.5-flash-lite fallback) when a Gemini API key is configured,
 * otherwise falls back to on-device OCR (Tesseract.js) so scanning works with no key.
 */
export async function scanBusinessCard(file: File): Promise<ScanResult> {
  const key = getGeminiKey();
  if (key) {
    try {
      const r = await scanWithGemini(file, key);
      return { ...r, source: 'gemini' };
    } catch (e) {
      console.warn('Gemini scan failed, falling back to on-device OCR', e);
    }
  }
  const r = await scanWithTesseract(file);
  return { ...r, source: 'tesseract' };
}
