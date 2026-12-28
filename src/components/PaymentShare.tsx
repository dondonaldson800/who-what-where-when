import { useEffect, useState } from 'react';
import { CreditCard, Mail, Copy, ClipboardList, Settings2, X } from 'lucide-react';
import { toast } from 'sonner';

const KEY = 'index-payment-link-v2';

export type SavedLead = { id: string; name: string; email: string; value: number };

function isValidHttpsUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' && parsed.hostname.includes('.');
  } catch {
    return false;
  }
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      /* fall through to legacy textarea copy */
    }
  }
  try {
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(el);
    return ok;
  } catch {
    return false;
  }
}

export function PaymentShare({ lead, onClose }: { lead: SavedLead; onClose: () => void }) {
  const [link, setLink] = useState('');
  const [editing, setEditing] = useState(true);
  const [draft, setDraft] = useState('');

  useEffect(() => {
    try {
      const saved = (localStorage.getItem(KEY) ?? '').trim();
      if (saved && isValidHttpsUrl(saved)) {
        setLink(saved);
        setDraft(saved);
        setEditing(false);
      } else {
        setLink('');
        setDraft('');
        setEditing(true);
      }
    } catch {
      setLink('');
      setDraft('');
      setEditing(true);
    }
  }, []);

  function saveLink() {
    const v = draft.trim();
    if (!v) {
      try { localStorage.removeItem(KEY); } catch { /* storage unavailable */ }
      setLink('');
      setEditing(true);
      toast.success('Payment link cleared');
      return;
    }
    if (!isValidHttpsUrl(v)) {
      toast.error('Enter a valid https:// payment or invoice link (e.g. Stripe, Square, PayPal)');
      return;
    }
    try { localStorage.setItem(KEY, v); } catch { /* storage unavailable */ }
    setLink(v);
    setEditing(false);
    toast.success('Payment link saved on this device');
  }

  const firstName = lead.name.trim().split(/\s+/)[0] || lead.name;
  const amount = lead.value ? ` for $${lead.value.toLocaleString('en-US')}` : '';
  const subject = 'Your payment link';
  const body = `Hi ${firstName},\n\nGreat meeting you. You can complete payment${amount} here:\n${link}\n\nThanks!`;
  const emailText = `To: ${lead.email}\nSubject: ${subject}\n\n${body}`;
  const mailto = `mailto:${lead.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  async function copyLink() {
    const ok = await copyTextToClipboard(link);
    if (ok) toast.success('Payment link copied');
    else toast.error('Could not copy the link');
  }

  async function copyEmailText() {
    const ok = await copyTextToClipboard(emailText);
    if (ok) toast.success('Email text copied — paste into any mail or messaging app');
    else toast.error('Could not copy the email text');
  }

  return (
    <section className="mt-6 rounded-[2rem] border border-foreground p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-sm font-medium"><CreditCard className="h-4 w-4" /> Share payment link</p>
          <p className="mt-1 truncate text-sm text-muted-foreground">
            {link
              ? `Send ${lead.name} your payment link${amount}.`
              : `Add your business payment or invoice URL to share with ${lead.name}.`}
          </p>
        </div>
        <button type="button" onClick={onClose} aria-label="Dismiss" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-muted">
          <X className="h-5 w-5" />
        </button>
      </div>
      {editing ? (
        <div className="mt-4 flex flex-col gap-2">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            inputMode="url"
            autoCapitalize="none"
            autoCorrect="off"
            placeholder="https://buy.stripe.com/… or Square / PayPal URL"
            className="h-12 w-full rounded-2xl border border-input bg-background px-4 text-base outline-none focus:border-foreground"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={saveLink}
              className="h-12 flex-1 rounded-full border border-foreground text-sm font-medium hover:bg-foreground hover:text-background"
            >
              Save payment link
            </button>
            {link && (
              <button
                type="button"
                onClick={() => { setDraft(link); setEditing(false); }}
                className="h-12 rounded-full border border-input px-4 text-sm font-medium hover:border-foreground"
              >
                Cancel
              </button>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Enter your own business payment or invoice link (Stripe, Square, PayPal, etc.). It is saved on this device only.
          </p>
        </div>
      ) : (
        <div className="mt-4 flex flex-col gap-2">
          <div className="grid grid-cols-[1fr_auto_auto] gap-2">
            <a
              href={mailto}
              className="flex h-12 items-center justify-center gap-2 rounded-full border border-foreground text-sm font-medium hover:bg-foreground hover:text-background"
            >
              <Mail className="h-4 w-4" /> Email link
            </a>
            <button
              type="button"
              onClick={copyLink}
              aria-label="Copy payment link"
              title="Copy payment link"
              className="flex h-12 w-12 items-center justify-center rounded-full border border-input hover:border-foreground"
            >
              <Copy className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => { setDraft(link); setEditing(true); }}
              aria-label="Change payment link"
              title="Change payment link"
              className="flex h-12 w-12 items-center justify-center rounded-full border border-input hover:border-foreground"
            >
              <Settings2 className="h-4 w-4" />
            </button>
          </div>
          <button
            type="button"
            onClick={copyEmailText}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-full border border-input text-sm font-medium hover:border-foreground"
          >
            <ClipboardList className="h-4 w-4" /> Copy email text
          </button>
          <p className="text-xs text-muted-foreground">
            No email app on this device? Use Copy email text to paste into any mail or messaging app.
          </p>
        </div>
      )}
    </section>
  );
}
