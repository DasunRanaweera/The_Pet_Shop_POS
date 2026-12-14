import { useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader } from '@zxing/browser';
import { Camera, Loader2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export function BarcodeScannerModal({ open, onOpenChange, onDetected, title = 'Scan Barcode' }) {
  const videoRef = useRef(null);
  const controlsRef = useRef(null);
  const [status, setStatus] = useState('idle');
  const [error, setError] = useState('');
  const [manualCode, setManualCode] = useState('');

  useEffect(() => {
    if (!open) {
      if (controlsRef.current) {
        controlsRef.current.stop();
        controlsRef.current = null;
      }
      setStatus('idle');
      setError('');
      return;
    }

    let cancelled = false;
    const reader = new BrowserMultiFormatReader();

    async function startCamera() {
      if (!navigator?.mediaDevices?.getUserMedia) {
        setError('Camera access is unavailable in this browser. Use a USB scanner or enter manually.');
        return;
      }
      setStatus('starting');
      setError('');
      try {
        const controls = await reader.decodeFromVideoDevice(
          undefined,
          videoRef.current,
          (result) => {
            if (result && !cancelled) {
              const code = result.getText();
              onDetected(code);
              onOpenChange(false);
            }
          }
        );
        if (!cancelled) {
          controlsRef.current = controls;
          setStatus('scanning');
        } else {
          controls.stop();
        }
      } catch (err) {
        if (!cancelled) {
          setStatus('error');
          setError(
            err?.message || 'Unable to access camera. Please allow camera permission or enter barcode manually.'
          );
        }
      }
    }

    startCamera();

    return () => {
      cancelled = true;
      if (controlsRef.current) {
        controlsRef.current.stop();
        controlsRef.current = null;
      }
    };
  }, [open, onDetected, onOpenChange]);

  const handleManualSubmit = (e) => {
    e.preventDefault();
    if (!manualCode.trim()) return;
    onDetected(manualCode.trim());
    setManualCode('');
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Camera className="h-5 w-5 text-primary" />
            {title}
          </DialogTitle>
          <DialogDescription>
            Point your webcam at a Code 128, EAN-13, or UPC barcode, or enter the code below.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="relative overflow-hidden rounded-lg border border-border bg-black/90 aspect-video flex items-center justify-center">
            <video ref={videoRef} className="h-full w-full object-cover" muted playsInline />
            {status === 'starting' && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-white text-xs gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                Initializing camera...
              </div>
            )}
          </div>

          {error && (
            <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              {error}
            </div>
          )}

          <form onSubmit={handleManualSubmit} className="flex gap-2">
            <Input
              placeholder="Or type / scan barcode manually..."
              value={manualCode}
              onChange={(e) => setManualCode(e.target.value)}
            />
            <Button type="submit" size="sm">
              Lookup
            </Button>
          </form>
        </div>
      </DialogContent>
    </Dialog>
  );
}
