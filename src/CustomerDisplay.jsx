import React, { useEffect, useState, useRef } from "react";
import { CheckCircle2, ShoppingBasket, Wifi, WifiOff } from "lucide-react";
import { money } from "./api";
import { describeQuantity } from "./quantity";
import ColomboClock from "./ColomboClock";

const emptyState = {
  status: "idle",
  items: [],
  subtotalMinor: 0,
  discountMinor: 0,
  taxMinor: 0,
  totalMinor: 0,
  paymentMethod: "",
  receivedMinor: 0,
  changeMinor: 0,
  invoice: "",
  message: "Welcome! Ready for your order.",
};

export default function CustomerDisplay({ token }) {
  const [shop, setShop] = useState({ name: "VALYZA POS", logoUrl: "", footer: "" });
  const [bill, setBill] = useState(emptyState);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState("");
  const retryRef = useRef(null);

  useEffect(() => {
    document.title = `${shop.name || "VALYZA POS"} · Customer Display`;
  }, [shop.name]);

  useEffect(() => {
    if (!token) {
      setError("Missing display session token.");
      return;
    }

    let cancelled = false;
    let source = null;
    let pollTimer = null;
    let channel = null;

    // 1. Instant same-device sync via BroadcastChannel scoped strictly to this token
    try {
      if (typeof BroadcastChannel !== "undefined") {
        channel = new BroadcastChannel(`valyza-display-${token}`);
        channel.onmessage = (event) => {
          if (cancelled || !event.data) return;
          if (event.data.shop) setShop(event.data.shop);
          if (event.data.state) setBill({ ...emptyState, ...event.data.state });
          setConnected(true);
          setError("");
        };
      }
    } catch {}

    // 2. Fetch authoritative initial state (cross-device & reconnect safe)
    async function fetchState() {
      try {
        const res = await fetch(`/api/public/display/${encodeURIComponent(token)}`, {
          cache: "no-store",
        });
        if (!res.ok) {
          if (res.status === 404) {
            setError("This display session has ended or is invalid. Ask the cashier to reopen the customer display.");
            setConnected(false);
          }
          return false;
        }
        const data = await res.json();
        if (cancelled) return false;
        if (data.shop) setShop(data.shop);
        if (data.state) setBill({ ...emptyState, ...data.state });
        setConnected(true);
        setError("");
        return true;
      } catch {
        if (!cancelled) setConnected(false);
        return false;
      }
    }

    // 3. Real-time Server-Sent Events stream with automatic reconnection + polling fallback
    function connectStream() {
      if (cancelled) return;
      try {
        source = new EventSource(`/api/public/display/${encodeURIComponent(token)}/stream`);
        source.onopen = () => {
          if (!cancelled) {
            setConnected(true);
            setError("");
          }
        };
        source.onmessage = (evt) => {
          if (cancelled) return;
          try {
            const data = JSON.parse(evt.data);
            if (data.shop) setShop(data.shop);
            if (data.state) setBill({ ...emptyState, ...data.state });
            setConnected(true);
            setError("");
          } catch {}
        };
        source.addEventListener("closed", () => {
          source?.close();
          if (!cancelled) {
            setConnected(false);
            setError("This display session was closed by the cashier.");
          }
        });
        source.onerror = () => {
          source?.close();
          if (!cancelled) {
            setConnected(false);
            clearTimeout(retryRef.current);
            retryRef.current = setTimeout(() => {
              fetchState().then((ok) => {
                if (ok && !cancelled) connectStream();
              });
            }, 3000);
          }
        };
      } catch {
        pollTimer = setInterval(fetchState, 2000);
      }
    }

    fetchState().then((ok) => {
      if (ok && !cancelled) connectStream();
    });

    return () => {
      cancelled = true;
      source?.close();
      channel?.close();
      clearTimeout(retryRef.current);
      if (pollTimer) clearInterval(pollTimer);
    };
  }, [token]);

  const isPaid = bill.status === "paid";
  const hasItems = bill.items && bill.items.length > 0;

  return (
    <div className="vz-display-shell">
      <div className="vz-display-glow vz-display-glow-a" />
      <div className="vz-display-glow vz-display-glow-b" />

      <header className="vz-display-header">
        <div className="vz-display-brand">
          {shop.logoUrl ? (
            <img
              src={shop.logoUrl}
              alt={shop.name}
              className="vz-display-logo"
              referrerPolicy="no-referrer"
            />
          ) : (
            <div className="vz-display-logo-fallback">
              <ShoppingBasket size={28} />
            </div>
          )}
          <div>
            <h1>{shop.name || "VALYZA POS"}</h1>
            <small>Customer Display</small>
          </div>
        </div>
        <div className="vz-display-meta">
          <ColomboClock variant="topbar" />
          <span className={`vz-display-conn ${connected ? "is-live" : ""}`}>
            {connected ? <Wifi size={14} /> : <WifiOff size={14} />}
            {connected ? "Live" : "Reconnecting"}
          </span>
        </div>
      </header>

      <main className="vz-display-main">
        {error ? (
          <div className="vz-display-state glass-card">
            <ShoppingBasket size={56} />
            <h2>Display Unavailable</h2>
            <p>{error}</p>
          </div>
        ) : isPaid ? (
          <div className="vz-display-state vz-display-paid glass-card">
            <CheckCircle2 size={72} />
            <h2>Thank You!</h2>
            <p>{bill.message || "Payment received. Please collect your receipt."}</p>
            <div className="vz-display-paid-box">
              <div>
                <span>Total Paid</span>
                <strong>{money(bill.totalMinor)}</strong>
              </div>
              {bill.paymentMethod === "cash" && (
                <>
                  <div>
                    <span>Cash Received</span>
                    <b>{money(bill.receivedMinor)}</b>
                  </div>
                  <div>
                    <span>Change</span>
                    <b className="vz-display-change">{money(bill.changeMinor)}</b>
                  </div>
                </>
              )}
              {bill.invoice && (
                <small className="vz-display-invoice">Receipt: {bill.invoice}</small>
              )}
            </div>
          </div>
        ) : !hasItems ? (
          <div className="vz-display-state glass-card">
            <div className="vz-iso-cube-hero" aria-hidden="true">
              <ShoppingBasket size={46} />
            </div>
            <h2>Welcome to {shop.name || "Our Shop"}</h2>
            <p>{bill.message || "Your items and total will appear here as they are scanned."}</p>
          </div>
        ) : (
          <div className="vz-display-grid">
            <section className="vz-display-items glass-card">
              <div className="vz-display-items-head">
                <h2>Current Bill</h2>
                <span>{bill.items.length} item{bill.items.length === 1 ? "" : "s"}</span>
              </div>
              <div className="vz-display-items-list">
                {bill.items.map((item, idx) => (
                  <div className="vz-display-row" key={`${item.name}-${idx}`}>
                    <div className="vz-display-row-info">
                      <strong>{item.name}</strong>
                      <small>
                        {describeQuantity(item.qtyMilli, item.unit)} × {money(item.priceMinor)} / {item.unit}
                      </small>
                    </div>
                    <b className="vz-display-row-total">{money(item.lineTotalMinor)}</b>
                  </div>
                ))}
              </div>
            </section>

            <aside className="vz-display-totals glass-card">
              <span className="eyebrow">ORDER SUMMARY</span>
              <div className="vz-display-sum-row">
                <span>Subtotal</span>
                <b>{money(bill.subtotalMinor)}</b>
              </div>
              {bill.discountMinor > 0 && (
                <div className="vz-display-sum-row is-discount">
                  <span>Discount</span>
                  <b>−{money(bill.discountMinor)}</b>
                </div>
              )}
              {bill.taxMinor > 0 && (
                <div className="vz-display-sum-row">
                  <span>Tax</span>
                  <b>{money(bill.taxMinor)}</b>
                </div>
              )}
              <div className="vz-display-grand">
                <span>Grand Total</span>
                <strong>{money(bill.totalMinor)}</strong>
              </div>
              {bill.paymentMethod && (
                <div className="vz-display-pay-badge">
                  Payment: {bill.paymentMethod === "card" ? "Card Terminal" : "Cash"}
                </div>
              )}
              <p className="vz-display-footer-note">
                {shop.footer || "Thank you for shopping with us!"}
              </p>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
