import { Outlet } from 'react-router-dom';
import { PawPrint } from 'lucide-react';

export default function CustomerLayout() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <header className="border-b border-border bg-card px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <PawPrint className="h-5 w-5 text-primary" />
          <span className="font-heading font-bold text-lg text-primary">PawStock Online</span>
        </div>
        <span className="text-xs text-muted-foreground">Sri Lanka Pet Care Storefront</span>
      </header>
      <main className="flex-1 p-6 max-w-6xl mx-auto w-full">
        <Outlet />
      </main>
    </div>
  );
}
