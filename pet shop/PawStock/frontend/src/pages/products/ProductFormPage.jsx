import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Loader2, Plus, Save, Sparkles, Trash2, Upload } from 'lucide-react';
import api from '@/services/api';
import { ENDPOINTS } from '@/services/endpoints';
import { PageHeader } from '@/components/common/PageHeader';
import { ErrorBanner } from '@/components/common/ErrorBanner';
import { BarcodeRenderer } from '@/components/common/BarcodeRenderer';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const PET_TYPES = ['Dogs', 'Cats', 'Birds', 'Fish', 'Rabbits', 'All Pets', 'Other Pets'];

function createEmptyVariant() {
  return {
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
}

export default function ProductFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    name: '',
    description: '',
    categoryId: '',
    subcategory: '',
    brandId: '',
    manufacturer: '',
    petType: 'Dogs',
    imageUrl: '',
    storageRequirements: '',
    additionalInfo: '',
    isActive: true,
  });

  const [variants, setVariants] = useState([createEmptyVariant()]);

  useEffect(() => {
    Promise.all([
      api.get(ENDPOINTS.CATEGORIES, { params: { limit: 100 } }),
      api.get(ENDPOINTS.BRANDS, { params: { limit: 100 } }),
    ])
      .then(([catRes, brandRes]) => {
        const cats = catRes.data.data || [];
        setCategories(cats);
        setBrands(brandRes.data.data || []);
        if (!isEdit && cats.length > 0) {
          setForm((prev) => ({ ...prev, categoryId: prev.categoryId || cats[0]._id }));
        }
      })
      .catch((err) => {
        setError(err.response?.data?.message || 'Failed to load categories and brands.');
      });
  }, [isEdit]);

  useEffect(() => {
    if (!isEdit) return;
    (async () => {
      try {
        const res = await api.get(`${ENDPOINTS.PRODUCTS.BASE}/${id}`);
        const p = res.data.data;
        setForm({
          name: p.name || '',
          description: p.description || '',
          categoryId: p.categoryId?._id || p.categoryId || '',
          subcategory: p.subcategory || '',
          brandId: p.brandId?._id || p.brandId || '',
          manufacturer: p.manufacturer || '',
          petType: p.petType || 'Dogs',
          imageUrl: p.imageUrl || '',
          storageRequirements: p.storageRequirements || '',
          additionalInfo: p.additionalInfo || '',
          isActive: p.isActive ?? true,
        });
        setVariants(
          (p.variants || []).map((v) => ({
            id: v.id,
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
          }))
        );
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to load product.');
      } finally {
        setLoading(false);
      }
    })();
  }, [id, isEdit]);

  const handleVariantChange = (idx, field, value) => {
    setVariants((prev) => prev.map((v, i) => (i === idx ? { ...v, [field]: value } : v)));
  };

  const handleGenerateSku = async (idx) => {
    try {
      const res = await api.post(ENDPOINTS.BARCODES.GENERATE_SKU, {
        productName: form.name || 'PET',
        variantName: variants[idx]?.variantName || 'STD',
      });
      handleVariantChange(idx, 'sku', res.data.data.sku);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to generate SKU');
    }
  };

  const handleGenerateBarcode = async (idx) => {
    try {
      const format = variants[idx]?.barcodeType === 'EAN13' ? 'EAN13' : 'CODE128';
      const res = await api.post(ENDPOINTS.BARCODES.GENERATE, { format });
      handleVariantChange(idx, 'barcode', res.data.data.barcode);
      handleVariantChange(idx, 'barcodeType', res.data.data.barcodeType);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to generate barcode');
    }
  };

  const handleImageUpload = async (file) => {
    if (!file || !isEdit) return;
    setUploadingImage(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('image', file);
      const res = await api.post(`${ENDPOINTS.PRODUCTS.BASE}/${id}/image`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setForm((prev) => ({ ...prev, imageUrl: res.data.data.imageUrl }));
    } catch (err) {
      setError(err.response?.data?.message || 'Image upload failed.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');

    try {
      if (isEdit) {
        await api.put(`${ENDPOINTS.PRODUCTS.BASE}/${id}`, {
          ...form,
          brandId: form.brandId || null,
        });
        navigate(`/products/${id}`);
      } else {
        const res = await api.post(ENDPOINTS.PRODUCTS.BASE, {
          ...form,
          brandId: form.brandId || null,
          variants: variants.map((v) => ({
            variantName: v.variantName,
            sizeOrWeight: v.sizeOrWeight,
            sku: v.sku,
            barcode: v.barcode || undefined,
            barcodeType: v.barcodeType,
            costPriceLkr: Number(v.costPriceLkr || 0),
            sellingPriceLkr: Number(v.sellingPriceLkr || 0),
            wholesalePriceLkr: Number(v.wholesalePriceLkr || 0),
            reorderLevel: Number(v.reorderLevel || 5),
            hasExpiry: Boolean(v.hasExpiry),
          })),
        });
        navigate(`/products/${res.data.data.id}`);
      }
    } catch (err) {
      const apiErrors = err.response?.data?.errors;
      setError(apiErrors?.[0]?.message || err.response?.data?.message || 'Unable to save product.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12 text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin mr-2" />
        Loading product form...
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <PageHeader
        title={isEdit ? 'Edit Product' : 'Register New Product'}
        description="Define pet product details, image, and independent variants (SKU, barcode, LKR prices)."
        breadcrumbs={[
          { label: 'Products', to: '/products' },
          { label: isEdit ? 'Edit Product' : 'New Product' },
        ]}
        actions={
          <Button variant="outline" asChild>
            <Link to="/products">
              <ArrowLeft className="h-4 w-4" />
              Back to Products
            </Link>
          </Button>
        }
      />

      <ErrorBanner message={error} />

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Product Information</CardTitle>
            <CardDescription>Core catalog details shared across all variants.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="prod-name">Product Name *</Label>
              <Input
                id="prod-name"
                required
                placeholder="e.g., Royal Canin Maxi Puppy Food"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prod-cat">Category *</Label>
              <select
                id="prod-cat"
                required
                className="flex h-10 w-full rounded-md border border-input bg-card px-3 py-2 text-sm"
                value={form.categoryId}
                onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
              >
                <option value="">Select category</option>
                {categories.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prod-brand">Brand</Label>
              <select
                id="prod-brand"
                className="flex h-10 w-full rounded-md border border-input bg-card px-3 py-2 text-sm"
                value={form.brandId}
                onChange={(e) => setForm({ ...form, brandId: e.target.value })}
              >
                <option value="">Generic / Unbranded</option>
                {brands.map((b) => (
                  <option key={b._id} value={b._id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prod-pet">Pet Category *</Label>
              <select
                id="prod-pet"
                className="flex h-10 w-full rounded-md border border-input bg-card px-3 py-2 text-sm"
                value={form.petType}
                onChange={(e) => setForm({ ...form, petType: e.target.value })}
              >
                {PET_TYPES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prod-subcat">Subcategory</Label>
              <Input
                id="prod-subcat"
                placeholder="e.g., Dry Kibble"
                value={form.subcategory}
                onChange={(e) => setForm({ ...form, subcategory: e.target.value })}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prod-mfg">Manufacturer</Label>
              <Input
                id="prod-mfg"
                value={form.manufacturer}
                onChange={(e) => setForm({ ...form, manufacturer: e.target.value })}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prod-storage">Storage Instructions</Label>
              <Input
                id="prod-storage"
                placeholder="e.g., Store below 25°C away from moisture"
                value={form.storageRequirements}
                onChange={(e) => setForm({ ...form, storageRequirements: e.target.value })}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="prod-desc">Description</Label>
              <textarea
                id="prod-desc"
                rows={3}
                className="flex w-full rounded-md border border-input bg-card px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="prod-image-url">Product Image URL (or upload via Cloudinary)</Label>
              <div className="flex flex-wrap gap-2 items-center">
                <Input
                  id="prod-image-url"
                  placeholder="https://..."
                  className="flex-1"
                  value={form.imageUrl}
                  onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                />
                {isEdit && (
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border bg-card px-3 py-2 text-xs font-medium hover:bg-secondary/60">
                    {uploadingImage ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Upload className="h-4 w-4" />
                    )}
                    Upload to Cloudinary
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => handleImageUpload(e.target.files?.[0])}
                    />
                  </label>
                )}
              </div>
              {form.imageUrl && (
                <img
                  src={form.imageUrl}
                  alt="Preview"
                  className="mt-2 h-24 w-24 rounded-lg object-cover border border-border"
                />
              )}
            </div>
          </CardContent>
        </Card>

        {!isEdit && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Product Variants</CardTitle>
                <CardDescription>
                  Each variant has an independent SKU, barcode, LKR pricing, and reorder threshold.
                  New products start with 0 stock until received via GRN.
                </CardDescription>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setVariants((prev) => [...prev, createEmptyVariant()])}
              >
                <Plus className="h-4 w-4" />
                Add Variant
              </Button>
            </CardHeader>
            <CardContent className="space-y-5">
              {variants.map((v, idx) => (
                <div
                  key={idx}
                  className="rounded-xl border border-border bg-muted/25 p-4 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold">Variant #{idx + 1}</span>
                    {variants.length > 1 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-red-600"
                        onClick={() =>
                          setVariants((prev) => prev.filter((_, i) => i !== idx))
                        }
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </Button>
                    )}
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-1">
                      <Label>Variant Name *</Label>
                      <Input
                        required
                        placeholder="e.g., 3 KG Pack"
                        value={v.variantName}
                        onChange={(e) => handleVariantChange(idx, 'variantName', e.target.value)}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Size / Weight</Label>
                      <Input
                        placeholder="e.g., 3 kg"
                        value={v.sizeOrWeight}
                        onChange={(e) => handleVariantChange(idx, 'sizeOrWeight', e.target.value)}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>SKU *</Label>
                      <div className="flex gap-1.5">
                        <Input
                          required
                          placeholder="DOG-FOOD-3KG"
                          value={v.sku}
                          onChange={(e) => handleVariantChange(idx, 'sku', e.target.value)}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          title="Generate SKU"
                          onClick={() => handleGenerateSku(idx)}
                        >
                          <Sparkles className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <Label>Cost Price (LKR) *</Label>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        required
                        value={v.costPriceLkr}
                        onChange={(e) => handleVariantChange(idx, 'costPriceLkr', e.target.value)}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Selling Price (LKR) *</Label>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        required
                        value={v.sellingPriceLkr}
                        onChange={(e) =>
                          handleVariantChange(idx, 'sellingPriceLkr', e.target.value)
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Reorder Level</Label>
                      <Input
                        type="number"
                        min="0"
                        value={v.reorderLevel}
                        onChange={(e) => handleVariantChange(idx, 'reorderLevel', e.target.value)}
                      />
                    </div>

                    <div className="space-y-1">
                      <Label>Barcode Format</Label>
                      <select
                        className="flex h-10 w-full rounded-md border border-input bg-card px-3 py-2 text-sm"
                        value={v.barcodeType}
                        onChange={(e) => handleVariantChange(idx, 'barcodeType', e.target.value)}
                      >
                        <option value="CODE128">Code 128</option>
                        <option value="EAN13">EAN-13</option>
                        <option value="UPC">UPC-A</option>
                        <option value="INTERNAL">Internal</option>
                      </select>
                    </div>
                    <div className="space-y-1 sm:col-span-2">
                      <Label>Barcode (Manufacturer or Generated)</Label>
                      <div className="flex gap-2">
                        <Input
                          placeholder="Scan existing or click Generate"
                          value={v.barcode}
                          onChange={(e) => handleVariantChange(idx, 'barcode', e.target.value)}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => handleGenerateBarcode(idx)}
                        >
                          <Sparkles className="h-4 w-4" />
                          Generate
                        </Button>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={v.hasExpiry}
                        onChange={(e) => handleVariantChange(idx, 'hasExpiry', e.target.checked)}
                      />
                      Track batch expiry dates (FEFO)
                    </label>
                    {v.barcode && (
                      <div className="rounded-lg border border-border bg-white p-2">
                        <BarcodeRenderer value={v.barcode} format={v.barcodeType} height={34} />
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        <div className="flex justify-end gap-3">
          <Button type="button" variant="outline" onClick={() => navigate('/products')}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {isEdit ? 'Save Product Changes' : 'Create Product'}
          </Button>
        </div>
      </form>
    </div>
  );
}
