import React, { useState, useRef, useLayoutEffect, useEffect } from "react";
import { describeQuantity } from "./quantity";
import { X, Upload, Package, ScanBarcode, Camera } from "lucide-react";
import { api, money, qty, date } from "./api";
import { CameraScanner } from "./BarcodeTools";
export function Picture({ image, className = "" }) {
  return (
    <img
      className={className}
      src={image?.url || "/product-placeholder.svg"}
      alt=""
      referrerPolicy="no-referrer"
      onError={(e) => {
        e.currentTarget.onerror = null;
        e.currentTarget.src = "/product-placeholder.svg";
      }}
    />
  );
}
export function Field({ label, children, ...props }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children || <input {...props} />}
    </label>
  );
}
export function Modal({ title, onClose, children }) {
  return (
    <div className="modal-backdrop">
      <section
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="section-head">
          <h2>{title}</h2>
          <button
            className="icon-button"
            onClick={onClose}
            aria-label="Close dialog"
          >
            <X size={20} />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}
export function ImageField({ value, onChange, onError }) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="image-field">
      <Picture image={value} />
      <div className="grow">
        <Field label="Direct HTTPS image URL">
          <input
            type="url"
            value={value?.url || ""}
            placeholder="https://example.com/product.jpg"
            onChange={(e) =>
              onChange({
                source: e.target.value ? "url" : "default",
                url: e.target.value,
                path: "",
              })
            }
          />
        </Field>
        <div className="row">
          <label className="button secondary">
            <Upload size={16} />
            {busy ? "Uploading…" : "Upload image"}
            <input
              hidden
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={busy}
              onChange={async (e) => {
                const file = e.target.files[0];
                if (!file) return;
                setBusy(true);
                try {
                  const body = new FormData();
                  body.append("image", file);
                  onChange(await api("/images", { method: "POST", body }));
                } catch (err) {
                  onError(err.message);
                } finally {
                  setBusy(false);
                  e.target.value = "";
                }
              }}
            />
          </label>
          <button
            type="button"
            className="text-button"
            onClick={() => onChange({ source: "default", url: "", path: "" })}
          >
            Use default
          </button>
        </div>
        <small>
          JPG, PNG or WebP · up to 2 MB. External links may stop working.
        </small>
      </div>
    </div>
  );
}
export function ProductForm({
  product,
  categories,
  units,
  onManageCategories,
  onManageUnits,
  onSave,
  onClose,
  onError,
  onNotice,
  existingProducts = [],
  busy,
}) {
  const [p, setP] = useState(
    product || {
      name: "",
      barcode: "",
      sku: "",
      brand: "",
      unit: "piece",
      categoryId: null,
      priceMinor: 0,
      costMinor: 0,
      taxBps: 0,
      stockMilli: 0,
      minStockMilli: 5000,
      image: { source: "default", url: "", path: "" },
      active: true,
    },
  );
  const set = (k, v) => setP((p) => ({ ...p, [k]: v }));
  const [scanning, setScanning] = useState(false);
  const [cameraScanning, setCameraScanning] = useState(false);
  const [barcodeError, setBarcodeError] = useState("");
  const scanInput = useRef(null);
  const barcodeField = useRef(null);
  const scanTimer = useRef(null);
  const duplicateBarcode = (raw) => {
    const code = String(raw || "").trim().toLocaleLowerCase();
    if (!code) return null;
    return existingProducts.find((item) =>
      String(item._id) !== String(product?._id || "") &&
      String(item.barcode || "").trim().toLocaleLowerCase() === code,
    ) || null;
  };
  const acceptBarcode = (raw) => {
    const code = String(raw || "").replace(/[\r\n\t]/g, "").trim();
    if (!code) {
      setBarcodeError("No barcode was received. Try scanning again.");
      return false;
    }
    if (duplicateBarcode(code)) {
      setBarcodeError("This barcode is already assigned to another product.");
      setScanning(false);
      setCameraScanning(false);
      if (scanTimer.current) clearTimeout(scanTimer.current);
      if (scanInput.current) scanInput.current.value = "";
      requestAnimationFrame(() => barcodeField.current?.focus());
      return false;
    }
    set("barcode", code);
    setBarcodeError("");
    setScanning(false);
    setCameraScanning(false);
    if (scanTimer.current) clearTimeout(scanTimer.current);
    if (scanInput.current) scanInput.current.value = "";
    requestAnimationFrame(() => barcodeField.current?.focus());
    onNotice?.("Barcode scanned and validated.");
    return true;
  };
  useEffect(() => () => {
    if (scanTimer.current) clearTimeout(scanTimer.current);
  }, []);
  const selectableCategories = (categories || []).filter(
    (c) => c.active || (product && String(c._id) === String(product.categoryId)),
  );
  const defaultUnits = (units?.defaults || [
    { symbol: "piece", name: "Piece", allowDecimal: false, legacy: false },
    { symbol: "kg", name: "Kilogram (kg)", allowDecimal: true, legacy: false },
    { symbol: "litre", name: "Litre (L)", allowDecimal: true, legacy: false },
    { symbol: "pack", name: "Pack", allowDecimal: false, legacy: false },
  ]).filter((u) => !u.legacy || (product && product.unit === u.symbol));
  const customUnits = (units?.custom || []).filter(
    (u) => u.active || (product && product.unit === u.symbol),
  );
  const selectedUnitMeta =
    [...defaultUnits, ...customUnits].find((u) => u.symbol === p.unit) || null;
  const allowDecimalStock = Boolean(
    selectedUnitMeta?.allowDecimal || ["kg", "g", "litre"].includes(p.unit),
  );
  return (
    <Modal title={product ? "Edit product" : "Add a product"} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (duplicateBarcode(p.barcode)) {
            setBarcodeError("This barcode is already assigned to another product.");
            return;
          }
          if (barcodeError) setBarcodeError("");
          onSave(p);
        }}
      >
        <div className="form-grid">
          <Field
            label="Product name"
            required
            value={p.name}
            onChange={(e) => set("name", e.target.value)}
          />
          <Field label="Barcode">
            <div className="row" style={{ gap: 8, alignItems: "stretch" }}>
              <input
                ref={barcodeField}
                aria-label="Barcode"
                value={p.barcode || ""}
                onChange={(e) => {
                  set("barcode", e.target.value);
                  setBarcodeError(duplicateBarcode(e.target.value) ? "This barcode is already assigned to another product." : "");
                }}
              />
              <button
                type="button"
                className="secondary"
                onClick={() => {
                  setBarcodeError("");
                  setScanning(true);
                  requestAnimationFrame(() => scanInput.current?.focus());
                }}
                aria-pressed={scanning}
                style={{ whiteSpace: "nowrap", flexShrink: 0 }}
              >
                <ScanBarcode size={15} /> Scan Barcode
              </button>
            </div>
            {scanning && (
              <div className="alert warning" role="status" style={{ marginTop: 8 }}>
                <span>Ready to scan barcode…</span>
                <input
                  ref={scanInput}
                  aria-label="Barcode scanner input"
                  autoComplete="off"
                  onChange={(e) => {
                    const value = e.target.value;
                    if (scanTimer.current) clearTimeout(scanTimer.current);
                    if (value) scanTimer.current = setTimeout(() => acceptBarcode(value), 180);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      e.preventDefault();
                      if (scanTimer.current) clearTimeout(scanTimer.current);
                      setScanning(false);
                      setBarcodeError("");
                      if (scanInput.current) scanInput.current.value = "";
                      requestAnimationFrame(() => barcodeField.current?.focus());
                    } else if (e.key === "Enter" || e.key === "Tab") {
                      e.preventDefault();
                      if (scanTimer.current) clearTimeout(scanTimer.current);
                      acceptBarcode(e.currentTarget.value);
                    }
                  }}
                  style={{ position: "fixed", left: -10000, top: 0, width: 1, height: 1, opacity: 0 }}
                />
                <button
                  type="button"
                  className="text-button"
                  onClick={() => {
                    if (scanTimer.current) clearTimeout(scanTimer.current);
                    setScanning(false);
                    setBarcodeError("");
                    if (scanInput.current) scanInput.current.value = "";
                    requestAnimationFrame(() => barcodeField.current?.focus());
                  }}
                >
                  Cancel
                </button>
              </div>
            )}
            {barcodeError && <small role="alert" style={{ color: "#b42318", marginTop: 4 }}>{barcodeError}</small>}
            <button
              type="button"
              className="text-button"
              onClick={() => {
                setBarcodeError("");
                setScanning(false);
                setCameraScanning(true);
              }}
              style={{ padding: "4px 0", fontSize: 12 }}
            >
              <Camera size={14} /> Use camera instead
            </button>
          </Field>
          <Field
            label="SKU (leave blank to auto-generate)"
            value={p.sku || ""}
            placeholder="SHOP-CAT-ITEM-0001"
            onChange={(e) => set("sku", e.target.value.toUpperCase())}
          />
          <Field
            label="Brand"
            value={p.brand || ""}
            onChange={(e) => set("brand", e.target.value)}
          />
          <Field label="Category">
            <select
              value={p.categoryId || ""}
              onChange={(e) => set("categoryId", e.target.value || null)}
            >
              <option value="">Uncategorized</option>
              {selectableCategories.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                  {!c.active ? " (inactive · preserved)" : ""}
                </option>
              ))}
            </select>
            {!selectableCategories.length && (
              <small style={{ marginTop: 4 }}>
                No active categories yet.{" "}
                {onManageCategories && (
                  <button
                    type="button"
                    className="text-button"
                    style={{ padding: 0, fontSize: 12 }}
                    onClick={onManageCategories}
                  >
                    Manage categories
                  </button>
                )}
              </small>
            )}
          </Field>
          <Field label="Unit">
            <select
              value={p.unit}
              disabled={!!product}
              onChange={(e) => set("unit", e.target.value)}
            >
              <optgroup label="Default System Units">
                {defaultUnits.map((u) => (
                  <option key={u.symbol} value={u.symbol}>
                    {u.name} ({u.symbol})
                  </option>
                ))}
              </optgroup>
              {customUnits.length > 0 && (
                <optgroup label="Custom Shop Units">
                  {customUnits.map((u) => (
                    <option key={u._id || u.symbol} value={u.symbol}>
                      {u.name} ({u.symbol}){!u.active ? " · inactive" : ""}
                    </option>
                  ))}
                </optgroup>
              )}
              {product &&
                !defaultUnits.some((u) => u.symbol === p.unit) &&
                !customUnits.some((u) => u.symbol === p.unit) && (
                  <option value={p.unit}>{p.unit} (preserved)</option>
                )}
            </select>
            {!product && onManageUnits && (
              <small style={{ marginTop: 4 }}>
                Need dozen, carton, or roll?{" "}
                <button
                  type="button"
                  className="text-button"
                  style={{ padding: 0, fontSize: 12 }}
                  onClick={onManageUnits}
                >
                  Manage units
                </button>
              </small>
            )}
          </Field>
          {[
            [`Selling price per 1 ${p.unit} (LKR)`, "priceMinor", 100],
            [`Purchase cost per 1 ${p.unit} (LKR)`, "costMinor", 100],
            ["Tax (%)", "taxBps", 100],
            [`Low-stock threshold (${p.unit})`, "minStockMilli", 1000],
            ...(!product
              ? [[`Opening stock (${p.unit})`, "stockMilli", 1000]]
              : []),
          ].map(([label, k, scale]) => (
            <Field
              key={k}
              label={label}
              type="number"
              min="0"
              step={
                scale === 1000
                  ? allowDecimalStock
                    ? "0.001"
                    : "1"
                  : "0.01"
              }
              required
              value={p[k] / scale}
              onChange={(e) =>
                set(k, Math.round(Number(e.target.value) * scale))
              }
            />
          ))}
          <Field label="Status">
            <select
              value={String(p.active)}
              onChange={(e) => set("active", e.target.value === "true")}
            >
              <option value="true">Active</option>
              <option value="false">Archived</option>
            </select>
          </Field>
        </div>
        <p className="quantity-help">
          For weighed products choose kg and enter the price for one kilogram.
          Cashiers can enter grams at checkout. Units are locked after creation
          to protect stock history. A barcode is optional.
        </p>
        {p.unit === "g" && (
          <div className="alert warning">
            Legacy gram-priced item: all rates and stock here are per gram. To
            switch to kg, reconcile stock and create a separate kg product.
          </div>
        )}
        <ImageField
          value={p.image}
          onChange={(v) => set("image", v)}
          onError={onError}
        />
        <button disabled={busy} className="primary wide">
          {busy ? "Saving…" : "Save product"}
        </button>
      </form>
      {cameraScanning && (
        <CameraScanner
          onDetected={acceptBarcode}
          onClose={() => setCameraScanning(false)}
        />
      )}
    </Modal>
  );
}
export function Receipt({ sale, onClose }) {
  const s = sale.shopSnapshot;
  const [paper, setPaper] = useState(s.receiptWidth || 80);
  const [fit, setFit] = useState(false);
  const [height, setHeight] = useState(200);
  const receiptRef = useRef(null);
  useLayoutEffect(() => {
    const el = receiptRef.current;
    if (!el) return;
    const measure = () =>
      setHeight(Math.ceil((el.scrollHeight * 25.4) / 96) + 3);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [paper, sale]);
  return (
    <div className="receipt-overlay">
      {fit && (
        <style>{`@media print { @page { size: ${paper}mm ${Math.max(50, height)}mm; margin: 0; } }`}</style>
      )}
      <div className="receipt-actions">
        <label>
          Paper width{" "}
          <select
            value={paper}
            onChange={(e) => setPaper(Number(e.target.value))}
          >
            <option value="80">80 mm</option>
            <option value="58">58 mm</option>
          </select>
        </label>
        <label className="receipt-fit">
          <input
            type="checkbox"
            checked={fit}
            onChange={(e) => setFit(e.target.checked)}
          />{" "}
          Fit PDF page height to bill
        </label>
        <button className="primary" onClick={() => window.print()}>
          Print / Save PDF
        </button>
        <button className="secondary" onClick={onClose}>
          Close
        </button>
      </div>
      <p className="receipt-instructions">
        Choose the same paper width in the printer driver. Print at 100% and
        turn off browser headers/footers. Bill height follows the items;
        physical roll feed/cutting depends on your driver.
      </p>
      <article
        ref={receiptRef}
        className="receipt"
        style={{ width: `${paper}mm`, padding: "4mm" }}
      >
        <header>
          {s.image?.url && <Picture image={s.image} />}
          <h2>{s.name}</h2>
          <p>{s.address}</p>
          <p>{s.phone}</p>
        </header>
        <hr />
        <p>{sale.invoice}{sale.source === "offline-sync" ? " · Offline sync" : ""}</p>
        <p>{date(sale.createdAt)}</p>
        <p>Cashier: {sale.cashierName}</p>
        {sale.refundStatus && sale.refundStatus !== "none" && (
          <p>
            Status:{" "}
            {sale.refundStatus === "full"
              ? "FULLY REFUNDED"
              : `PARTIALLY REFUNDED (${money(sale.refundedMinor)})`}
          </p>
        )}
        <hr />
        {sale.lines.map((l) => (
          <div key={l.productId} className="receipt-line">
            <b>{l.name}</b>
            <div>
              <span>
                {describeQuantity(l.qtyMilli, l.unit)} × {money(l.priceMinor)} /{" "}
                {l.unit}
              </span>
              <span>{money(l.totalMinor)}</span>
            </div>
            {l.discountMinor > 0 && (
              <small>Discount: {money(l.discountMinor)}</small>
            )}
            {l.taxMinor > 0 && (
              <small>
                Tax {l.taxBps / 100}%: {money(l.taxMinor)}
              </small>
            )}
          </div>
        ))}
        <hr />
        {[
          ["Subtotal", sale.subtotalMinor],
          ["Discount", -sale.discountMinor],
          ["Tax", sale.taxMinor],
          ["TOTAL", sale.totalMinor],
          ["Received", sale.receivedMinor],
          ["Change", sale.changeMinor],
        ].map(([l, v]) => (
          <div
            className={"receipt-total " + (l === "TOTAL" ? "grand" : "")}
            key={l}
          >
            <span>{l}</span>
            <b>{money(v)}</b>
          </div>
        ))}
        <p>
          Payment:{" "}
          {sale.paymentMethod === "card" ? "External card terminal" : "Cash"}
        </p>
        <hr />
        <footer>
          <p>{s.footer}</p>
          <p>Powered by VALYZA POS</p>
          <small>Every Sale, Simplified. · VEXA Studio</small>
        </footer>
      </article>
    </div>
  );
}
export function Empty({ text }) {
  return (
    <div className="empty">
      <Package size={32} />
      <p>{text}</p>
    </div>
  );
}
