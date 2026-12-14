import { PawPrint } from 'lucide-react';

export default function AuthLayout({ children }) {
  return (
    <div className="min-h-screen bg-background flex flex-col lg:flex-row">
      <div className="hidden lg:flex lg:w-5/12 bg-primary text-primary-foreground flex-col justify-between p-10">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-accent-foreground">
            <PawPrint className="h-6 w-6" />
          </div>
          <div>
            <span className="font-heading text-xl font-bold tracking-tight">PawStock</span>
            <p className="text-xs text-primary-foreground/75">Pet Retail Management Suite</p>
          </div>
        </div>

        <div className="space-y-4 max-w-md">
          <h2 className="font-heading text-3xl font-bold leading-tight">
            Built for Sri Lankan Pet Retail &amp; Veterinary Supply Stores.
          </h2>
          <p className="text-sm leading-relaxed text-primary-foreground/80">
            Manage multi-variant pet food, batch &amp; FEFO expiry tracking, Code 128 / EAN-13
            barcodes, POS checkout, supplier purchasing, and real-time LKR financial reporting
            in one unified workspace.
          </p>
        </div>

        <div className="flex items-center justify-between text-xs text-primary-foreground/70 border-t border-primary-foreground/15 pt-4">
          <span>Currency: LKR · Asia/Colombo</span>
          <span>MERN Architecture</span>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md">{children}</div>
      </div>
    </div>
  );
}
