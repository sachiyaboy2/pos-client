import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeScanCode,
  findProductByScan,
  createScanDeduper,
} from "../src/barcodeMatcher.js";

const catalog = [
  { _id: "1", name: "Samba Rice", barcode: "0001001", sku: "GBM-RIC-SAMB-0001", active: true },
  { _id: "2", name: "Fresh Milk", barcode: "VZABCDEF123456", sku: "GBM-DAI-FRES-0002", active: true },
  { _id: "3", name: "Archived Item", barcode: "9999999", sku: "GBM-OLD-ARCH-0003", active: false },
];

test("normalizes scanner whitespace, CRLF and tabs", () => {
  assert.equal(normalizeScanCode("  0001001\r\n "), "0001001");
  assert.equal(normalizeScanCode("\tVZABCDEF123456\n"), "VZABCDEF123456");
});

test("matches exact barcode including leading zeroes, CI barcode, and SKU fallback", () => {
  const byExact = findProductByScan(catalog, "0001001");
  assert.equal(byExact.product._id, "1");
  assert.equal(byExact.matchedBy, "barcode");

  const byCi = findProductByScan(catalog, "vzabcdef123456");
  assert.equal(byCi.product._id, "2");
  assert.equal(byCi.matchedBy, "barcode");

  const bySku = findProductByScan(catalog, "gbm-ric-samb-0001");
  assert.equal(bySku.product._id, "1");
  assert.equal(bySku.matchedBy, "sku");
});

test("ignores archived products and returns null for unknown barcodes", () => {
  assert.equal(findProductByScan(catalog, "9999999"), null);
  assert.equal(findProductByScan(catalog, "UNKNOWN-CODE"), null);
  assert.equal(findProductByScan(catalog, "   "), null);
});

test("deduper suppresses duplicate scans within window and allows subsequent scans", () => {
  const isDup = createScanDeduper(250);
  assert.equal(isDup("0001001", 1000), false);
  assert.equal(isDup("0001001", 1100), true);
  assert.equal(isDup("0001001", 1300), false);
  assert.equal(isDup("0001002", 1310), false);
});
