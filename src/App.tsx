import { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';
import { Toaster } from 'sonner';
import { computeSummary, deleteLead, loadLeads, type Lead, type Summary } from '@/lib/leads';
import { getGeminiKey, setUserGeminiKey } from '@/lib/ocr';
import { RevenueHeader } from '@/components/RevenueHeader';
import { LeadForm } from '@/components/LeadForm';
import { LeadsList } from '@/components/LeadsList';
import { PaymentShare, type SavedLead } from '@/components/PaymentShare';

const EVENT_KEY = 'lead-capture-event';
const BUILD_GEMINI_KEY = ((import.meta.env.VITE_GEMINI_API_KEY as string | undefined) ?? '').trim();

function useDebounce<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

function PrivacyModal({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="privacy-policy-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-4 sm:items-center"
      onClick={onClose}
    >
      <div
        className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-3xl bg-background p-6 text-foreground shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="privacy-policy-title" className="text-lg font-semibold">Privacy Policy</h2>
            <p className="text-xs text-muted-foreground">Index · com.donsempire.whowhatwherewhen</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close privacy policy"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full hover:bg-muted"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-3 text-sm text-muted-foreground">
          <p>
            <strong className="text-foreground">On-device storage:</strong> All leads, notes, event names, your optional
            business payment link, and your optional Gemini API key are stored locally on your device only. We do not
            operate servers that collect your contacts and no account is required.
          </p>
          <p>
            <strong className="text-foreground">Business card scanning:</strong> By default, scanning runs on-device via
            Tesseract.js (downloading the ~3 MB English OCR data once from jsDelivr). If you configure a Google Gemini
            API key, downscaled card photos are sent directly from your device to Google&apos;s Gemini API solely to
            extract contact fields.
          </p>
          <p>
            <strong className="text-foreground">Camera &amp; photos:</strong> Accessed only when you tap Take Photo or
            Choose Photo. Images are never uploaded to developer servers.
          </p>
          <p>
            <strong className="text-foreground">No ads or tracking:</strong> Index contains no advertising SDKs, no
            cross-app tracking, and does not sell personal data.
          </p>
          <p>
            <strong className="text-foreground">Contact:</strong>{' '}
            <a href="mailto:dondonaldson800@gmail.com" className="underline underline-offset-2">
              dondonaldson800@gmail.com
            </a>
          </p>
        </div>

        <div className="mt-5 flex items-center justify-between gap-2 border-t border-border pt-4">
          <a
            href="./privacy-policy.html"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-medium text-foreground underline underline-offset-2"
          >
            Open full document
          </a>
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-full border border-foreground px-5 text-sm font-medium hover:bg-foreground hover:text-background"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [event, setEvent] = useState('');
  const debouncedEvent = useDebounce(event, 400);
  const [lastLead, setLastLead] = useState<SavedLead | null>(null);
  const [geminiKey, setGeminiKey] = useState('');
  const [privacyOpen, setPrivacyOpen] = useState(false);

  const geminiConfigured = geminiKey.trim().length > 0 || BUILD_GEMINI_KEY.length > 0;

  const reload = useCallback((ev: string) => {
    const all = loadLeads();
    setLeads(all);
    setSummary(computeSummary(all, ev));
  }, []);

  useEffect(() => {
    try { setEvent(localStorage.getItem(EVENT_KEY) ?? ''); } catch { /* storage unavailable */ }
    setGeminiKey(getGeminiKey());
    reload('');
  }, [reload]);

  useEffect(() => { reload(debouncedEvent); }, [reload, debouncedEvent]);

  const changeEvent = (v: string) => {
    setEvent(v);
    try { localStorage.setItem(EVENT_KEY, v); } catch { /* storage unavailable */ }
  };

  const onSaved = () => {
    reload(event);
  };

  const onDelete = (id: string) => {
    deleteLead(id);
    reload(event);
  };

  const saveGeminiKey = (v: string) => {
    setGeminiKey(v);
    setUserGeminiKey(v);
  };

  return (
    <div
      className="min-h-screen bg-background text-foreground"
      style={{
        paddingTop: 'env(safe-area-inset-top)',
        paddingBottom: 'env(safe-area-inset-bottom)',
        paddingLeft: 'env(safe-area-inset-left)',
        paddingRight: 'env(safe-area-inset-right)',
      }}
    >
      <main className="mx-auto max-w-md px-5 pt-6">
        <header className="mb-5">
          <h1 className="text-3xl font-semibold tracking-[-0.04em]">New lead</h1>
          <p className="mt-1 text-sm text-muted-foreground">Capture a contact in under a minute.</p>
        </header>
        <RevenueHeader summary={summary} loading={false} />
        {lastLead && <PaymentShare key={lastLead.id} lead={lastLead} onClose={() => setLastLead(null)} />}
        <div className="mt-8">
          <LeadForm
            event={event}
            onEventChange={changeEvent}
            hasGeminiKey={geminiConfigured}
            onSaved={(_value, _priority, _type, lead) => { setLastLead(lead); onSaved(); }}
          />
        </div>

        <section className="mt-2 pb-6">
          <h2 className="text-lg font-semibold">Saved leads</h2>
          <LeadsList leads={leads} onDelete={onDelete} />
        </section>

        <section className="mt-2 pb-10">
          <h2 className="text-lg font-semibold">Settings</h2>
          <label className="mt-3 block">
            <span className="mb-2 block text-sm font-medium">
              Gemini API key <span className="text-muted-foreground">(optional — improves card reading)</span>
            </span>
            <input
              type="password"
              className="h-14 w-full rounded-2xl border border-input bg-background px-4 text-base outline-none transition-colors placeholder:text-muted-foreground focus:border-foreground"
              placeholder="Paste your Gemini API key"
              autoComplete="off"
              value={geminiKey}
              onChange={(e) => saveGeminiKey(e.target.value)}
            />
            <span className="mt-1.5 block text-xs text-muted-foreground">
              {geminiConfigured
                ? 'Gemini card reading is on. The key stays on this device.'
                : 'No key set — card reading uses on-device OCR instead. The key stays on this device.'}
            </span>
          </label>
          <div className="mt-5 flex items-center justify-between gap-3 border-t border-border pt-4 text-xs text-muted-foreground">
            <span>Index · Leads stay on this device.</span>
            <button
              type="button"
              onClick={() => setPrivacyOpen(true)}
              className="inline-flex items-center gap-1.5 font-medium text-foreground underline underline-offset-2"
            >
              <ShieldCheck className="h-3.5 w-3.5" /> Privacy Policy
            </button>
          </div>
        </section>
      </main>
      {privacyOpen && <PrivacyModal onClose={() => setPrivacyOpen(false)} />}
      <Toaster position="top-center" offset="calc(env(safe-area-inset-top, 0px) + 12px)" />
    </div>
  );
}
