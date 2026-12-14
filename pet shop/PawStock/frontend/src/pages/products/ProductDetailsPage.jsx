import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Edit2, Loader2, Package, Plus, Sparkles } from 'lucide-react';
import api from '@/services/api';
import { ENDPOINTS } from '@/services/endpoints';
import { formatLKR } from '@/utils/format';
import { PageHeader } from '@/components/common/PageHeader';
import { ErrorBanner } from '@/components/common/ErrorBanner';
import { BarcodeRenderer } from '@/components/common/BarcodeRenderer';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const INITIAL_VARIANT = {
  variantName: '',
  sizeOrWeight: '',
  sku: '',
  barcode: '',
  barcodeType: 'CODE128',
  costPriceLkr: '',
  sellingPriceLkr: '',
  wholesalePriceLkr: '0',
  reorderLevel: '5',
  hasExpiry: true,
};

export default function ProductDetailsPage() {
  const { id } = useParams();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [variantModalOpen, setVariantModalOpen] = useState(false);
  const [editingVariant, setEditingVariant] = useState(null);
  const [variantForm, setVariantForm] = useState(INITIAL_VARIANT);
  const [savingVariant, setSavingVariant] = useState(false);
  const [variantError, setVariantError] = useState('');

  const loadProduct = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(`${ENDPOINTS.PRODUCTS.BASE}/${id}`);
      setProduct(res.data.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load product details.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadProduct();
  }, [loadProduct]);

  const openAddVariant = () => {
    setEditingVariant(null);
    setVariantForm(INITIAL_VARIANT);
    setVariantError('');
    setVariantModalOpen(true);
  };

  const openEditVariant = (v) => {
    setEditingVariant(v);
    setVariantForm({
      variantName: v.variantName,
      sizeOrWeight: v.sizeOrWeight || '',
      sku: v.sku,
      barcode: v.barcode || '',
      barcodeType: v.barcodeType || 'CODE128',
      costPriceLkr: String(v.costPriceLkr),
      sellingPriceLkr: String(v.sellingPriceLkr),
      wholesalePriceLkr: String(v.wholesalePriceLkr || 0),
      reorderLevel: String(v.reorderLevel ?? 5),
      hasExpiry: Boolean(v.hasExpiry),
    });
    setVariantError('');
    setVariantModalOpen(true);
  };

  const handleGenerateBarcode = async () => {
    try {
      const format = variantForm.barcodeType === 'EAN13' ? 'EAN13' : 'CODE128';
      const res = await api.post(ENDPOINTS.BARCODES.GENERATE, { format });
      setVariantForm((prev) => ({
        ...prev,
        barcode: res.data.data.barcode,
        barcodeType: res.data.data.barcodeType,
      }));
    } catch (err) {
      setVariantError(err.response?.data?.message || 'Failed to generate barcode.');
    }
  };

  const handleSaveVariant = async (e) => {
    e.preventDefault();
    setSavingVariant(true);
    setVariantError('');
    try {
      const payload = {
        variantName: variantForm.variantName,
        sizeOrWeight: variantForm.sizeOrWeight,
        sku: variantForm.sku,
        barcode: variantForm.barcode || null,
        barcodeType: variantForm.barcodeType,
        costPriceLkr: Number(variantForm.costPriceLkr || 0),
        sellingPriceLkr: Number(variantForm.sellingPriceLkr || 0),
        wholesalePriceLkr: Number(variantForm.wholesalePriceLkr || 0),
        reorderLevel: Number(variantForm.reorderLevel || 5),
        hasExpiry: Boolean(variantForm.hasExpiry),
      };
      if (editingVariant) {
        await api.put(`${ENDPOINTS.PRODUCTS.VARIANTS}/${editingVariant.id}`, payload);
      } else {
        await api.post(`${ENDPOINTS.PRODUCTS.BASE}/${id}/variants`, payload);
      }
      setVariantModalOpen(false);
      await loadProduct();
    } catch (err) {
      setVariantError(err.response?.data?.message || 'Failed to save variant.');
    } finally {
      setSavingVariant(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12 text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin mr-2" />
        Loading product...
      </div>
    );
  }

  if (!product) {
    return <ErrorBanner message={error || 'Product not found'} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={product.name}
        description={product.description || 'Product catalog details and variant SKUs.'}
        breadcrumbs={[{ label: 'Products', to: '/products' }, { label: product.name }]}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link to="/products">
                <ArrowLeft className="h-4 w-4" />
                All Products
              </Link>
            </Button>
            <Button variant="outline" asChild>
              <Link to={`/products/${id}/edit`}>
                <Edit2 className="h-4 w-4" />
                Edit Product
              </Link>
            </Button>
            <Button onClick={openAddVariant}>
              <Plus className="h-4 w-4" />
              Add Variant
            </Button>
          </>
        }
      />

      <ErrorBanner message={error} onRetry={loadProduct} />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardContent className="p-5 space-y-4">
            {product.imageUrl ? (
              <img
                src={product.imageUrl}
                alt={product.name}
                className="w-full h-52 rounded-lg object-cover border border-border"
              />
            ) : (
              <div className="flex h-44 w-full items-center justify-center rounded-lg bg-secondary text-primary">
                <Package className="h-12 w-12" />
              </div>
            )}
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Category</span>
                <span className="font-medium">{product.categoryId?.name || '—'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Brand</span>
                <span className="font-medium">{product.brandId?.name || 'Generic'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Pet Type</span>
                <Badge variant="outline">{product.petType}</Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Status</span>
                <Badge variant={product.isActive ? 'success' : 'destructive'}>
                  {product.isActive ? 'Active' : 'Archived'}
                </Badge>
              </div>
              {product.storageRequirements && (
                <div className="pt-2 border-t border-border">
                  <p className="text-xs font-semibold uppercase text-muted-foreground">Storage</p>
                  <p className="text-xs mt-1">{product.storageRequirements}</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2 overflow-hidden">
          <CardHeader>
            <CardTitle>Variants &amp; Barcodes ({product.variants?.length || 0})</CardTitle>
            <CardDescription>
              Stock quantities reflect confirmed GRNs minus sales and write-offs.
            </CardDescription>
          </CardHeader>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-muted/60 text-xs uppercase text-muted-foreground border-y border-border">
                <tr>
                  <th className="px-4 py-3">Variant / SKU</th>
                  <th className="px-4 py-3">Cost / Sell (LKR)</th>
                  <th className="px-4 py-3">Stock</th>
                  <th className="px-4 py-3">Barcode</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {(product.variants || []).map((v) => (
                  <tr key={v.id}>
                    <td className="px-4 py-3">
                      <p className="font-medium">{v.variantName}</p>
                      <p className="font-mono text-xs text-muted-foreground">{v.sku}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-primary">{formatLKR(v.sellingPriceLkr)}</p>
                      <p className="text-xs text-muted-foreground">
                        Cost: {formatLKR(v.costPriceLkr)}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        variant={
                          v.cachedStockQty === 0
                            ? 'destructive'
                            : v.cachedStockQty <= v.reorderLevel
                            ? 'warning'
                            : 'success'
                        }
                      >
                        {v.cachedStockQty} in stock
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      {v.barcode ? (
                        <BarcodeRenderer value={v.barcode} format={v.barcodeType} height={32} width={1.2} />
                      ) : (
                        <span className="text-xs text-muted-foreground">Not assigned</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button size="sm" variant="outline" onClick={() => openEditVariant(v)}>
                        <Edit2 className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      </div>

      <Dialog open={variantModalOpen} onOpenChange={setVariantModalOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingVariant ? 'Edit Variant' : 'Add Product Variant'}</DialogTitle>
            <DialogDescription>
              Configure independent SKU, barcode, LKR pricing, and expiry tracking.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveVariant} className="space-y-3">
            {variantError && (
              <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {variantError}
              </div>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Variant Name *</Label>
                <Input
                  required
                  value={variantForm.variantName}
                  onChange={(e) => setVariantForm({ ...variantForm, variantName: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>SKU *</Label>
                <Input
                  required
                  value={variantForm.sku}
                  onChange={(e) => setVariantForm({ ...variantForm, sku: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Cost Price (LKR) *</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={variantForm.costPriceLkr}
                  onChange={(e) => setVariantForm({ ...variantForm, costPriceLkr: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Selling Price (LKR) *</Label>
                <Input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  value={variantForm.sellingPriceLkr}
                  onChange={(e) =>
                    setVariantForm({ ...variantForm, sellingPriceLkr: e.target.value })
                  }
                />
              </div>
              <div className="space-y-1">
                <Label>Barcode Format</Label>
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-card px-3 text-sm"
                  value={variantForm.barcodeType}
                  onChange={(e) => setVariantForm({ ...variantForm, barcodeType: e.target.value })}
                >
                  <option value="CODE128">Code 128</option>
                  <option value="EAN13">EAN-13</option>
                  <option value="UPC">UPC-A</option>
                  <option value="INTERNAL">Internal</option>
                </select>
              </div>
              <div className="space-y-1">
                <Label>Reorder Level</Label>
                <Input
                  type="number"
                  min="0"
                  value={variantForm.reorderLevel}
                  onChange={(e) => setVariantForm({ ...variantForm, reorderLevel: e.target.value })}
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label>Barcode</Label>
                <div className="flex gap-2">
                  <Input
                    value={variantForm.barcode}
                    onChange={(e) => setVariantForm({ ...variantForm, barcode: e.target.value })}
                  />
                  <Button type="button" variant="outline" onClick={handleGenerateBarcode}>
                    <Sparkles className="h-4 w-4" />
                    Generate
                  </Button>
                </div>
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={variantForm.hasExpiry}
                onChange={(e) => setVariantForm({ ...variantForm, hasExpiry: e.target.checked })}
              />
              Track batch expiry dates (FEFO)
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setVariantModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={savingVariant}>
                {savingVariant && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Variant
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
