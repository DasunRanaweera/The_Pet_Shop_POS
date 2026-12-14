import { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { Loader2, Save } from 'lucide-react';
import api from '@/services/api';
import { ENDPOINTS } from '@/services/endpoints';
import { setBusinessSettings } from '@/features/auth/authSlice';
import { PageHeader } from '@/components/common/PageHeader';
import { ErrorBanner } from '@/components/common/ErrorBanner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export default function SettingsPage() {
  const dispatch = useDispatch();
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get(ENDPOINTS.USERS.SETTINGS);
        const s = res.data.data;
        setForm({
          shopName: s.shopName || '',
          tagline: s.tagline || '',
          country: s.country || 'Sri Lanka',
          currency: s.currency || 'LKR',
          timezone: s.timezone || 'Asia/Colombo',
          phone: s.phone || '',
          email: s.email || '',
          address: s.address || '',
          taxRatePercent: String(s.taxRatePercent ?? 0),
          loyaltyEarnRateLkr: String(s.loyaltyEarnRateLkr ?? 100),
          expiryWarningDays: (s.expiryWarningDays || [30, 60, 90]).join(', '),
          receiptFooterMessage: s.receiptFooterMessage || '',
        });
      } catch (err) {
        setError(err.response?.data?.message || 'Failed to load business settings.');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const parsedDays = form.expiryWarningDays
        .split(',')
        .map((n) => Number(n.trim()))
        .filter((n) => Number.isInteger(n) && n > 0);

      const res = await api.put(ENDPOINTS.USERS.SETTINGS, {
        shopName: form.shopName,
        tagline: form.tagline,
        country: form.country,
        currency: form.currency,
        timezone: form.timezone,
        phone: form.phone,
        email: form.email,
        address: form.address,
        taxRatePercent: Number(form.taxRatePercent || 0),
        loyaltyEarnRateLkr: Number(form.loyaltyEarnRateLkr || 100),
        expiryWarningDays: parsedDays.length ? parsedDays : [30, 60, 90],
        receiptFooterMessage: form.receiptFooterMessage,
      });
      dispatch(setBusinessSettings(res.data.data));
      setSuccess('Business settings saved to MongoDB.');
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  if (loading || !form) {
    return (
      <div className="flex items-center justify-center py-12 text-muted-foreground">
        <Loader2 className="h-6 w-6 animate-spin mr-2" />
        Loading business configuration...
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title="Business Settings"
        description="Configure shop identity, Sri Lankan LKR currency, tax rate, and expiry alert windows."
        breadcrumbs={[{ label: 'Management', to: '/dashboard' }, { label: 'Settings' }]}
      />

      <ErrorBanner message={error} />
      {success && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {success}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Shop &amp; Regional Configuration</CardTitle>
          <CardDescription>
            Settings stored here control receipts, invoices, tax calculations, and expiry alerts.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="shopName">Shop Name *</Label>
                <Input
                  id="shopName"
                  required
                  value={form.shopName}
                  onChange={(e) => setForm({ ...form, shopName: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tagline">Tagline</Label>
                <Input
                  id="tagline"
                  value={form.tagline}
                  onChange={(e) => setForm({ ...form, tagline: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="phone">Contact Phone</Label>
                <Input
                  id="phone"
                  value={form.phone}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="email">Business Email</Label>
                <Input
                  id="email"
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="address">Shop Address</Label>
                <Input
                  id="address"
                  value={form.address}
                  onChange={(e) => setForm({ ...form, address: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="currency">Currency Code</Label>
                <Input
                  id="currency"
                  value={form.currency}
                  onChange={(e) => setForm({ ...form, currency: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="timezone">Timezone</Label>
                <Input
                  id="timezone"
                  value={form.timezone}
                  onChange={(e) => setForm({ ...form, timezone: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="taxRatePercent">POS Tax Rate (%)</Label>
                <Input
                  id="taxRatePercent"
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  value={form.taxRatePercent}
                  onChange={(e) => setForm({ ...form, taxRatePercent: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="expiryWarningDays">Expiry Warning Windows (days)</Label>
                <Input
                  id="expiryWarningDays"
                  placeholder="30, 60, 90"
                  value={form.expiryWarningDays}
                  onChange={(e) => setForm({ ...form, expiryWarningDays: e.target.value })}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="receiptFooterMessage">Receipt Thank-You Message</Label>
                <Input
                  id="receiptFooterMessage"
                  value={form.receiptFooterMessage}
                  onChange={(e) => setForm({ ...form, receiptFooterMessage: e.target.value })}
                />
              </div>
            </div>
            <div className="flex justify-end pt-2">
              <Button type="submit" disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save Settings
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
