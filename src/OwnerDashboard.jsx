import React, { useEffect, useState, useCallback } from "react";
import {
  TrendingUp,
  ShoppingBag,
  Package,
  AlertTriangle,
  ArrowUpRight,
  RefreshCw,
  Users,
  Wallet,
  RotateCcw,
  Clock,
  CreditCard,
  Banknote,
  PackageX,
} from "lucide-react";
import { api, money, date } from "./api";
import { describeQuantity } from "./quantity";
import ColomboClock from "./ColomboClock";

const ranges = [
  ["today", "Today"],
  ["7d", "7 Days"],
  ["30d", "30 Days"],
  ["month", "This Month"],
  ["all", "All Time"],
];

function TrendChart({ trends }) {
  if (!trends || !trends.length) {
    return (
      <div className="vz-chart-empty">
        No sales recorded for this period yet.
      </div>
    );
  }
  const width = 680;
  const height = 220;
  const padL = 56;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const chartW = width - padL - padR;
  const chartH = height - padT - padB;
  const maxVal = Math.max(
    1000,
    ...trends.map((t) => Math.max(t.grossMinor || 0, t.netMinor || 0)),
  );
  const stepX = trends.length === 1 ? chartW / 2 : chartW / (trends.length - 1);
  const ptX = (i) => (trends.length === 1 ? padL + chartW / 2 : padL + i * stepX);
  const ptY = (val) => padT + chartH - (Math.max(0, val) / maxVal) * chartH;

  const grossPath = trends
    .map((t, i) => `${i === 0 ? "M" : "L"} ${ptX(i).toFixed(1)} ${ptY(t.grossMinor).toFixed(1)}`)
    .join(" ");
  const netPath = trends
    .map((t, i) => `${i === 0 ? "M" : "L"} ${ptX(i).toFixed(1)} ${ptY(t.netMinor).toFixed(1)}`)
    .join(" ");
  const areaPath =
    trends.length > 1
      ? `${netPath} L ${ptX(trends.length - 1).toFixed(1)} ${(padT + chartH).toFixed(1)} L ${ptX(0).toFixed(1)} ${(padT + chartH).toFixed(1)} Z`
      : "";

  const ticks = [0, 0.5, 1];
  const labelStride = Math.max(1, Math.ceil(trends.length / 6));

  return (
    <div className="vz-chart-wrap">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="vz-trend-svg"
        role="img"
        aria-label="Sales trends chart"
      >
        <defs>
          <linearGradient id="vzNetGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#14b8a6" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#14b8a6" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {ticks.map((f) => {
          const y = padT + chartH - f * chartH;
          return (
            <g key={f}>
              <line
                x1={padL}
                y1={y}
                x2={width - padR}
                y2={y}
                stroke="rgba(19,78,74,0.10)"
                strokeDasharray={f === 0 ? undefined : "4 4"}
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="10"
                fill="#5f746b"
              >
                {Math.round((maxVal * f) / 100).toLocaleString()}
              </text>
            </g>
          );
        })}
        {areaPath && <path d={areaPath} fill="url(#vzNetGrad)" />}
        {trends.length > 1 && (
          <>
            <path
              d={grossPath}
              fill="none"
              stroke="rgba(15,118,110,0.45)"
              strokeWidth="2"
              strokeDasharray="5 4"
            />
            <path
              d={netPath}
              fill="none"
              stroke="#0f766e"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </>
        )}
        {trends.map((t, i) => (
          <g key={t.date}>
            <circle
              cx={ptX(i)}
              cy={ptY(t.netMinor)}
              r={trends.length === 1 ? 6 : 3.5}
              fill="#0f766e"
              stroke="#fff"
              strokeWidth="1.5"
            >
              <title>{`${t.date}: Net ${money(t.netMinor)} · Gross ${money(t.grossMinor)} (${t.bills} bills)`}</title>
            </circle>
            {(i % labelStride === 0 || i === trends.length - 1) && (
              <text
                x={ptX(i)}
                y={height - 10}
                textAnchor="middle"
                fontSize="10"
                fill="#5f746b"
              >
                {t.date.slice(5)}
              </text>
            )}
          </g>
        ))}
      </svg>
      <div className="vz-chart-legend">
        <span><i className="is-net" /> Net Sales (LKR)</span>
        <span><i className="is-gross" /> Gross Sales (LKR)</span>
      </div>
    </div>
  );
}

