import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import JsBarcode from "jsbarcode";
import { Camera, Printer, X } from "lucide-react";
import { money } from "./api";
import "./barcode-tools.css";

const printableCode = (code) =>
  typeof code === "string" &&
  code.trim().length > 0 &&
  /^[\x20-\x7e]+$/.test(code);

function barcodeGeometry(code, width) {
  if (!printableCode(code))
    return { error: "Use a printable ASCII barcode (no control characters)." };
  try {
    const encoded = {};
    JsBarcode(encoded, code, {
      format: "CODE128",
      width: 1,
      height: 40,
      displayValue: false,
      margin: 10,
    });
    const bars = encoded.encodings.reduce(
      (sum, item) => sum + item.data.length,
      0,
    );
    const modules = bars + 20; // Ten-module quiet zones on both sides.
    const moduleMm = Math.min(0.4, (width - 4) / modules);
    if (moduleMm < 0.25)
      return {
        error: `Barcode is too long for this label. Use at least ${Math.ceil(modules * 0.25 + 4)} mm width or a shorter internal barcode.`,
      };
    return { widthMm: modules * moduleMm, modules };
  } catch {
    return { error: "This barcode cannot be encoded as Code 128." };
  }
}

function BarcodeLabel({ product, labelWidth, labelHeight, showPrice }) {
  const svg = useRef(null);
  const geometry = barcodeGeometry(product.barcode, labelWidth);
  useEffect(() => {
    if (!svg.current || geometry.error) return;
    JsBarcode(svg.current, product.barcode, {
      format: "CODE128",
      width: 1,
      height: 40,
      displayValue: false,
      marginLeft: 10,
      marginRight: 10,
      marginTop: 0,
      marginBottom: 0,
      lineColor: "#000000",
      background: "#ffffff",
    });
    const naturalWidth = Number(svg.current.getAttribute("width"));
    const naturalHeight = Number(svg.current.getAttribute("height"));
    svg.current.setAttribute("viewBox", `0 0 ${naturalWidth} ${naturalHeight}`);
    svg.current.setAttribute("preserveAspectRatio", "none");
    svg.current.setAttribute("width", `${geometry.widthMm}mm`);
    // Reserve space for all three text rows, their gaps and the label padding.
    svg.current.setAttribute(
      "height",
      `${Math.max(8, labelHeight - (showPrice ? 17 : 13))}mm`,
    );
  }, [
    product.barcode,
    labelWidth,
    labelHeight,
    showPrice,
    geometry.error,
    geometry.widthMm,
  ]);
  return (
    <article
      className="vz-print-label"
      style={{ width: `${labelWidth}mm`, height: `${labelHeight}mm` }}
    >
      <div className="vz-label-name">{product.name}</div>
      {showPrice && (
        <div className="vz-label-price">
          {money(product.priceMinor)} / {product.unit}
        </div>
      )}
      {geometry.error ? (
        <div className="vz-label-error">Does not fit</div>
      ) : (
        <svg ref={svg} role="img" aria-label={`Barcode ${product.barcode}`} />
      )}
      <div className="vz-label-code">{product.barcode}</div>
    </article>
  );
}

