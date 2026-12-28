import { useRef, useState } from 'react';
import { Camera, Image as ImageIcon, Loader2, X } from 'lucide-react';
import { toast } from 'sonner';
import { scanBusinessCard, type ScanResult } from '@/lib/ocr';

export function CardScanner({
  onScanned,
  hasGeminiKey,
}: {
  onScanned: (r: ScanResult) => void;
  hasGeminiKey: boolean;
}) {
  const cameraInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  const [scanning, setScanning] = useState(false);
  const [scanned, setScanned] = useState(false);

  async function handle(file: File | undefined) {
    if (!file || scanning) return;
    setScanning(true);
    try {
      const res = await scanBusinessCard(file);
      onScanned(res);
      setScanned(true);
      toast.success(
        res.source === 'gemini'
          ? 'Card scanned — check the details'
          : 'Card scanned on-device — check the details',
      );
    } catch (e) {
      console.error(e);
      const msg = e instanceof Error && e.message ? e.message : '';
      toast.error(
        msg.includes('On-device OCR')
          ? msg
          : "Couldn't read that card. Try again or type the details.",
      );
    } finally {
      setScanning(false);
      if (cameraInput.current) cameraInput.current.value = '';
      if (galleryInput.current) galleryInput.current.value = '';
    }
  }

  const labelBase =
    'flex h-14 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full border text-sm font-medium transition-colors select-none focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2';

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <label
          aria-disabled={scanning}
          className={`${labelBase} border-foreground hover:bg-foreground hover:text-background ${
            scanning ? 'pointer-events-none opacity-60' : ''
          }`}
        >
          <input
            ref={cameraInput}
            type="file"
            accept="image/*"
            capture="environment"
            disabled={scanning}
            className="sr-only"
            onChange={(e) => handle(e.target.files?.[0])}
          />
          {scanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
          <span>{scanning ? 'Reading…' : 'Take Photo'}</span>
        </label>

        <label
          aria-disabled={scanning}
          className={`${labelBase} border-input hover:border-foreground ${
            scanning ? 'pointer-events-none opacity-60' : ''
          }`}
        >
          <input
            ref={galleryInput}
            type="file"
            accept="image/*"
            disabled={scanning}
            className="sr-only"
            onChange={(e) => handle(e.target.files?.[0])}
          />
          {scanning ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageIcon className="h-4 w-4" />}
          <span>Choose Photo</span>
        </label>

        {scanned && !scanning && (
          <button
            type="button"
            onClick={() => setScanned(false)}
            aria-label="Clear scanned indicator"
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-input hover:border-foreground"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>
      <p className="text-xs text-muted-foreground">
        {hasGeminiKey
          ? 'Card reading uses Gemini (high accuracy).'
          : 'Card reading uses on-device OCR. Add a Gemini API key in Settings below for better accuracy.'}
      </p>
    </div>
  );
}
