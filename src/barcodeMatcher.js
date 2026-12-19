/**
 * Cleanly normalizes a scanned barcode or SKU string from USB keyboard-wedge
 * scanners, camera decoders, or manual entry.
 */
export function normalizeScanCode(raw) {
  return String(raw || "")
    .replace(/[\r\n\t]+/g, "")
    .trim();
}

/**
 * Finds an active product by exact barcode first (preserving leading zeroes),
 * then case-insensitive barcode, then case-insensitive SKU.
 */
export function findProductByScan(products, rawCode) {
  const code = normalizeScanCode(rawCode);
  if (!code) return null;
  const active = (products || []).filter((p) => p && p.active);
  const exactBarcode = active.find((p) => p.barcode && p.barcode === code);
  if (exactBarcode) return { product: exactBarcode, matchedBy: "barcode" };

  const upper = code.toUpperCase();
  const ciBarcode = active.find(
    (p) => p.barcode && String(p.barcode).trim().toUpperCase() === upper,
  );
  if (ciBarcode) return { product: ciBarcode, matchedBy: "barcode" };

  const exactSku = active.find(
    (p) => p.sku && String(p.sku).trim().toUpperCase() === upper,
  );
  if (exactSku) return { product: exactSku, matchedBy: "sku" };

  return null;
}

/**
 * Creates a debounced duplicate-scan guard for noisy scanners that emit
 * the same barcode twice within a short window.
 */
export function createScanDeduper(windowMs = 250) {
  let lastCode = "";
  let lastAt = 0;
  return (rawCode, now = Date.now()) => {
    const code = normalizeScanCode(rawCode);
    if (!code) return true;
    if (code === lastCode && now - lastAt < windowMs) return true;
    lastCode = code;
    lastAt = now;
    return false;
  };
}
