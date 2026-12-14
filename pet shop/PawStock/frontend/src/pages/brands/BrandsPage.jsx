import { useCallback, useEffect, useState } from 'react';
import { Award, Edit2, Loader2, Plus, Search, Trash2, Upload } from 'lucide-react';
import api from '@/services/api';
import { ENDPOINTS } from '@/services/endpoints';
import { PageHeader } from '@/components/common/PageHeader';
import { ErrorBanner } from '@/components/common/ErrorBanner';
import { EmptyState } from '@/components/common/EmptyState';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

const INITIAL_FORM = {
  name: '',
  manufacturer: '',
  country: '',
  description: '',
  logoUrl: '',
  isActive: true,
};

export default function BrandsPage() {
  const [brands, setBrands] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [uploadingId, setUploadingId] = useState(null);

  const loadBrands = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(ENDPOINTS.BRANDS, {
        params: { search: search || undefined, limit: 100 },
      });
      setBrands(res.data.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load brands.');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadBrands();
  }, [loadBrands]);

  const openCreate = () => {
    setEditing(null);
    setForm(INITIAL_FORM);
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (b) => {
    setEditing(b);
    setForm({
      name: b.name,
      manufacturer: b.manufacturer || '',
      country: b.country || '',
      description: b.description || '',
      logoUrl: b.logoUrl || '',
      isActive: b.isActive,
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setFormError('');
    try {
      if (editing) {
        await api.put(`${ENDPOINTS.BRANDS}/${editing._id}`, form);
      } else {
        await api.post(ENDPOINTS.BRANDS, form);
      }
      setModalOpen(false);
      await loadBrands();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Unable to save brand.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = async (brandId, file) => {
    if (!file) return;
    setUploadingId(brandId);
    setError('');
    try {
      const fd = new FormData();
      fd.append('logo', file);
      await api.post(`${ENDPOINTS.BRANDS}/${brandId}/logo`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      await loadBrands();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to upload brand logo.');
    } finally {
      setUploadingId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`${ENDPOINTS.BRANDS}/${deleteTarget._id}`);
      setDeleteTarget(null);
      await loadBrands();
    } catch (err) {
      setDeleteTarget(null);
      setError(err.response?.data?.message || 'Unable to delete brand.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Product Brands"
        description="Manage pet food and supply brands, manufacturers, and brand logos."
        breadcrumbs={[{ label: 'Inventory', to: '/products' }, { label: 'Brands' }]}
        actions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Add Brand
          </Button>
        }
      />

      <ErrorBanner message={error} onRetry={loadBrands} />

      <Card>
        <CardContent className="p-4">
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search brands or manufacturers..."
              className="pl-9"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <div className="flex items-center justify-center py-12 text-muted-foreground">
          <Loader2 className="h-6 w-6 animate-spin mr-2" />
          Loading brands...
        </div>
      ) : brands.length === 0 ? (
        <EmptyState
          icon={Award}
          title="No brands found"
          description="Register brands such as Royal Canin, Pedigree, or Whiskas."
          action={<Button onClick={openCreate}>Add Brand</Button>}
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-muted/60 text-xs uppercase text-muted-foreground border-b border-border">
                <tr>
                  <th className="px-4 py-3">Brand</th>
                  <th className="px-4 py-3">Manufacturer / Origin</th>
                  <th className="px-4 py-3">Products</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {brands.map((b) => (
                  <tr key={b._id} className="hover:bg-muted/30">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {b.logoUrl ? (
                          <img
                            src={b.logoUrl}
                            alt={b.name}
                            className="h-9 w-9 rounded-md object-cover border border-border"
                          />
                        ) : (
                          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-secondary text-primary font-bold text-xs">
                            {b.name.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <p className="font-medium text-foreground">{b.name}</p>
                          {b.description && (
                            <p className="text-xs text-muted-foreground">{b.description}</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {b.manufacturer || '—'} {b.country ? `(${b.country})` : ''}
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant="secondary">{b.productCount || 0} products</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={b.isActive ? 'success' : 'destructive'}>
                        {b.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-border bg-card px-2.5 py-1.5 text-xs font-medium hover:bg-secondary/60">
                          {uploadingId === b._id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Upload className="h-3.5 w-3.5" />
                          )}
                          Logo
                          <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            className="hidden"
                            onChange={(e) => handleLogoUpload(b._id, e.target.files?.[0])}
                          />
                        </label>
                        <Button size="sm" variant="outline" onClick={() => openEdit(b)}>
                          <Edit2 className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-red-600 hover:text-red-700"
                          onClick={() => setDeleteTarget(b)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Brand' : 'Add Brand'}</DialogTitle>
            <DialogDescription>Manage brand details and manufacturer information.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-3">
            {formError && (
              <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {formError}
              </div>
            )}
            <div className="space-y-1">
              <Label htmlFor="brand-name">Brand Name *</Label>
              <Input
                id="brand-name"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="brand-mfg">Manufacturer</Label>
                <Input
                  id="brand-mfg"
                  value={form.manufacturer}
                  onChange={(e) => setForm({ ...form, manufacturer: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="brand-country">Country</Label>
                <Input
                  id="brand-country"
                  value={form.country}
                  onChange={(e) => setForm({ ...form, country: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="brand-desc">Description</Label>
              <Input
                id="brand-desc"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
              />
              Active brand
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                {editing ? 'Save Brand' : 'Create Brand'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete or Deactivate Brand"
        description={`Remove "${deleteTarget?.name}"? Brands linked to products will be deactivated automatically.`}
        confirmLabel="Proceed"
        loading={deleting}
        onConfirm={handleDelete}
      />
    </div>
  );
}
