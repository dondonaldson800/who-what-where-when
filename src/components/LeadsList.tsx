import { useState } from 'react';
import { Download, Mail, Phone, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { money } from '@/lib/format';
import type { Lead } from '@/lib/leads';

function csvEscape(value: string | number | null | undefined): string {
  const s = value == null ? '' : String(value);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function buildCsv(leads: Lead[]): string {
  const headers = ['Name', 'Email', 'Phone', 'Company', 'Type', 'Priority', 'Deal Value', 'Event', 'Notes', 'Created At'];
  const rows = leads.map((l) => [
    l.name,
    l.email,
    l.phone,
    l.company,
    l.type,
    l.priority,
    l.dealValue ?? '',
    l.event,
    l.notes,
    l.createdAt,
  ]);
  return [headers, ...rows].map((row) => row.map(csvEscape).join(',')).join('\r\n');
}

export function LeadsList({ leads, onDelete }: { leads: Lead[]; onDelete: (id: string) => void }) {
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  function exportCsv() {
    if (leads.length === 0) return;
    try {
      const csv = buildCsv(leads);
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const date = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `index-leads-${date}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success(`Exported ${leads.length} ${leads.length === 1 ? 'lead' : 'leads'} to CSV`);
    } catch (err) {
      console.error(err);
      toast.error('Could not export CSV on this device');
    }
  }

  if (leads.length === 0) {
    return (
      <p className="mt-2 text-sm text-muted-foreground">No leads saved yet. Scan a card or fill in the form above.</p>
    );
  }

  return (
    <div className="mt-3 flex flex-col gap-3">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex h-10 items-center gap-1.5 rounded-full border border-input px-4 text-xs font-medium hover:border-foreground"
        >
          <Download className="h-3.5 w-3.5" /> Export CSV
        </button>
      </div>
      <ul className="flex flex-col gap-3">
        {leads.map((l) => {
          const telHref = `tel:${l.phone.replace(/[^\d+]/g, '')}`;
          const isConfirming = confirmingId === l.id;
          return (
            <li key={l.id} className="rounded-2xl border border-border p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{l.name}</p>
                  {l.company && <p className="truncate text-sm text-muted-foreground">{l.company}</p>}
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                    <a
                      href={`mailto:${l.email}`}
                      className="inline-flex min-w-0 items-center gap-1 text-muted-foreground underline decoration-border underline-offset-2 hover:text-foreground"
                    >
                      <Mail className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{l.email}</span>
                    </a>
                    <a
                      href={telHref}
                      className="inline-flex items-center gap-1 text-muted-foreground underline decoration-border underline-offset-2 hover:text-foreground"
                    >
                      <Phone className="h-3.5 w-3.5 shrink-0" />
                      <span>{l.phone}</span>
                    </a>
                  </div>
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    {l.type} · {l.priority}
                    {l.event ? ` · ${l.event}` : ''}
                    {l.dealValue != null ? ` · ${money(l.dealValue)}` : ''}
                  </p>
                  {l.notes && <p className="mt-1.5 text-sm">{l.notes}</p>}
                </div>

                {!isConfirming && (
                  <button
                    type="button"
                    onClick={() => setConfirmingId(l.id)}
                    aria-label={`Delete ${l.name}`}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-input hover:border-destructive hover:text-destructive"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>

              {isConfirming && (
                <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-muted px-3 py-2 text-xs">
                  <span className="font-medium">Delete {l.name}?</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmingId(null)}
                      className="h-8 rounded-full border border-input bg-background px-3 font-medium hover:border-foreground"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmingId(null);
                        onDelete(l.id);
                        toast.success(`${l.name} deleted`);
                      }}
                      className="h-8 rounded-full bg-destructive px-3 font-medium text-white hover:opacity-90"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