export default function OwnerDashboard({ shop, onNavigate, onReceipt }) {
  const [range, setRange] = useState("30d");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async (selectedRange = range, f = from, t = to) => {
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams({ range: selectedRange });
      if (selectedRange === "custom") {
        if (f) qs.set("from", new Date(`${f}T00:00:00+05:30`).toISOString());
        if (t) {
          const end = new Date(`${t}T00:00:00+05:30`);
          end.setUTCDate(end.getUTCDate() + 1);
          qs.set("to", end.toISOString());
        }
      }
      setData(await api(`/dashboard?${qs}`));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [range, from, to]);

  useEffect(() => {
    load(range, from, to);
  }, [range]);

  const totals = data?.totals;
  const inv = data?.inventory;
  const ops = data?.operations;
  const cashSplit = data?.paymentSplit?.find((x) => x._id === "cash") || { totalMinor: 0, bills: 0 };
  const cardSplit = data?.paymentSplit?.find((x) => x._id === "card") || { totalMinor: 0, bills: 0 };
  const splitSum = Math.max(1, cashSplit.totalMinor + cardSplit.totalMinor);
  const maxBestSeller = Math.max(1, ...(data?.bestSellers || []).map((b) => b.revenueMinor));

  return (
    <div className="vz-owner-dash">
      <div className="vz-dash-hero glass-card">
        <div className="vz-dash-hero-copy">
          <span className="eyebrow">SHOP COMMAND CENTER</span>
          <h2>{shop?.name || "Your Shop"} Overview</h2>
          <p>
            Live database analytics · Asia/Colombo billing boundaries · Gross, refunds, and net revenue tracked separately.
          </p>
          <div className="vz-range-pills" role="tablist" aria-label="Dashboard date range">
            {ranges.map(([key, label]) => (
              <button
                key={key}
                role="tab"
                aria-selected={range === key}
                className={range === key ? "is-active" : ""}
                onClick={() => setRange(key)}
              >
                {label}
              </button>
            ))}
            <button
              role="tab"
              aria-selected={range === "custom"}
              className={range === "custom" ? "is-active" : ""}
              onClick={() => setRange("custom")}
            >
              Custom
            </button>
          </div>
          {range === "custom" && (
            <div className="vz-custom-dates">
              <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" />
              <span>to</span>
              <input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" />
              <button className="primary" onClick={() => load("custom", from, to)}>
                Apply
              </button>
            </div>
          )}
        </div>
        <div className="vz-dash-hero-right">
          <ColomboClock variant="hero" />
          <div className="vz-hero-quick-btns">
            <button className="primary" onClick={() => onNavigate("Checkout")}>
              <ShoppingBag size={15} /> Open POS
            </button>
            <button className="secondary" disabled={loading} onClick={() => load(range, from, to)}>
              <RefreshCw size={14} className={loading ? "vz-spin" : ""} /> Refresh
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div className="alert error" role="alert">
          <span>{error}</span>
          <button onClick={() => load(range, from, to)}>Retry</button>
        </div>
      )}

      {loading && !data ? (
        <div className="vz-skeleton-grid">
          {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
            <div className="vz-skeleton glass-card" key={i} />
          ))}
        </div>
      ) : data ? (
        <>
          <div className="vz-kpi-grid">
            {[
              {
                label: "Total Sales (All Time)",
                value: money(totals.allTimeNetMinor),
                sub: `Gross ${money(totals.allTimeGrossMinor)} · Refunds ${money(totals.allTimeRefundedMinor)}`,
                icon: TrendingUp,
                tone: "teal",
              },
              {
                label: "Today's Sales (Net)",
                value: money(totals.todayNetMinor),
                sub: `${totals.todayBills} bill${totals.todayBills === 1 ? "" : "s"} · Refunds ${money(totals.todayRefundedMinor)}`,
                icon: Banknote,
                tone: "emerald",
              },
              {
                label: "Monthly Sales (Net)",
                value: money(totals.monthNetMinor),
                sub: `${totals.monthBills} bill${totals.monthBills === 1 ? "" : "s"} this month`,
                icon: CreditCard,
                tone: "cyan",
              },
              {
                label: "Period Transactions",
                value: totals.rangeBills.toLocaleString(),
                sub: `Avg bill ${money(totals.averageBillMinor)}`,
                icon: ShoppingBag,
                tone: "indigo",
              },
              {
                label: "Total Products",
                value: inv.totalProducts.toLocaleString(),
                sub: `${inv.activeProducts} active in catalog`,
                icon: Package,
                tone: "slate",
                action: () => onNavigate("Products"),
              },
              {
                label: "Low Stock Products",
                value: inv.lowStockProducts.toLocaleString(),
                sub: "At or below minimum threshold",
                icon: AlertTriangle,
                tone: inv.lowStockProducts > 0 ? "amber" : "emerald",
                action: () => onNavigate("Products"),
              },
              {
                label: "Out of Stock",
                value: inv.outOfStockProducts.toLocaleString(),
                sub: "Needs immediate restock",
                icon: PackageX,
                tone: inv.outOfStockProducts > 0 ? "rose" : "emerald",
                action: () => onNavigate("Purchases"),
              },
              {
                label: "Operations Pulse",
                value: `${ops.openShifts} shift${ops.openShifts === 1 ? "" : "s"}`,
                sub: `${ops.pendingRefunds} pending refund${ops.pendingRefunds === 1 ? "" : "s"} · ${ops.activeCashiers} cashiers`,
                icon: Clock,
                tone: ops.pendingRefunds > 0 ? "amber" : "teal",
                action: () => onNavigate(ops.pendingRefunds > 0 ? "Refunds" : "Shifts"),
              },
            ].map((kpi) => {
              const Icon = kpi.icon;
              return (
                <article
                  key={kpi.label}
                  className={`vz-kpi-card glass-card tone-${kpi.tone} ${kpi.action ? "is-clickable" : ""}`}
                  onClick={kpi.action}
                >
                  <div className="vz-kpi-top">
                    <span className="vz-kpi-label">{kpi.label}</span>
                    <span className="vz-iso-badge">
                      <Icon size={17} />
                    </span>
                  </div>
                  <strong className="vz-kpi-value">{kpi.value}</strong>
                  <small className="vz-kpi-sub">{kpi.sub}</small>
                </article>
              );
            })}
          </div>

          <div className="vz-dash-grid-2">
            <section className="panel glass-card">
              <div className="section-head">
                <div>
                  <h2>Sales Trend</h2>
                  <small>Daily gross vs net revenue (Asia/Colombo)</small>
                </div>
                <span className="vz-chip">
                  Net {money(totals.rangeNetMinor)}
                </span>
              </div>
              <TrendChart trends={data.trends} />
              <div className="vz-period-strip">
                <div>
                  <small>Gross</small>
                  <b>{money(totals.rangeGrossMinor)}</b>
                </div>
                <div>
                  <small>Refunds ({totals.rangeRefundCount})</small>
                  <b className="low-text">−{money(totals.rangeRefundedMinor)}</b>
                </div>
                <div>
                  <small>Discounts</small>
                  <b>{money(totals.rangeDiscountMinor)}</b>
                </div>
                <div>
                  <small>Tax</small>
                  <b>{money(totals.rangeTaxMinor)}</b>
                </div>
              </div>
            </section>

            <section className="panel glass-card">
              <div className="section-head">
                <div>
                  <h2>Shop Performance & Inventory</h2>
                  <small>Payment mix & stock valuation</small>
                </div>
                <Wallet size={18} />
              </div>

              <div className="vz-split-box">
                <div className="vz-split-bar">
                  <div
                    className="is-cash"
                    style={{ width: `${(cashSplit.totalMinor / splitSum) * 100}%` }}
                  />
                  <div
                    className="is-card"
                    style={{ width: `${(cardSplit.totalMinor / splitSum) * 100}%` }}
                  />
                </div>
                <div className="vz-split-legend">
                  <div>
                    <small>Cash ({cashSplit.bills})</small>
                    <b>{money(cashSplit.totalMinor)}</b>
                  </div>
                  <div>
                    <small>Card ({cardSplit.bills})</small>
                    <b>{money(cardSplit.totalMinor)}</b>
                  </div>
                </div>
              </div>

              <div className="vz-inv-stats">
                <div>
                  <small>Stock Cost Value</small>
                  <b>{money(inv.inventoryCostMinor)}</b>
                </div>
                <div>
                  <small>Retail Potential</small>
                  <b>{money(inv.inventoryRetailMinor)}</b>
                </div>
              </div>

              <div className="vz-quick-links">
                <button className="secondary" onClick={() => onNavigate("Products")}>
                  Products
                </button>
                <button className="secondary" onClick={() => onNavigate("Categories")}>
                  Categories
                </button>
                <button className="secondary" onClick={() => onNavigate("Units")}>
                  Units
                </button>
                <button className="secondary" onClick={() => onNavigate("Purchases")}>
                  Purchases
                </button>
                <button className="secondary" onClick={() => onNavigate("Refunds")}>
                  <RotateCcw size={14} /> Refunds
                </button>
                <button className="secondary" onClick={() => onNavigate("Shifts")}>
                  Shifts
                </button>
              </div>
            </section>
          </div>

          <div className="vz-dash-grid-2">
            <section className="panel glass-card">
              <div className="section-head">
                <h2>Best Selling Products</h2>
                <button className="text-button" onClick={() => onNavigate("Products")}>
                  Catalog <ArrowUpRight size={15} />
                </button>
              </div>
              {!data.bestSellers?.length ? (
                <p>No product sales in this period.</p>
              ) : (
                <div className="vz-bars-list">
                  {data.bestSellers.map((item) => (
                    <div className="vz-bar-item" key={item._id}>
                      <div className="vz-bar-head">
                        <b>{item.name}</b>
                        <span>
                          {describeQuantity(item.qtyMilli, item.unit)} · {money(item.revenueMinor)}
                        </span>
                      </div>
                      <div className="vz-bar-track">
                        <div
                          className="vz-bar-fill"
                          style={{
                            width: `${Math.max(4, (item.revenueMinor / maxBestSeller) * 100)}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="panel glass-card">
              <div className="section-head">
                <h2>Cashier Activity</h2>
                <button className="text-button" onClick={() => onNavigate("Team")}>
                  Team <Users size={15} />
                </button>
              </div>
              {!data.cashierActivity?.length ? (
                <p>No cashier sales in this period.</p>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Cashier</th>
                        <th>Bills</th>
                        <th>Sales</th>
                        <th>Last Sale</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.cashierActivity.map((c) => (
                        <tr key={String(c._id)}>
                          <td><b>{c.cashierName || "Staff"}</b></td>
                          <td>{c.bills}</td>
                          <td><b>{money(c.grossMinor)}</b></td>
                          <td><small>{date(c.lastSaleAt)}</small></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>

          <div className="vz-dash-grid-2">
            <section className="panel glass-card">
              <div className="section-head">
                <h2>Low / Out of Stock Watchlist</h2>
                <button className="text-button" onClick={() => onNavigate("Purchases")}>
                  Restock <ArrowUpRight size={15} />
                </button>
              </div>
              {!inv.lowStockItems?.length ? (
                <p>All active products are comfortably stocked.</p>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Product</th>
                        <th>SKU</th>
                        <th>In Stock</th>
                        <th>Min</th>
                      </tr>
                    </thead>
                    <tbody>
                      {inv.lowStockItems.map((p) => (
                        <tr key={p._id}>
                          <td><b>{p.name}</b></td>
                          <td><small>{p.sku || "—"}</small></td>
                          <td className={p.stockMilli <= 0 ? "vz-danger-text" : "low-text"}>
                            <b>{describeQuantity(p.stockMilli, p.unit)}</b>
                          </td>
                          <td><small>{describeQuantity(p.minStockMilli, p.unit)}</small></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="panel glass-card">
              <div className="section-head">
                <h2>Recent Transactions</h2>
                <button className="text-button" onClick={() => onNavigate("Sales")}>
                  All Sales <ArrowUpRight size={15} />
                </button>
              </div>
              {!data.recentTransactions?.length ? (
                <p>No completed sales yet.</p>
              ) : (
                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Invoice</th>
                        <th>Cashier</th>
                        <th>Total</th>
                        <th>Status</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {data.recentTransactions.map((s) => (
                        <tr key={s._id}>
                          <td>
                            <b>{s.invoice}</b>
                            <small>{date(s.createdAt)}</small>
                          </td>
                          <td>{s.cashierName}</td>
                          <td><b>{money(s.totalMinor)}</b></td>
                          <td>
                            <span className={`tag ${s.refundStatus !== "none" ? "tag-warn" : ""}`}>
                              {s.refundStatus === "full"
                                ? "Refunded"
                                : s.refundStatus === "partial"
                                  ? "Partial Ref."
                                  : s.paymentMethod}
                            </span>
                          </td>
                          <td>
                            <button
                              className="text-button"
                              onClick={async () => {
                                try {
                                  onReceipt(await api(`/sales/${s._id}`));
                                } catch {}
                              }}
                            >
                              Receipt
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </>
      ) : null}
    </div>
  );
}
