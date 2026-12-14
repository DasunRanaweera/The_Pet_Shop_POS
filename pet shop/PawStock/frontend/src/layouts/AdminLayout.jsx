import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  Award,
  BadgePercent,
  BarChart3,
  Barcode,
  Bell,
  Boxes,
  Building2,
  ClipboardCheck,
  CreditCard,
  FileText,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  PawPrint,
  Receipt,
  RotateCcw,
  Settings,
  ShoppingBag,
  ShoppingCart,
  Store,
  TrendingUp,
  Truck,
  UserCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { logoutUser } from '@/features/auth/authSlice';
import { ROLE_LABELS } from '@/utils/format';
import { cn } from '@/utils/cn';
import { Badge } from '@/components/ui/badge';

const NAV_SECTIONS = [
  {
    title: 'OVERVIEW',
    items: [
      { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard, perm: 'dashboard:view' },
    ],
  },
  {
    title: 'INVENTORY',
    items: [
      { label: 'Products', to: '/products', icon: Package, perm: 'products:read' },
      { label: 'Categories', to: '/categories', icon: FolderTree, perm: 'products:read' },
      { label: 'Brands', to: '/brands', icon: Award, perm: 'products:read' },
      { label: 'Inventory Overview', to: '/inventory', icon: Boxes, perm: 'inventory:read' },
      { label: 'Stock Movements', to: '/inventory/movements', icon: ArrowLeftRight, perm: 'inventory:read' },
      { label: 'Barcode Management', to: '/barcode', icon: Barcode, perm: 'barcode:manage' },
      { label: 'Expiry Management', to: '/inventory/expiry', icon: AlertTriangle, perm: 'inventory:read' },
    ],
  },
  {
    title: 'PURCHASING',
    items: [
      { label: 'Suppliers', to: '/suppliers', icon: Truck, perm: 'suppliers:read' },
      { label: 'Purchase Orders', to: '/purchases', icon: ShoppingBag, perm: 'purchases:read' },
      { label: 'Goods Receiving', to: '/grn', icon: ClipboardCheck, perm: 'grn:manage' },
      { label: 'Supplier Payments', to: '/suppliers/payments', icon: Wallet, perm: 'payments:read' },
    ],
  },
  {
    title: 'SALES',
    items: [
      { label: 'POS Terminal', to: '/pos', icon: ShoppingCart, perm: 'pos:access' },
      { label: 'Sales History', to: '/sales', icon: Activity, perm: 'sales:read_all' },
      { label: 'Invoices', to: '/invoices', icon: FileText, perm: 'sales:read_all' },
      { label: 'Returns', to: '/returns', icon: RotateCcw, perm: 'returns:manage' },
      { label: 'Customers', to: '/customers', icon: Users, perm: 'customers:read' },
    ],
  },
  {
    title: 'FINANCE',
    items: [
      { label: 'Financial Dashboard', to: '/finance', icon: TrendingUp, perm: 'finance:view' },
      { label: 'Expenses', to: '/expenses', icon: Receipt, perm: 'expenses:manage' },
      { label: 'Payments', to: '/payments', icon: CreditCard, perm: 'payments:read' },
      { label: 'Profit & Loss', to: '/finance/profit-loss', icon: BarChart3, perm: 'reports:financial' },
    ],
  },
  {
    title: 'MANAGEMENT',
    items: [
      { label: 'Employees', to: '/employees', icon: UserCheck, perm: 'employees:manage' },
      { label: 'Offers', to: '/offers', icon: BadgePercent, perm: 'offers:manage' },
      { label: 'Reports', to: '/reports', icon: BarChart3, perm: 'reports:sales' },
      { label: 'Notifications', to: '/notifications', icon: Bell, perm: 'notifications:read' },
      { label: 'Settings', to: '/settings', icon: Settings, perm: 'settings:manage' },
    ],
  },
];

