import { useEffect, useRef } from 'react';
import JsBarcode from 'jsbarcode';

export const BarcodeDisplay = ({ value, height = 42, width = 1.6, displayValue = true }) => {
  const svgRef = useRef(null);

  useEffect(() => {
    if (svgRef.current && value) {
      try {
        JsBarcode(svgRef.current, String(value), {
          format: 'CODE128',
          width,
          height,
          displayValue,
          fontSize: 12,
          margin: 4,
          background: 'transparent',
          lineColor: 'currentColor',
        });
      } catch {
        // Ignore invalid barcode characters
      }
    }
  }, [value, height, width, displayValue]);

  if (!value) return null;
  return <svg ref={svgRef} className="max-w-full text-slate-900 dark:text-slate-100" />;
};
