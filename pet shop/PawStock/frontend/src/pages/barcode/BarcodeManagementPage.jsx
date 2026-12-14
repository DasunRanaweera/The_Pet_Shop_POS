import { useCallback, useEffect, useRef, useState } from 'react';
import { Barcode, Camera, Loader2, Plus, Printer, Search, Sparkles, Trash2 } from 'lucide-react';
import api from '@/services/api';
import { ENDPOINTS } from '@/services/endpoints';
import { formatLKR } from '@/utils/format';
import { PageHeader } from '@/components/common/PageHeader';
import { ErrorBanner } from '@/components/common/ErrorBanner';
import { BarcodeRenderer } from '@/components/common/BarcodeRenderer';
import { BarcodeScannerModal } from '@/components/common/BarcodeScannerModal';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';

export default function BarcodeManagementPage() {
  const scannerInputRef = useRef(null);
  const [scanCode, setScanCode] = useState('');
  const [scanResult, setScanResult] = useState(null);
  const [scanError, setScanError] = useState('');
  const [cameraOpen, setCameraOpen] = useState(false);

  const [variants, setVariants] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Label printing queue: { variantId, productName, variantName, sku, barcode, barcodeType, sellingPriceLkr, shopName, quantity }
  const [labelQueue, setLabelQueue] = useState([]);
  const [printableLabels, setPrintableLabels] = useState([]);
  const [preparingPrint, setPreparingPrint] = useState(false);

  const loadVariants = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get(ENDPOINTS.PRODUCTS.VARIANTS, {
        params: { search: search || undefined, limit: 50 },
      });
      setVariants(res.data.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load variants.');
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    loadVariants();
  }, [loadVariants]);

  const performLookup = useCallback(async (code) => {
    const trimmed = String(code || '').trim();
    if (!trimmed) return;
    setScanError('');
    setScanResult(null);
    try {
      const res = await api.get(ENDPOINTS.BARCODES.LOOKUP(trimmed));
      setScanResult(res.data.data);
    } catch (err) {
      setScanError(err.response?.data?.message || `No variant found for barcode "${trimmed}"`);
    }
  }, []);

  const handleScanSubmit = (e) => {
    e.preventDefault();
    performLookup(scanCode);
    setScanCode('');
  };

  const handleAssignGeneratedBarcode = async (variant, format = 'CODE128') => {
    setError('');
    try {
      const genRes = await api.post(ENDPOINTS.BARCODES.GENERATE, { format });
      const { barcode, barcodeType } = genRes.data.data;
      await api.put(`${ENDPOINTS.PRODUCTS.VARIANTS}/${variant.id}`, {
        barcode,
        barcodeType,
      });
      await loadVariants();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to assign barcode.');
    }
  };

  const addToPrintQueue = (v) => {
    if (!v.barcode) return;
    setLabelQueue((prev) => {
      const existing = prev.find((item) => item.variantId === v.id);
      if (existing) {
        return prev.map((item) =>
          item.variantId === v.id ? { ...item, quantity: item.quantity + 1 } : item
        );
      }
      return [
        ...prev,
        {
          variantId: v.id,
          productName: v.product?.name || v.variantName,
          variantName: v.variantName,
          sku: v.sku,
          barcode: v.barcode,
          barcodeType: v.barcodeType,
          sellingPriceLkr: v.sellingPriceLkr,
          quantity: 1,
        },
      ];
    });
  };

  const handleGeneratePrintableSheet = async () => {
    if (labelQueue.length === 0) return;
    setPreparingPrint(true);
    setError('');
    try {
      const res = await api.post(ENDPOINTS.BARCODES.LABELS, {
        items: labelQueue.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
      });
      const expanded = [];
      for (const lbl of res.data.data || []) {
        for (let k = 0; k < lbl.quantity; k += 1) {
          expanded.push({ ...lbl, key: `${lbl.variantId}-${k}` });
        }
      }
      setPrintableLabels(expanded);
      setTimeout(() => {
        window.print();
      }, 250);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to generate printable labels.');
    } finally {
      setPreparingPrint(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="print:hidden space-y-6">
        <PageHeader
          title="Barcode Management & Label Printing"
          description="Lookup variants with USB or camera scanners, generate unique Code 128 / EAN-13 barcodes, and print multi-label sheets."
          breadcrumbs={[{ label: 'Inventory', to: '/products' }, { label: 'Barcode Management' }]}
          actions={
            <Button variant="outline" onClick={() => setCameraOpen(true)}>
              <Camera className="h-4 w-4" />
              Camera Scanner
            </Button>
          }
        />

        <ErrorBanner message={error} onRetry={loadVariants} />

        {/* Dedicated Barcode Scanner Lookup */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Barcode className="h-5 w-5 text-primary" />
              USB Wedge &amp; Manual Barcode Lookup
            </CardTitle>
            <CardDescription>
              Focus the field below and scan with a USB barcode scanner (presses Enter automatically)
              or launch camera scanning.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleScanSubmit} className="flex flex-wrap gap-2">
              <Input
                ref={scannerInputRef}
                aria-label="Barcode scanner input"
                placeholder="Scan barcode here (e.g. 8901000001011)..."
                className="max-w-md font-mono"
                value={scanCode}
                onChange={(e) => setScanCode(e.target.value)}
              />
              <Button type="submit">Lookup Barcode</Button>
            </form>

            {scanError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                {scanError}
              </div>
            )}

            {scanResult && (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
                <div>
                  <p className="font-semibold text-foreground">
                    {scanResult.product?.name} — {scanResult.variantName}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    SKU: {scanResult.sku} · Price: {formatLKR(scanResult.sellingPriceLkr)} ·
                    Sellable Stock: {scanResult.sellableQty}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className="rounded-md bg-white p-1.5 border border-border">
                    <BarcodeRenderer
                      value={scanResult.barcode}
                      format={scanResult.barcodeType}
                      height={32}
                      width={1.3}
                    />
                  </div>
                  <Button size="sm" onClick={() => addToPrintQueue(scanResult)}>
                    <Plus className="h-3.5 w-3.5" />
                    Queue Label
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="grid gap-6 lg:grid-cols-3">
          {/* Variants Barcode Table */}
          <Card className="lg:col-span-2 overflow-hidden">
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle>Variant Barcodes</CardTitle>
                <CardDescription>Assign barcodes or queue labels for printing.</CardDescription>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search SKU, barcode, product..."
                  className="pl-9"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
            </CardHeader>

            {loading ? (
              <div className="flex items-center justify-center py-10 text-muted-foreground">
                <Loader2 className="h-5 w-5 animate-spin mr-2" />
                Loading variants...
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-muted/60 text-xs uppercase text-muted-foreground border-y border-border">
                    <tr>
                      <th className="px-4 py-2.5">Product / Variant</th>
                      <th className="px-4 py-2.5">Barcode</th>
                      <th className="px-4 py-2.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {variants.map((v) => (
                      <tr key={v.id}>
                        <td className="px-4 py-3">
                          <p className="font-medium">
                            {v.product?.name} · {v.variantName}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            SKU: {v.sku} · {formatLKR(v.sellingPriceLkr)}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          {v.barcode ? (
                            <BarcodeRenderer
                              value={v.barcode}
                              format={v.barcodeType}
                              height={28}
                              width={1.1}
                              fontSize={10}
                            />
                          ) : (
                            <Badge variant="warning">Unassigned</Badge>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right space-x-1.5">
                          {!v.barcode ? (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleAssignGeneratedBarcode(v, 'CODE128')}
                            >
                              <Sparkles className="h-3.5 w-3.5" />
                              Generate
                            </Button>
                          ) : (
                            <Button size="sm" variant="outline" onClick={() => addToPrintQueue(v)}>
                              <Plus className="h-3.5 w-3.5" />
                              Add Label
                            </Button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {/* Label Print Queue */}
          <Card>
            <CardHeader>
              <CardTitle>Print Label Queue ({labelQueue.length})</CardTitle>
              <CardDescription>
                Labels print with Shop Name, Product, Variant, Selling Price (LKR), SKU &amp; Barcode.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {labelQueue.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4">
                  Click &ldquo;Add Label&rdquo; on any barcoded variant to prepare a label print sheet.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {labelQueue.map((item) => (
                    <div
                      key={item.variantId}
                      className="flex items-center justify-between gap-2 rounded-lg border border-border p-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold truncate">{item.productName}</p>
                        <p className="text-muted-foreground">
                          {item.variantName} · {item.sku}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Input
                          type="number"
                          min="1"
                          max="200"
                          className="h-8 w-16 text-center"
                          value={item.quantity}
                          onChange={(e) => {
                            const qty = Math.max(1, Number(e.target.value || 1));
                            setLabelQueue((prev) =>
                              prev.map((q) =>
                                q.variantId === item.variantId ? { ...q, quantity: qty } : q
                              )
                            );
                          }}
                        />
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-red-600"
                          onClick={() =>
                            setLabelQueue((prev) =>
                              prev.filter((q) => q.variantId !== item.variantId)
                            )
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <Button
                className="w-full"
                disabled={labelQueue.length === 0 || preparingPrint}
                onClick={handleGeneratePrintableSheet}
              >
                {preparingPrint ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Printer className="h-4 w-4" />
                )}
                Print Labels
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Printable Label Sheet (Visible on print & preview below when populated) */}
      {printableLabels.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 pt-4 border-t border-border print:border-0 print:pt-0">
          {printableLabels.map((lbl) => (
            <div
              key={lbl.key}
              className="rounded-md border border-dashed border-gray-400 bg-white p-2.5 text-center text-black break-inside-avoid"
            >
              <p className="text-[10px] font-bold uppercase tracking-wider">{lbl.shopName}</p>
              <p className="text-xs font-semibold truncate">{lbl.productName}</p>
              <p className="text-[11px] text-gray-600">{lbl.variantName}</p>
              <div className="my-1 flex justify-center">
                <BarcodeRenderer
                  value={lbl.barcode}
                  format={lbl.barcodeType}
                  height={32}
                  width={1.2}
                  fontSize={10}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] font-semibold px-1">
                <span className="font-mono text-[10px]">{lbl.sku}</span>
                <span>{formatLKR(lbl.sellingPriceLkr)}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      <BarcodeScannerModal
        open={cameraOpen}
        onOpenChange={setCameraOpen}
        onDetected={(code) => performLookup(code)}
      />
    </div>
  );
}
