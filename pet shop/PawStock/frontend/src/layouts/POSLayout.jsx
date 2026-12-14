import { Link, Outlet } from 'react-router-dom';
import { ArrowLeft, PawPrint } from 'lucide-react';

export default function POSLayout() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="h-14 border-b border-border bg-primary text-primary-foreground px-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-md bg-primary-foreground/10 px-2.5 py-1.5 text-xs font-medium hover:bg-primary-foreground/20"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Admin
          </Link>
          <div className="flex items-center gap-2">
            <PawPrint className="h-4 w-4 text-accent" />
            <span className="font-heading font-bold">PawStock POS Terminal</span>
          </div>
        </div>
        <span className="text-xs text-primary-foreground/80">Colombo Flagship · LKR</span>
      </header>
      <main className="flex-1 p-4">
        <Outlet />
      </main>
    </div>
  );
}
