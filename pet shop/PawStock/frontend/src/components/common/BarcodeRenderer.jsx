import { useEffect, useRef, useState } from 'react';
import JsBarcode from 'jsbarcode';

export function BarcodeRenderer({
  value,
  format = 'CODE128',
  height = 44,
  width = 1.6,
  displayValue = true,
  fontSize = 12,
  className = '',
}) {
  const svgRef = useRef(null);
  const [renderError, setRenderError] = useState(false);

  useEffect(() => {
    if (!svgRef.current || !value) return;
    setRenderError(false);

    const jsBarcodeFormat =
      format === 'EAN13'
        ? 'EAN13'
        : format === 'UPC'
        ? 'UPC'
        : 'CODE128';

    try {
      JsBarcode(svgRef.current, String(value), {
        format: jsBarcodeFormat,
        height,
        width,
        displayValue,
        fontSize,
        margin: 4,
        background: '#ffffff',
        lineColor: '#111827',
      });
    } catch {
      // Fallback to CODE128 if user entered a non-standard manufacturer code under EAN13/UPC
      try {
        JsBarcode(svgRef.current, String(value), {
          format: 'CODE128',
          height,
          width,
          displayValue,
          fontSize,
          margin: 4,
          background: '#ffffff',
          lineColor: '#111827',
        });
      } catch {
        setRenderError(true);
      }
    }
  }, [value, format, height, width, displayValue, fontSize]);

  if (!value) {
    return <span className="text-xs text-muted-foreground">No barcode assigned</span>;
  }

  if (renderError) {
    return <span className="font-mono text-xs text-muted-foreground">{value}</span>;
  }

  return <svg ref={svgRef} className={className} />;
}