export default function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const { user, permissions, businessSettings } = useSelector((state) => state.auth);
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const canAccess = (perm) => {
    if (!perm) return true;
    if (user?.role === 'super_admin') return true;
    return permissions.includes(perm);
  };

  const handleLogout = async () => {
    await dispatch(logoutUser());
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-background flex">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-64 bg-primary text-primary-foreground flex flex-col transition-transform duration-200 lg:static lg:translate-x-0',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex h-16 items-center justify-between px-5 border-b border-primary-foreground/15">
          <Link to="/dashboard" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-accent-foreground">
              <PawPrint className="h-5 w-5" />
            </div>
            <div>
              <span className="font-heading text-lg font-bold tracking-tight block leading-none">
                PawStock
              </span>
              <span className="text-[11px] text-primary-foreground/70">
                {businessSettings?.currency || 'LKR'} Retail Suite
              </span>
            </div>
          </Link>
          <button
            type="button"
            className="lg:hidden rounded-md p-1 hover:bg-primary-foreground/10"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {NAV_SECTIONS.map((section) => {
            const visibleItems = section.items.filter((item) => canAccess(item.perm));
            if (visibleItems.length === 0) return null;
            return (
              <div key={section.title}>
                <p className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-primary-foreground/55">
                  {section.title}
                </p>
                <div className="space-y-0.5">
                  {visibleItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        end={item.to === '/dashboard' || item.to === '/inventory' || item.to === '/finance'}
                        onClick={() => setSidebarOpen(false)}
                        className={({ isActive }) =>
                          cn(
                            'flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                            isActive
                              ? 'bg-accent text-accent-foreground shadow-sm'
                              : 'text-primary-foreground/85 hover:bg-primary-foreground/10 hover:text-primary-foreground'
                          )
                        }
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{item.label}</span>
                      </NavLink>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="border-t border-primary-foreground/15 p-3">
          <div className="rounded-lg bg-primary-foreground/10 px-3 py-2.5 text-xs">
            <div className="flex items-center gap-2 font-medium">
              <Store className="h-3.5 w-3.5 text-accent" />
              <span className="truncate">{businessSettings?.shopName || 'PawStock Colombo'}</span>
            </div>
            <p className="mt-0.5 text-[11px] text-primary-foreground/70">
              {businessSettings?.timezone || 'Asia/Colombo'}
            </p>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-card/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation"
              className="lg:hidden rounded-md border border-border p-2 text-foreground hover:bg-muted"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="hidden sm:flex items-center gap-2 text-xs text-muted-foreground">
              <Building2 className="h-4 w-4 text-primary" />
              <span className="font-medium text-foreground">
                {businessSettings?.shopName || 'PawStock Pet Shop'}
              </span>
              <span>·</span>
              <span>Sri Lanka (LKR)</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {canAccess('pos:access') && (
              <Link
                to="/pos"
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground shadow-sm hover:bg-accent/90 transition-colors"
              >
                <ShoppingCart className="h-3.5 w-3.5" />
                Open POS
              </Link>
            )}

            <div className="relative">
              <button
                type="button"
                aria-label="Notifications"
                onClick={() => setNotifOpen((prev) => !prev)}
                className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-foreground hover:bg-muted"
              >
                <Bell className="h-4 w-4" />
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-xl border border-border bg-card p-4 shadow-lg z-50">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-semibold">Alerts &amp; Notifications</span>
                    <Link
                      to="/notifications"
                      onClick={() => setNotifOpen(false)}
                      className="text-xs font-medium text-primary hover:underline"
                    >
                      View all
                    </Link>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Real-time Socket.IO alerts for low stock, near expiry, and purchase orders appear
                    here.
                  </p>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2.5 border-l border-border pl-3">
              <div className="hidden md:block text-right">
                <p className="text-sm font-semibold leading-none text-foreground">{user?.name}</p>
                <Badge variant="secondary" className="mt-1 text-[10px] px-1.5 py-0">
                  {ROLE_LABELS[user?.role] || user?.role}
                </Badge>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                title="Sign out"
                className="flex h-9 items-center gap-1.5 rounded-lg border border-border px-2.5 text-xs font-medium text-foreground hover:bg-muted"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
