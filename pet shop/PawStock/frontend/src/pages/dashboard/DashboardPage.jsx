import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Boxes,
  CalendarClock,
  DollarSign,
  Package,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
  UserPlus,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import api from '@/services/api';
import { ENDPOINTS } from '@/services/endpoints';
import { formatDate, formatLKR } from '@/utils/format';
import { PageHeader } from '@/components/common/PageHeader';
import { StatCard } from '@/components/common/StatCard';
import { ErrorBanner } from '@/components/common/ErrorBanner';
import { EmptyState } from '@/components/common/EmptyState';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

const DATE_RANGES = [
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: 'last7days', label: 'Last 7 Days' },
  { key: 'last30days', label: 'Last 30 Days' },
  { key: 'thisMonth', label: 'This Month' },
];

export default function DashboardPage() {
  const [range, setRange] = useState('thisMonth');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = useCallback(async (selectedRange) => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(ENDPOINTS.REPORTS.DASHBOARD, {
        params: { range: selectedRange },
      });
      setData(res.data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load dashboard metrics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard(range);
  }, [range, loadDashboard]);

  const kpis = data?.kpis || {};
  const charts = data?.charts || { dailySales: [], salesByCategory: [] };
  const alerts = data?.alerts || { lowStockItems: [], expiringBatches: [] };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Business Overview"
        description="Live inventory, sales, and expiry insights backed by MongoDB."
        breadcrumbs={[{ label: 'Overview' }, { label: 'Dashboard' }]}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => loadDashboard(range)}
              disabled={loading}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Button size="sm" asChild>
              <Link to="/employees">
                <UserPlus className="h-3.5 w-3.5" />
                Manage Staff
              </Link>
            </Button>
          </>
        }
      />

      {/* Date Range Filters */}
      <div className="flex flex-wrap items-center gap-2">
        {DATE_RANGES.map((item) => (
          <Button
            key={item.key}
            size="sm"
            variant={range === item.key ? 'default' : 'outline'}
            onClick={() => setRange(item.key)}
          >
            {item.label}
          </Button>
        ))}
      </div>

      <ErrorBanner message={error} onRetry={() => loadDashboard(range)} />

      {/* KPI Cards */}
      {loading && !data ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <Skeleton key={idx} className="h-28 w-full rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Active Products"
            value={kpis.totalProducts ?? 0}
            subtitle={`${kpis.totalVariants ?? 0} registered SKUs`}
            icon={Package}
          />
          <StatCard
            title="Inventory Valuation"
            value={formatLKR(kpis.inventoryCostValue)}
            subtitle={`${kpis.totalInventoryQty ?? 0} total units on hand`}
            icon={Boxes}
            tone="success"
          />
          <StatCard
            title="Today's Sales"
            value={formatLKR(kpis.todaySales)}
            subtitle={`${kpis.todayOrders ?? 0} completed orders`}
            icon={DollarSign}
            tone="accent"
          />
          <StatCard
            title="Monthly Sales"
            value={formatLKR(kpis.monthlySales)}
            subtitle={`Gross profit today: ${formatLKR(kpis.todayGrossProfit)}`}
            icon={TrendingUp}
          />
          <StatCard
            title="Low-Stock SKUs"
            value={kpis.lowStockCount ?? 0}
            subtitle="At or below reorder level"
            icon={AlertTriangle}
            tone={kpis.lowStockCount > 0 ? 'warning' : 'default'}
          />
          <StatCard
            title="Near-Expiry Batches"
            value={kpis.nearExpiryCount ?? 0}
            subtitle={`Expired batches: ${kpis.expiredCount ?? 0}`}
            icon={CalendarClock}
            tone={kpis.nearExpiryCount > 0 || kpis.expiredCount > 0 ? 'danger' : 'default'}
          />
          <StatCard
            title="Pending Purchase Orders"
            value={kpis.pendingPurchaseOrdersCount ?? 0}
            subtitle={`Payables: ${formatLKR(kpis.outstandingSupplierPayments)}`}
            icon={ShoppingBag}
          />
          <StatCard
            title="Period Expenses"
            value={formatLKR(kpis.totalExpenses)}
            subtitle={`Period gross profit: ${formatLKR(kpis.rangeGrossProfit)}`}
            icon={DollarSign}
          />
        </div>
      )}

      {/* Charts Section */}
      <div className="grid gap-6 lg:grid-cols-7">
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Daily Revenue vs Cost</CardTitle>
            <CardDescription>Sales revenue and batch COGS over the selected period</CardDescription>
          </CardHeader>
          <CardContent>
            {charts.dailySales.length === 0 ? (
              <EmptyState
                icon={TrendingUp}
                title="No completed sales in this period"
                description="Once POS or online sales are recorded, daily revenue and profit trends will appear here."
              />
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={charts.dailySales}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                    <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip formatter={(val) => formatLKR(val)} />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      name="Revenue"
                      stroke="#1B4332"
                      fill="#D8E8DF"
                      strokeWidth={2}
                    />
                    <Area
                      type="monotone"
                      dataKey="cost"
                      name="COGS"
                      stroke="#E76F51"
                      fill="#FDE8E1"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Sales by Category</CardTitle>
            <CardDescription>Top-performing pet retail categories</CardDescription>
          </CardHeader>
          <CardContent>
            {charts.salesByCategory.length === 0 ? (
              <EmptyState
                icon={Package}
                title="No category sales yet"
                description="Category breakdowns populate automatically as items sell through POS."
              />
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={charts.salesByCategory}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                    <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip formatter={(val) => formatLKR(val)} />
                    <Bar dataKey="revenue" name="Revenue" fill="#1B4332" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Live Alerts: Low Stock & Expiry Batches */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>Low-Stock Alerts</span>
              <Badge variant={alerts.lowStockItems.length ? 'warning' : 'success'}>
                {alerts.lowStockItems.length} flagged
              </Badge>
            </CardTitle>
            <CardDescription>Variants at or below configured reorder level</CardDescription>
          </CardHeader>
          <CardContent>
            {alerts.lowStockItems.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4">
                All active product variants are above their reorder thresholds.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {alerts.lowStockItems.map((item) => (
                  <div key={item.id} className="flex items-center justify-between py-2.5 text-sm">
                    <div>
                      <p className="font-medium text-foreground">
                        {item.productName} · {item.variantName}
                      </p>
                      <p className="text-xs text-muted-foreground">SKU: {item.sku}</p>
                    </div>
                    <div className="text-right">
                      <Badge variant="warning">
                        {item.stockQty} / {item.reorderLevel} min
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center justify-between">
              <span>Expiry Warnings</span>
              <Badge variant={alerts.expiringBatches.length ? 'destructive' : 'success'}>
                {alerts.expiringBatches.length} batches
              </Badge>
            </CardTitle>
            <CardDescription>Active batches nearing expiration (FEFO priority)</CardDescription>
          </CardHeader>
          <CardContent>
            {alerts.expiringBatches.length === 0 ? (
              <p className="text-sm text-muted-foreground py-4">
                No batches are within the configured expiry warning window.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {alerts.expiringBatches.map((batch) => (
                  <div key={batch.id} className="flex items-center justify-between py-2.5 text-sm">
                    <div>
                      <p className="font-medium text-foreground">
                        {batch.productName} ({batch.variantName})
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Batch {batch.batchNumber} · {batch.remainingQty} units left
                      </p>
                    </div>
                    <Badge variant="destructive">{formatDate(batch.expiryDate)}</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
