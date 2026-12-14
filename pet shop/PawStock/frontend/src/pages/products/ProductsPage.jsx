import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Archive,
  Barcode,
  Edit2,
  Eye,
  Loader2,
  Package,
  Plus,
  Search,
} from 'lucide-react';
import api from '@/services/api';
import { ENDPOINTS } from '@/services/endpoints';
import { formatLKR } from '@/utils/format';
import { PageHeader } from '@/components/common/PageHeader';
import { ErrorBanner } from '@/components/common/ErrorBanner';
import { EmptyState } from '@/components/common/EmptyState';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { PaginationControls } from '@/components/common/PaginationControls';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

const PET_TYPES = ['Dogs', 'Cats', 'Birds', 'Fish', 'Rabbits', 'Dog', 'Cat', 'Bird', 'All Pets', 'Other Pets'];

export default function ProductsPage() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [brandId, setBrandId] = useState('');
  const [petType, setPetType] = useState('');
  const [stockStatus, setStockStatus] = useState('');
  const [page, setPage] = useState(1);

  const [archiveTarget, setArchiveTarget] = useState(null);
  const [archiving, setArchiving] = useState(false);

  useEffect(() => {
    Promise.all([
      api.get(ENDPOINTS.CATEGORIES, { params: { limit: 100 } }),
      api.get(ENDPOINTS.BRANDS, { params: { limit: 100 } }),
    ])
      .then(([catRes, brandRes]) => {
        setCategories(catRes.data.data || []);
        setBrands(brandRes.data.data || []);
      })
      .catch(() => {});
  }, []);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(ENDPOINTS.PRODUCTS.BASE, {
        params: {
          page,
          limit: 15,
          search: search || undefined,
          categoryId: categoryId || undefined,
          brandId: brandId || undefined,
          petType: petType || undefined,
          stockStatus: stockStatus || undefined,
        },
      });
      setProducts(res.data.data || []);
      setMeta(res.data.meta || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load products.');
    } finally {
      setLoading(false);
    }
  }, [page, search, categoryId, brandId, petType, stockStatus]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const handleArchiveOrDelete = async () => {
    if (!archiveTarget) return;
    setArchiving(true);
    try {
      await api.delete(`${ENDPOINTS.PRODUCTS.BASE}/${archiveTarget.id}`);
      setArchiveTarget(null);
      await loadProducts();
    } catch (err) {
      setArchiveTarget(null);
      setError(err.response?.data?.message || 'Unable to archive product.');
    } finally {
      setArchiving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Products & Variants"
        description="Manage pet food, supplements, grooming, accessories, multi-weight SKUs, and pricing."
        breadcrumbs={[{ label: 'Inventory', to: '/inventory' }, { label: 'Products' }]}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link to="/barcode">
                <Barcode className="h-4 w-4" />
                Barcode Center
              </Link>
            </Button>
            <Button asChild>
              <Link to="/products/new">
                <Plus className="h-4 w-4" />
                Add Product
              </Link>
            </Button>
          </>
        }
      />

      <ErrorBanner message={error} onRetry={loadProducts} />

      <Card>
        <CardContent className="p-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-2">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by name, SKU, or barcode..."
              className="pl-9"
              value={search}
              onChange={(e) => {
                setPage(1);
                setSearch(e.target.value);
              }}
            />
          </div>
          <select
            aria-label="Filter by category"
            className="h-10 rounded-md border border-input bg-card px-3 text-sm"
            value={categoryId}
            onChange={(e) => {
              setPage(1);
              setCategoryId(e.target.value);
            }}
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter by brand"
            className="h-10 rounded-md border border-input bg-card px-3 text-sm"
            value={brandId}
            onChange={(e) => {
              setPage(1);
              setBrandId(e.target.value);
            }}
          >
            <option value="">All Brands</option>
            {brands.map((b) => (
              <option key={b._id} value={b._id}>
                {b.name}
              </option>
            ))}
          </select>
          <div className="grid grid-cols-2 gap-2">
            <select
              aria-label="Filter by pet type"
              className="h-10 rounded-md border border-input bg-card px-2 text-sm"
              value={petType}
              onChange={(e) => {
                setPage(1);
                setPetType(e.target.value);
              }}
            >
              <option value="">All Pets</option>
              {PET_TYPES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by stock status"
              className="h-10 rounded-md border border-input bg-card px-2 text-sm"
              value={stockStatus}
              onChange={(e) => {
                setPage(1);
                setStockStatus(e.target.value);
              }}
            >
              <option value="">All Stock</option>
              <option value="in_stock">In Stock</option>
              <option value="low_stock">Low Stock</option>
              <option value="out_of_stock">Out of Stock</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <div className="flex items-center justify-center py-12 text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin mr-2" />
          Loading products...
        </div>
      ) : products.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No products match your filters"
          description="Register a new pet product with variants, SKUs, and barcodes."
          action={
            <Button asChild>
              <Link to="/products/new">Add Product</Link>
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-muted/60 text-xs uppercase text-muted-foreground border-b border-border">
                <tr>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Category / Brand</th>
                  <th className="px-4 py-3">Pet Type</th>
                  <th className="px-4 py-3">Variants &amp; Price Range</th>
                  <th className="px-4 py-3">Stock</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {products.map((p) => {
                  const prices = (p.variants || []).map((v) => v.sellingPriceLkr);
                  const minPrice = prices.length ? Math.min(...prices) : 0;
                  const maxPrice = prices.length ? Math.max(...prices) : 0;

                  return (
                    <tr key={p.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          {p.imageUrl ? (
                            <img
                              src={p.imageUrl}
                              alt={p.name}
                              className="h-10 w-10 rounded-lg object-cover border border-border"
                            />
                          ) : (
                            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-secondary text-primary">
                              <Package className="h-5 w-5" />
                            </div>
                          )}
                          <div>
                            <Link
                              to={`/products/${p.id}`}
                              className="font-semibold text-foreground hover:text-primary"
                            >
                              {p.name}
                            </Link>
                            <p className="text-xs text-muted-foreground">
                              {p.variants?.[0]?.sku || '—'}
                              {p.variantCount > 1 ? ` +${p.variantCount - 1} more` : ''}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium">{p.categoryId?.name || '—'}</p>
                        <p className="text-xs text-muted-foreground">{p.brandId?.name || 'Generic'}</p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="outline">{p.petType}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium">
                          {minPrice === maxPrice
                            ? formatLKR(minPrice)
                            : `${formatLKR(minPrice)} – ${formatLKR(maxPrice)}`}
                        </p>
                        <p className="text-xs text-muted-foreground">{p.variantCount} variant(s)</p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            p.totalStockQty === 0
                              ? 'destructive'
                              : p.variants?.some((v) => v.cachedStockQty <= v.reorderLevel)
                              ? 'warning'
                              : 'success'
                          }
                        >
                          {p.totalStockQty} units
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={p.isActive ? 'success' : 'destructive'}>
                          {p.isActive ? 'Active' : 'Archived'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right space-x-1.5">
                        <Button size="sm" variant="outline" asChild>
                          <Link to={`/products/${p.id}`}>
                            <Eye className="h-3.5 w-3.5" />
                          </Link>
                        </Button>
                        <Button size="sm" variant="outline" asChild>
                          <Link to={`/products/${p.id}/edit`}>
                            <Edit2 className="h-3.5 w-3.5" />
                          </Link>
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setArchiveTarget(p)}
                          title="Archive or delete"
                        >
                          <Archive className="h-3.5 w-3.5" />
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <PaginationControls
            page={meta.page}
            totalPages={meta.totalPages}
            total={meta.total}
            onPageChange={setPage}
          />
        </Card>
      )}

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onOpenChange={(open) => !open && setArchiveTarget(null)}
        title="Archive or Delete Product"
        description={`Remove "${archiveTarget?.name}"? Products with historical sales or stock movements will be safely archived instead of permanently deleted.`}
        confirmLabel="Proceed"
        loading={archiving}
        onConfirm={handleArchiveOrDelete}
      />
    </div>
  );
}