export function LabelPrinter({ products, onClose }) {
  const [counts, setCounts] = useState({});
  const [search, setSearch] = useState("");
  const [paper, setPaper] = useState("a4");
  const [width, setWidth] = useState("62");
  const [height, setHeight] = useState("30");
  const [showPrice, setShowPrice] = useState(true);
  const [printError, setPrintError] = useState("");
  const w = Number(width),
    h = Number(height);
  const validSize =
    Number.isFinite(w) &&
    Number.isFinite(h) &&
    w >= 30 &&
    w <= 100 &&
    h >= 25 &&
    h <= 100;
  const chosen = products.filter((p) => (counts[p._id] || 0) > 0);
  const total = chosen.reduce((n, p) => n + counts[p._id], 0);
  const issue = !validSize
    ? "Label width must be 30–100 mm and height 25–100 mm."
    : total > 200
      ? "Print no more than 200 labels at a time."
      : chosen
          .map((p) => ({ p, error: barcodeGeometry(p.barcode, w).error }))
          .find((x) => x.error);
  const columns = validSize ? Math.max(1, Math.floor((196 + 3) / (w + 3))) : 1;
  const rows = validSize ? Math.max(1, Math.floor((283 + 3) / (h + 3))) : 1;
  const perPage = paper === "a4" ? columns * rows : 1;
  const labels =
    total <= 200 && validSize
      ? chosen.flatMap((p) => Array.from({ length: counts[p._id] }, () => p))
      : [];
  const pages = [];
  for (let i = 0; i < labels.length; i += perPage)
    pages.push(labels.slice(i, i + perPage));
  const visibleProducts = useMemo(
    () =>
      products
        .filter((p) =>
          `${p.name} ${p.barcode || ""}`
            .toLowerCase()
            .includes(search.toLowerCase()),
        )
        .slice(0, 200),
    [products, search],
  );
  const issueText =
    typeof issue === "string"
      ? issue
      : issue
        ? `${issue.p.name}: ${issue.error}`
        : "";
  const canPrint = total > 0 && !issueText;
  // Named page rules avoid changing the receipt printer's independent print layout.
  const pageRule =
    paper === "a4"
      ? "@page valyzaLabels { size: A4 portrait; margin: 7mm; }"
      : `@page valyzaLabels { size: ${validSize ? w : 62}mm ${validSize ? h : 30}mm; margin: 0; }`;
  return createPortal(
    <div
      className="label-print-overlay"
      role="dialog"
      aria-modal="true"
      aria-label="Print barcode labels"
    >
      <style>{pageRule}</style>
      <div className="vz-label-controls">
        <div className="section-head">
          <div>
            <h2>Barcode labels</h2>
            <p>Select products and copies, then check the preview.</p>
          </div>
          <button
            className="icon-button"
            aria-label="Close labels"
            onClick={onClose}
          >
            <X size={22} />
          </button>
        </div>
        <div className="vz-label-settings">
          <label className="field">
            Paper
            <select value={paper} onChange={(e) => setPaper(e.target.value)}>
              <option value="a4">
                A4 sticker sheet (7 mm outer margin, 3 mm gaps)
              </option>
              <option value="roll">Label roll (one label per page)</option>
            </select>
          </label>
          <label className="field">
            Label width (mm)
            <input
              type="number"
              min="30"
              max="100"
              step="0.1"
              value={width}
              onChange={(e) => setWidth(e.target.value)}
            />
          </label>
          <label className="field">
            Label height (mm)
            <input
              type="number"
              min="25"
              max="100"
              step="0.1"
              value={height}
              onChange={(e) => setHeight(e.target.value)}
            />
          </label>
          <label className="vz-label-checkbox">
            <input
              type="checkbox"
              checked={showPrice}
              onChange={(e) => setShowPrice(e.target.checked)}
            />{" "}
            Include unit price
          </label>
        </div>
        <p className="vz-print-help">
          Print at 100% / actual size, with browser headers and footers off.
          Match the printer paper or sticker sheet to this layout. Test one
          label first. Product labels identify an item; weighed quantity is
          entered at checkout.
        </p>
        <label className="field">
          Find products
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search product name or barcode"
          />
        </label>
        <div className="vz-label-picker">
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>Barcode</th>
                <th>Copies</th>
              </tr>
            </thead>
            <tbody>
              {visibleProducts.map((p) => (
                <tr key={p._id}>
                  <td>{p.name}</td>
                  <td>{p.barcode || "Generate a barcode in Products first"}</td>
                  <td>
                    <input
                      aria-label={`Label copies for ${p.name}`}
                      type="number"
                      min="0"
                      max="200"
                      step="1"
                      disabled={!printableCode(p.barcode)}
                      value={counts[p._id] || 0}
                      onChange={(e) => {
                        const value = e.target.value;
                        if (value === "") {
                          setCounts((c) => ({ ...c, [p._id]: 0 }));
                          return;
                        }
                        const n = Number(value);
                        if (Number.isInteger(n) && n >= 0 && n <= 200)
                          setCounts((c) => ({ ...c, [p._id]: n }));
                      }}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <small>
          Showing up to 200 matching products. Selected copies remain selected
          when searching.
        </small>
        {(issueText || printError) && (
          <div className="alert error" role="alert">
            {issueText || printError}
          </div>
        )}
        <div className="vz-label-toolbar">
          <b>
            {total} label{total !== 1 ? "s" : ""} ·{" "}
            {paper === "a4"
              ? `${columns} columns × ${rows} rows per sheet`
              : "roll paper"}
          </b>
          <button className="secondary" onClick={() => setCounts({})}>
            Clear selection
          </button>
          <button
            className="primary"
            disabled={!canPrint}
            onClick={() => {
              setPrintError("");
              try {
                window.print();
              } catch {
                setPrintError(
                  "Printing is unavailable in this browser. Use a desktop browser with printing support.",
                );
              }
            }}
          >
            <Printer size={18} />
            Print labels / Save PDF
          </button>
        </div>
      </div>
      <div
        className={`vz-label-preview vz-label-${paper}`}
        aria-label="Label print preview"
      >
        {!labels.length && (
          <div className="vz-label-empty">
            Choose at least one label copy to preview.
          </div>
        )}
        {pages.map((page, index) => (
          <section
            key={index}
            className="vz-label-page"
            style={
              paper === "a4"
                ? {
                    gridTemplateColumns: `repeat(${columns}, ${w}mm)`,
                    gridAutoRows: `${h}mm`,
                  }
                : { width: `${w}mm`, height: `${h}mm` }
            }
          >
            {page.map((p, i) => (
              <BarcodeLabel
                key={`${index}-${i}`}
                product={p}
                labelWidth={w}
                labelHeight={h}
                showPrice={showPrice}
              />
            ))}
          </section>
        ))}
      </div>
    </div>,
    document.body,
  );
}

export function CameraScanner({ onDetected, onClose }) {
  const videoRef = useRef(null);
  const onDetectedRef = useRef(onDetected);
  onDetectedRef.current = onDetected;
  const [status, setStatus] = useState("Requesting camera access…");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const video = videoRef.current;
    let cancelled = false,
      delivered = false,
      controls,
      ownedStream;
    const stopVideo = () => {
      // Capture our stream separately: camera permission can resolve after the
      // dialog is closed, before the decoder has attached it to the video.
      ownedStream?.getTracks().forEach((track) => track.stop());
      const stream = video?.srcObject;
      if (stream && typeof stream.getTracks === "function")
        stream.getTracks().forEach((track) => track.stop());
      if (video) video.srcObject = null;
    };
    const stop = () => {
      try {
        controls?.stop();
      } catch {}
      stopVideo();
    };
    setError("");
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setError(
        "Camera scanning needs HTTPS or localhost and a browser with camera access. You can still scan with a USB keyboard scanner or enter the barcode manually.",
      );
      setStatus("Camera unavailable");
      return stop;
    }
    setStatus("Loading camera scanner…");
    // The microtask prevents React StrictMode's immediately-cleaned-up first effect
    // from starting a second permission request or attaching a competing stream.
    Promise.resolve()
      .then(async () => {
        if (cancelled) return null;
        // Load the decoder only when the camera dialog opens. Do not request
        // camera permission if the dialog was closed while the chunk loaded.
        const { BrowserMultiFormatReader } = await import("@zxing/browser");
        if (cancelled) return null;
        const reader = new BrowserMultiFormatReader();
        setStatus("Requesting camera access…");
        ownedStream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        });
        if (cancelled) {
          stopVideo();
          return null;
        }
        return reader.decodeFromStream(
          ownedStream,
          video,
          (result, _error, callbackControls) => {
            if (cancelled) {
              callbackControls?.stop();
              return;
            }
            if (!result || delivered) return;
            const text = result.getText();
            if (!text) return;
            delivered = true;
            callbackControls?.stop();
            stopVideo();
            setStatus("Barcode detected");
            onDetectedRef.current(text);
          },
        );
      })
      .then((value) => {
        if (!value) return;
        controls = value;
        if (cancelled || delivered) {
          controls.stop();
          stopVideo();
        } else setStatus("Point the camera at one product barcode.");
      })
      .catch((err) => {
        if (cancelled) return;
        stop();
        setStatus("Camera unavailable");
        setError(
          err?.name === "NotAllowedError"
            ? "Camera permission was denied. Allow it in your browser and retry, or use the barcode input."
            : err?.name === "NotFoundError"
              ? "No camera was found. Connect a camera or use a USB scanner."
              : "Could not start the camera. Close other camera apps, check browser permissions and try again.",
        );
      });
    return () => {
      cancelled = true;
      stop();
    };
  }, [attempt]);
  return createPortal(
    <div className="vz-camera-backdrop">
      <section
        className="vz-camera-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Scan barcode with camera"
      >
        <div className="section-head">
          <h2>
            <Camera size={21} /> Camera scanner
          </h2>
          <button
            className="icon-button"
            onClick={onClose}
            aria-label="Close camera"
          >
            <X size={22} />
          </button>
        </div>
        <video
          ref={videoRef}
          className="vz-camera-video"
          muted
          playsInline
          autoPlay
        />
        <p role="status">{status}</p>
        {error && (
          <div className="alert error" role="alert">
            {error}
          </div>
        )}
        <p className="vz-print-help">
          Keep the barcode well lit and in focus. One scan is accepted, then the
          camera stops. USB scanner and manual entry remain available on
          Checkout.
        </p>
        <div className="vz-camera-actions">
          {error && (
            <button
              className="primary"
              onClick={() => setAttempt((a) => a + 1)}
            >
              Retry camera
            </button>
          )}
          <button className="secondary" onClick={onClose}>
            Use barcode input
          </button>
        </div>
      </section>
    </div>,
    document.body,
  );
}
