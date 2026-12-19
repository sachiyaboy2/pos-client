import React, { useEffect, useState, useCallback } from "react";
import {
  RotateCcw,
  Plus,
  RefreshCw,
  Check,
  X,
  Wallet,
  Truck,
  ClipboardList,
  ArrowDownCircle,
  ArrowUpCircle,
  AlertTriangle,
  WifiOff,
  Trash2,
} from "lucide-react";
import { api, money, date, qty } from "./api";
import { Modal, Field, Empty } from "./components";
import { describeQuantity } from "./quantity";

// ---------------- REFUNDS ----------------

export function RefundModal({ sale, isOwner, onClose, onDone }) {
  const [rows, setRows] = useState(() =>
    (sale.lines || []).map((l) => ({
      productId: l.productId,
      name: l.name,
      unit: l.unit,
      soldQtyMilli: l.qtyMilli,
      refundedQtyMilli: l.refundedQtyMilli || 0,
      remainingQtyMilli: Math.max(0, l.qtyMilli - (l.refundedQtyMilli || 0)),
      returnQty: 0,
      resaleable: true,
    })),
  );
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [refundMethod, setRefundMethod] = useState(sale.paymentMethod || "cash");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [idempotencyKey] = useState(() => crypto.randomUUID());

  const selected = rows.filter((r) => r.returnQty > 0);

  async function submit(e) {
    e.preventDefault();
    if (!selected.length) {
      setError("Select at least one product quantity to return.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const items = selected.map((r) => ({
        productId: r.productId,
        qtyMilli: Math.round(Number(r.returnQty) * 1000),
        resaleable: r.resaleable,
      }));
      const refund = await api("/refunds", {
        method: "POST",
        body: {
          key: idempotencyKey,
          saleId: sale._id,
          items,
          refundMethod,
          reason: reason.trim(),
          note: note.trim(),
        },
      });
      onDone(refund);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={`Refund / Return · ${sale.invoice}`} onClose={onClose}>
      <p className="quantity-help">
        Original bill total: <b>{money(sale.totalMinor)}</b> · Sold {date(sale.createdAt)} ·{" "}
        {isOwner
          ? "Owner refunds process immediately."
          : "Cashier refunds are saved for owner approval."}
      </p>
      {error && <div className="alert error" role="alert">{error}</div>}
      <form onSubmit={submit}>
        <div className="table-wrap" style={{ marginBottom: 16 }}>
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>Remaining</th>
                <th>Return Qty</th>
                <th>Resaleable?</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r, idx) => (
                <tr key={r.productId}>
                  <td><b>{r.name}</b><small>{r.unit}</small></td>
                  <td>{describeQuantity(r.remainingQtyMilli, r.unit)}</td>
                  <td>
                    <input
                      type="number"
                      min="0"
                      max={r.remainingQtyMilli / 1000}
                      step={["piece", "pack"].includes(r.unit) ? "1" : "0.001"}
                      disabled={r.remainingQtyMilli <= 0}
                      value={r.returnQty}
                      style={{ width: 92 }}
                      onChange={(e) => {
                        const val = Math.min(
                          r.remainingQtyMilli / 1000,
                          Math.max(0, Number(e.target.value) || 0),
                        );
                        setRows((cur) =>
                          cur.map((row, i) => (i === idx ? { ...row, returnQty: val } : row)),
                        );
                      }}
                    />
                  </td>
                  <td>
                    <select
                      disabled={r.remainingQtyMilli <= 0}
                      value={String(r.resaleable)}
                      onChange={(e) => {
                        const resaleable = e.target.value === "true";
                        setRows((cur) =>
                          cur.map((row, i) => (i === idx ? { ...row, resaleable } : row)),
                        );
                      }}
                    >
                      <option value="true">Yes (Restock)</option>
                      <option value="false">Damaged (No restock)</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="row" style={{ marginBottom: 14 }}>
          <button
            type="button"
            className="secondary"
            onClick={() =>
              setRows((cur) =>
                cur.map((r) => ({ ...r, returnQty: r.remainingQtyMilli / 1000 })),
              )
            }
          >
            Select Full Remaining Bill
          </button>
        </div>
        <div className="form-grid">
          <Field label="Refund method">
            <select value={refundMethod} onChange={(e) => setRefundMethod(e.target.value)}>
              <option value="cash">Cash</option>
              <option value="card">Card reversal (external)</option>
            </select>
          </Field>
          <Field
            label="Reason"
            required
            minLength={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Wrong item, damaged, customer changed mind"
          />
        </div>
        <Field
          label="Note (optional)"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        <button className="primary wide" disabled={busy || !selected.length}>
          <RotateCcw size={16} />
          {busy ? "Processing…" : isOwner ? "Process Refund" : "Submit Refund Request"}
        </button>
      </form>
    </Modal>
  );
}

export function RefundReceipt({ refund, shop, onClose }) {
  return (
    <div className="receipt-overlay">
      <div className="receipt-actions">
        <button className="primary" onClick={() => window.print()}>Print Refund Receipt</button>
        <button className="secondary" onClick={onClose}>Close</button>
      </div>
      <article className="receipt" style={{ width: "80mm", padding: "4mm" }}>
        <header>
          <h2>{shop?.name || "VALYZA POS"}</h2>
          <p>REFUND / RETURN RECEIPT</p>
          <p>{refund.refundNumber} · Orig: {refund.invoice}</p>
        </header>
        <hr />
        <p>Date: {date(refund.processedAt || refund.createdAt)}</p>
        <p>Status: {refund.status.toUpperCase()}</p>
        <p>Method: {refund.refundMethod}</p>
        <p>Reason: {refund.reason}</p>
        <p>By: {refund.cashierName}</p>
        <hr />
        {(refund.items || []).map((i) => (
          <div className="receipt-line" key={i.productId}>
            <b>{i.name}</b>
            <div>
              <span>
                {describeQuantity(i.qtyMilli, i.unit)} {i.restocked ? "(Restocked)" : "(Damaged)"}
              </span>
              <span>−{money(i.totalMinor)}</span>
            </div>
          </div>
        ))}
        <hr />
        <div className="receipt-total grand">
          <span>TOTAL REFUND</span>
          <b>{money(refund.totalMinor)}</b>
        </div>
        <footer>
          <p>VALYZA POS · Every Sale, Simplified.</p>
        </footer>
      </article>
    </div>
  );
}

export function RefundsView({ isOwner, shop, sales, onChanged }) {
  const [refunds, setRefunds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [selectedSale, setSelectedSale] = useState(null);
  const [receipt, setReceipt] = useState(null);
  const [saleSearch, setSaleSearch] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setRefunds(await api("/refunds"));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const matchingSales = sales
    .filter((s) => s.refundStatus !== "full")
    .filter((s) =>
      `${s.invoice} ${s.cashierName}`.toLowerCase().includes(saleSearch.trim().toLowerCase()),
    )
    .slice(0, 6);

  async function decide(id, action) {
    setError("");
    let note = "";
    if (action === "reject") {
      note = window.prompt("Reason for rejecting this refund (min 3 characters):") || "";
      if (note.trim().length < 3) return;
    }
    try {
      await api(`/refunds/${id}/${action}`, { method: "POST", body: { note } });
      setNotice(action === "approve" ? "Refund approved and stock updated." : "Refund rejected.");
      await load();
      await onChanged?.();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div className="vz-ops-stack">
      <div className="panel glass-card">
        <div className="section-head">
          <div>
            <h2>Start a Return or Refund</h2>
            <small>Find an original invoice to issue a partial or full refund.</small>
          </div>
          <button className="secondary" onClick={load} disabled={loading}>
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
        <Field label="Find original bill by invoice or cashier">
          <input
            placeholder="e.g. VZ-00012…"
            value={saleSearch}
            onChange={(e) => setSaleSearch(e.target.value)}
          />
        </Field>
        {matchingSales.length > 0 ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Invoice</th><th>Date</th><th>Cashier</th><th>Total</th><th>Status</th><th /></tr>
              </thead>
              <tbody>
                {matchingSales.map((s) => (
                  <tr key={s._id}>
                    <td><b>{s.invoice}</b></td>
                    <td><small>{date(s.createdAt)}</small></td>
                    <td>{s.cashierName}</td>
                    <td><b>{money(s.totalMinor)}</b></td>
                    <td><span className="tag">{s.refundStatus === "partial" ? "Partial refunded" : "Eligible"}</span></td>
                    <td>
                      <button className="secondary" onClick={() => setSelectedSale(s)}>
                        <RotateCcw size={14} /> Return items
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <small>No refundable sales match your search.</small>
        )}
      </div>

      <div className="panel glass-card">
        <h2>Refund History</h2>
        {error && <div className="alert error">{error}</div>}
        {notice && <div className="alert success">{notice}</div>}
        {!refunds.length ? (
          <Empty text="No refunds or returns recorded yet." />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Refund #</th>
                  <th>Original Bill</th>
                  <th>Date</th>
                  <th>By</th>
                  <th>Method</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {refunds.map((r) => (
                  <tr key={r._id}>
                    <td><b>{r.refundNumber}</b><small>{r.reason}</small></td>
                    <td>{r.invoice}</td>
                    <td><small>{date(r.createdAt)}</small></td>
                    <td>{r.cashierName}</td>
                    <td><span className="tag">{r.refundMethod}</span></td>
                    <td><b>{money(r.totalMinor)}</b></td>
                    <td>
                      <span className={`tag ${r.status === "pending" ? "tag-warn" : r.status === "rejected" ? "tag-danger" : ""}`}>
                        {r.status}
                      </span>
                    </td>
                    <td>
                      <div className="row" style={{ gap: 6 }}>
                        {isOwner && r.status === "pending" && (
                          <>
                            <button className="primary" onClick={() => decide(r._id, "approve")}>
                              <Check size={14} /> Approve
                            </button>
                            <button className="secondary" onClick={() => decide(r._id, "reject")}>
                              <X size={14} /> Reject
                            </button>
                          </>
                        )}
                        <button className="text-button" onClick={() => setReceipt(r)}>
                          Receipt
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedSale && (
        <RefundModal
          sale={selectedSale}
          isOwner={isOwner}
          onClose={() => setSelectedSale(null)}
          onDone={async (refund) => {
            setSelectedSale(null);
            setReceipt(refund);
            setNotice(
              refund.status === "completed"
                ? `Refund ${refund.refundNumber} processed.`
                : `Refund request ${refund.refundNumber} submitted for owner approval.`,
            );
            await load();
            await onChanged?.();
          }}
        />
      )}
      {receipt && <RefundReceipt refund={receipt} shop={shop} onClose={() => setReceipt(null)} />}
    </div>
  );
}

// ---------------- SHIFTS & CASH DRAWER ----------------

export function ShiftsView({ isOwner, currentShift, onShiftChanged }) {
  const [shifts, setShifts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [openingCash, setOpeningCash] = useState("0");
  const [openNotes, setOpenNotes] = useState("");
  const [moveModal, setMoveModal] = useState(null);
  const [closeModal, setCloseModal] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [list] = await Promise.all([api("/shifts"), onShiftChanged?.()]);
      setShifts(list);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [onShiftChanged]);

  useEffect(() => { load(); }, []);

  async function openShift(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api("/shifts/open", {
        method: "POST",
        body: {
          openingCashMinor: Math.round(Number(openingCash || 0) * 100),
          notes: openNotes,
        },
      });
      setNotice("Shift opened. Cash sales will be tracked automatically.");
      setOpenNotes("");
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function submitMovement(e) {
    e.preventDefault();
    const b = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    setError("");
    try {
      await api(`/shifts/${moveModal.shift._id}/movement`, {
        method: "POST",
        body: {
          type: moveModal.type,
          amountMinor: Math.round(Number(b.amount) * 100),
          reason: b.reason,
        },
      });
      setMoveModal(null);
      setNotice("Drawer cash entry recorded.");
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function submitClose(e) {
    e.preventDefault();
    const b = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    setError("");
    try {
      const closed = await api(`/shifts/${closeModal._id}/close`, {
        method: "POST",
        body: {
          actualCashMinor: Math.round(Number(b.actualCash) * 100),
          notes: b.notes || "",
        },
      });
      setCloseModal(null);
      setNotice(
        `Shift closed. Variance: ${money(closed.varianceMinor)} (${closed.varianceMinor === 0 ? "Balanced" : closed.varianceMinor > 0 ? "Over" : "Short"}).`,
      );
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function reopenShift(shift) {
    const reason = window.prompt("Reason to reopen this closed shift:") || "";
    if (reason.trim().length < 3) return;
    setError("");
    try {
      await api(`/shifts/${shift._id}/reopen`, { method: "POST", body: { reason } });
      setNotice("Shift reopened.");
      await load();
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <div className="vz-ops-stack">
      {error && <div className="alert error">{error}</div>}
      {notice && <div className="alert success">{notice}</div>}

      <div className="panel glass-card">
        <div className="section-head">
          <div>
            <h2><Wallet size={18} style={{ verticalAlign: "middle", marginRight: 6 }} /> Active Shift & Cash Drawer</h2>
            <small>Reconcile cash sales, refunds, cash-in/out, and closing drawer count.</small>
          </div>
          <button className="secondary" disabled={loading} onClick={load}>
            <RefreshCw size={14} /> Refresh
          </button>
        </div>

        {!currentShift ? (
          <form onSubmit={openShift} className="vz-shift-open-form">
            <div className="form-grid">
              <Field
                label="Opening cash float (LKR)"
                type="number"
                min="0"
                step="0.01"
                required
                value={openingCash}
                onChange={(e) => setOpeningCash(e.target.value)}
              />
              <Field
                label="Notes (optional)"
                value={openNotes}
                onChange={(e) => setOpenNotes(e.target.value)}
                placeholder="Morning drawer count"
              />
            </div>
            <button className="primary" disabled={busy}>
              {busy ? "Opening…" : "Open New Shift"}
            </button>
          </form>
        ) : (
          <>
            <div className="vz-detail-grid" style={{ marginBottom: 16 }}>
              <div><small>Opened At</small><b>{date(currentShift.openedAt)}</b></div>
              <div><small>Opening Cash</small><b>{money(currentShift.openingCashMinor)}</b></div>
              <div><small>Cash Sales</small><b>{money(currentShift.cashSalesMinor)}</b></div>
              <div><small>Card Sales</small><b>{money(currentShift.cardSalesMinor)}</b></div>
              <div><small>Cash Refunds</small><b className="low-text">−{money(currentShift.cashRefundsMinor)}</b></div>
              <div><small>Cash In / Out</small><b>+{money(currentShift.cashInMinor)} / −{money(currentShift.cashOutMinor)}</b></div>
              <div><small>Expected Drawer Balance</small><b className="vz-teal-big">{money(currentShift.expectedCashMinor)}</b></div>
            </div>
            <div className="row" style={{ flexWrap: "wrap" }}>
              <button className="secondary" onClick={() => setMoveModal({ shift: currentShift, type: "cash_in" })}>
                <ArrowDownCircle size={15} /> Cash In
              </button>
              <button className="secondary" onClick={() => setMoveModal({ shift: currentShift, type: "cash_out" })}>
                <ArrowUpCircle size={15} /> Cash Out
              </button>
              <button className="primary" onClick={() => setCloseModal(currentShift)}>
                Close & Reconcile Shift
              </button>
            </div>
          </>
        )}
      </div>

      <div className="panel glass-card">
        <h2>Shift History</h2>
        {!shifts.length ? (
          <Empty text="No shifts recorded yet." />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Cashier</th>
                  <th>Opened</th>
                  <th>Status</th>
                  <th>Opening</th>
                  <th>Cash Sales</th>
                  <th>Expected</th>
                  <th>Actual</th>
                  <th>Variance</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {shifts.map((s) => (
                  <tr key={s._id}>
                    <td><b>{s.cashierName}</b></td>
                    <td><small>{date(s.openedAt)}</small></td>
                    <td><span className={`tag ${s.status === "open" ? "" : "tag-muted"}`}>{s.status}</span></td>
                    <td>{money(s.openingCashMinor)}</td>
                    <td>{money(s.cashSalesMinor)}</td>
                    <td><b>{money(s.expectedCashMinor)}</b></td>
                    <td>{s.status === "closed" ? money(s.actualCashMinor) : "—"}</td>
                    <td className={s.varianceMinor < 0 ? "vz-danger-text" : s.varianceMinor > 0 ? "low-text" : ""}>
                      {s.status === "closed" ? money(s.varianceMinor) : "—"}
                    </td>
                    <td>
                      {isOwner && s.status === "closed" && (
                        <button className="text-button" onClick={() => reopenShift(s)}>
                          Reopen
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {moveModal && (
        <Modal
          title={moveModal.type === "cash_in" ? "Record Cash In" : "Record Cash Out"}
          onClose={() => setMoveModal(null)}
        >
          <form onSubmit={submitMovement}>
            <Field label="Amount (LKR)" name="amount" type="number" min="0.01" step="0.01" required />
            <Field label="Reason" name="reason" minLength="3" required placeholder="Change float / petty cash expense" />
            <button className="primary wide" disabled={busy}>Save Cash Entry</button>
          </form>
        </Modal>
      )}

      {closeModal && (
        <Modal title="Close & Reconcile Shift" onClose={() => setCloseModal(null)}>
          <p className="quantity-help">
            Expected cash in drawer: <b>{money(closeModal.expectedCashMinor)}</b>
          </p>
          <form onSubmit={submitClose}>
            <Field
              label="Actual counted cash (LKR)"
              name="actualCash"
              type="number"
              min="0"
              step="0.01"
              required
              defaultValue={(closeModal.expectedCashMinor / 100).toFixed(2)}
            />
            <Field label="Closing notes" name="notes" placeholder="Any explanation for variance" />
            <button className="primary wide" disabled={busy}>Confirm Shift Close</button>
          </form>
        </Modal>
      )}
    </div>
  );
}

// ---------------- SUPPLIERS & PURCHASES ----------------

export function SuppliersView({ onChanged }) {
  const [suppliers, setSuppliers] = useState([]);
  const [modal, setModal] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setSuppliers(await api("/suppliers"));
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function save(e) {
    e.preventDefault();
    const b = Object.fromEntries(new FormData(e.currentTarget));
    b.balanceMinor = Math.round(Number(b.balance || 0) * 100);
    delete b.balance;
    b.active = modal.data ? modal.data.active : true;
    setBusy(true);
    setError("");
    try {
      await api(`/suppliers${modal.data ? "/" + modal.data._id : ""}`, {
        method: modal.data ? "PUT" : "POST",
        body: b,
      });
      setModal(null);
      setNotice("Supplier saved.");
      await load();
      await onChanged?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function archive(s) {
    if (!window.confirm(`Archive supplier "${s.name}"?`)) return;
    try {
      await api(`/suppliers/${s._id}`, { method: "DELETE" });
      setNotice("Supplier archived.");
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="panel glass-card">
      <div className="section-head">
        <div>
          <h2><Truck size={18} style={{ verticalAlign: "middle", marginRight: 6 }} /> Suppliers</h2>
          <small>Manage vendors, contact info, and outstanding purchase balances.</small>
        </div>
        <button className="primary" onClick={() => setModal({ data: null })}>
          <Plus size={16} /> Add supplier
        </button>
      </div>
      {error && <div className="alert error">{error}</div>}
      {notice && <div className="alert success">{notice}</div>}
      {!suppliers.length ? (
        <Empty text="Add your first supplier to create purchase orders." />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Supplier</th><th>Contact</th><th>Balance</th><th>Status</th><th /></tr>
            </thead>
            <tbody>
              {suppliers.map((s) => (
                <tr key={s._id}>
                  <td><b>{s.name}</b><small>{s.address}</small></td>
                  <td>
                    <span>{s.contactName || "—"}</span>
                    <small>{s.phone} {s.email}</small>
                  </td>
                  <td><b>{money(s.balanceMinor)}</b></td>
                  <td><span className="tag">{s.active ? "Active" : "Archived"}</span></td>
                  <td>
                    <button className="text-button" onClick={() => setModal({ data: s })}>Edit</button>
                    {s.active && (
                      <button className="text-button" onClick={() => archive(s)}>Archive</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {modal && (
        <Modal title={modal.data ? "Edit Supplier" : "Add Supplier"} onClose={() => setModal(null)}>
          <form onSubmit={save}>
            <div className="form-grid">
              <Field label="Company / Supplier Name" name="name" required defaultValue={modal.data?.name} />
              <Field label="Contact Person" name="contactName" defaultValue={modal.data?.contactName} />
              <Field label="Phone" name="phone" defaultValue={modal.data?.phone} />
              <Field label="Email" name="email" type="email" defaultValue={modal.data?.email} />
              <Field label="Address" name="address" defaultValue={modal.data?.address} />
              <Field
                label="Opening / Current Balance (LKR)"
                name="balance"
                type="number"
                step="0.01"
                defaultValue={((modal.data?.balanceMinor || 0) / 100).toFixed(2)}
              />
            </div>
            <Field label="Notes" name="notes" defaultValue={modal.data?.notes} />
            <button className="primary wide" disabled={busy}>Save Supplier</button>
          </form>
        </Modal>
      )}
    </div>
  );
}

export function PurchasesView({ products, onChanged }) {
  const [purchases, setPurchases] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [createOpen, setCreateOpen] = useState(false);
  const [receivePo, setReceivePo] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [po, sup] = await Promise.all([api("/purchases"), api("/suppliers?active=true")]);
      setPurchases(po);
      setSuppliers(sup);
    } catch (e) {
      setError(e.message);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  return (
    <div className="panel glass-card">
      <div className="section-head">
        <div>
          <h2><ClipboardList size={18} style={{ verticalAlign: "middle", marginRight: 6 }} /> Purchase Orders & Receiving</h2>
          <small>Stock increases ONLY when goods are received. Partial receipts and duplicate protection supported.</small>
        </div>
        <button className="primary" onClick={() => setCreateOpen(true)} disabled={!suppliers.length}>
          <Plus size={16} /> New Purchase Order
        </button>
      </div>
      {!suppliers.length && (
        <div className="alert warning">Add an active supplier first before creating a purchase order.</div>
      )}
      {error && <div className="alert error">{error}</div>}
      {notice && <div className="alert success">{notice}</div>}
      {!purchases.length ? (
        <Empty text="No purchase orders created yet." />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>PO #</th>
                <th>Supplier</th>
                <th>Invoice #</th>
                <th>Items</th>
                <th>Total</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {purchases.map((po) => (
                <tr key={po._id}>
                  <td><b>{po.poNumber}</b><small>{date(po.createdAt)}</small></td>
                  <td>{po.supplierName}</td>
                  <td><small>{po.invoiceNumber || "—"}</small></td>
                  <td>
                    {po.items.length} item{po.items.length === 1 ? "" : "s"}
                    <small>
                      {po.items.reduce((s, i) => s + i.receivedQtyMilli, 0) / 1000} /{" "}
                      {po.items.reduce((s, i) => s + i.orderedQtyMilli, 0) / 1000} received
                    </small>
                  </td>
                  <td><b>{money(po.totalMinor)}</b></td>
                  <td>
                    <span className={`tag ${po.status === "partial" ? "tag-warn" : po.status === "cancelled" ? "tag-danger" : ""}`}>
                      {po.status}
                    </span>
                  </td>
                  <td>
                    {!["received", "cancelled"].includes(po.status) && (
                      <button className="primary" onClick={() => setReceivePo(po)}>
                        Receive Stock
                      </button>
                    )}
                    {po.status !== "cancelled" && !po.receipts?.length && (
                      <button
                        className="text-button"
                        onClick={async () => {
                          if (!window.confirm(`Cancel ${po.poNumber}?`)) return;
                          try {
                            await api(`/purchases/${po._id}/cancel`, { method: "POST", body: {} });
                            await load();
                          } catch (e) {
                            setError(e.message);
                          }
                        }}
                      >
                        Cancel
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {createOpen && (
        <CreatePoModal
          suppliers={suppliers}
          products={products}
          busy={busy}
          onClose={() => setCreateOpen(false)}
          onSubmit={async (body) => {
            setBusy(true);
            setError("");
            try {
              const po = await api("/purchases", { method: "POST", body });
              setCreateOpen(false);
              setNotice(`Purchase order ${po.poNumber} created. Receive stock when goods arrive.`);
              await load();
            } catch (e) {
              setError(e.message);
            } finally {
              setBusy(false);
            }
          }}
        />
      )}

      {receivePo && (
        <ReceivePoModal
          po={receivePo}
          busy={busy}
          onClose={() => setReceivePo(null)}
          onSubmit={async (body) => {
            setBusy(true);
            setError("");
            try {
              const updated = await api(`/purchases/${receivePo._id}/receive`, {
                method: "POST",
                body,
              });
              setReceivePo(null);
              setNotice(`Stock received for ${updated.poNumber} (${updated.status}).`);
              await load();
              await onChanged?.();
            } catch (e) {
              setError(e.message);
            } finally {
              setBusy(false);
            }
          }}
        />
      )}
    </div>
  );
}

function CreatePoModal({ suppliers, products, busy, onClose, onSubmit }) {
  const [supplierId, setSupplierId] = useState(suppliers[0]?._id || "");
  const [invoiceNumber, setInvoiceNumber] = useState("");
  const [discount, setDiscount] = useState("0");
  const [extra, setExtra] = useState("0");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState([
    { productId: products[0]?._id || "", qty: "1", cost: String((products[0]?.costMinor || 0) / 100) },
  ]);

  function addLine() {
    const first = products[0];
    if (!first) return;
    setLines((l) => [...l, { productId: first._id, qty: "1", cost: String((first.costMinor || 0) / 100) }]);
  }

  return (
    <Modal title="Create Purchase Order" onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit({
            supplierId,
            invoiceNumber,
            discountMinor: Math.round(Number(discount || 0) * 100),
            additionalCostMinor: Math.round(Number(extra || 0) * 100),
            notes,
            items: lines.map((l) => ({
              productId: l.productId,
              orderedQtyMilli: Math.round(Number(l.qty || 0) * 1000),
              unitCostMinor: Math.round(Number(l.cost || 0) * 100),
            })),
          });
        }}
      >
        <div className="form-grid">
          <Field label="Supplier">
            <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
              {suppliers.map((s) => (
                <option key={s._id} value={s._id}>{s.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Supplier Invoice # (optional)" value={invoiceNumber} onChange={(e) => setInvoiceNumber(e.target.value)} />
        </div>
        <h3 style={{ margin: "10px 0 8px" }}>Items</h3>
        {lines.map((line, i) => (
          <div className="vz-po-line" key={i}>
            <select
              value={line.productId}
              onChange={(e) => {
                const p = products.find((x) => x._id === e.target.value);
                setLines((cur) =>
                  cur.map((x, idx) =>
                    idx === i
                      ? { ...x, productId: e.target.value, cost: String((p?.costMinor || 0) / 100) }
                      : x,
                  ),
                );
              }}
            >
              {products.map((p) => (
                <option key={p._id} value={p._id}>{p.name} ({p.unit})</option>
              ))}
            </select>
            <input
              type="number"
              min="0.001"
              step="0.001"
              placeholder="Qty"
              value={line.qty}
              onChange={(e) =>
                setLines((cur) => cur.map((x, idx) => (idx === i ? { ...x, qty: e.target.value } : x)))
              }
            />
            <input
              type="number"
              min="0"
              step="0.01"
              placeholder="Unit cost"
              value={line.cost}
              onChange={(e) =>
                setLines((cur) => cur.map((x, idx) => (idx === i ? { ...x, cost: e.target.value } : x)))
              }
            />
            {lines.length > 1 && (
              <button type="button" className="icon-button" onClick={() => setLines((cur) => cur.filter((_, idx) => idx !== i))}>
                <Trash2 size={15} />
              </button>
            )}
          </div>
        ))}
        <button type="button" className="secondary" style={{ marginBottom: 14 }} onClick={addLine}>
          <Plus size={14} /> Add product line
        </button>
        <div className="form-grid">
          <Field label="Discount (LKR)" type="number" min="0" step="0.01" value={discount} onChange={(e) => setDiscount(e.target.value)} />
          <Field label="Shipping / Additional Cost (LKR)" type="number" min="0" step="0.01" value={extra} onChange={(e) => setExtra(e.target.value)} />
        </div>
        <Field label="Notes" value={notes} onChange={(e) => setNotes(e.target.value)} />
        <button className="primary wide" disabled={busy}>Create Purchase Order</button>
      </form>
    </Modal>
  );
}

function ReceivePoModal({ po, busy, onClose, onSubmit }) {
  const [receiptKey] = useState(() => crypto.randomUUID());
  const [invoiceNumber, setInvoiceNumber] = useState(po.invoiceNumber || "");
  const [note, setNote] = useState("");
  const [rows, setRows] = useState(() =>
    po.items.map((i) => ({
      productId: i.productId,
      name: i.name,
      unit: i.unit,
      remaining: Math.max(0, i.orderedQtyMilli - i.receivedQtyMilli),
      qty: Math.max(0, i.orderedQtyMilli - i.receivedQtyMilli) / 1000,
    })),
  );

  return (
    <Modal title={`Receive Stock · ${po.poNumber}`} onClose={onClose}>
      <p className="quantity-help">
        Enter quantities physically received. Inventory increases immediately and is protected by a unique receipt key.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const items = rows
            .filter((r) => Number(r.qty) > 0)
            .map((r) => ({ productId: r.productId, qtyMilli: Math.round(Number(r.qty) * 1000) }));
          if (!items.length) return;
          onSubmit({ key: receiptKey, invoiceNumber, note, items });
        }}
      >
        <div className="table-wrap" style={{ marginBottom: 14 }}>
          <table>
            <thead><tr><th>Product</th><th>Remaining</th><th>Receive Now</th></tr></thead>
            <tbody>
              {rows.map((r, idx) => (
                <tr key={r.productId}>
                  <td><b>{r.name}</b></td>
                  <td>{qty(r.remaining)} {r.unit}</td>
                  <td>
                    <input
                      type="number"
                      min="0"
                      max={r.remaining / 1000}
                      step={["piece", "pack"].includes(r.unit) ? "1" : "0.001"}
                      disabled={r.remaining <= 0}
                      value={r.qty}
                      style={{ width: 100 }}
                      onChange={(e) =>
                        setRows((cur) =>
                          cur.map((x, i) => (i === idx ? { ...x, qty: e.target.value } : x)),
                        )
                      }
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="form-grid">
          <Field label="Supplier Invoice #" value={invoiceNumber} onChange={(e) => setInvoiceNumber(e.target.value)} />
          <Field label="Receiving Note" value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        <button className="primary wide" disabled={busy}>
          {busy ? "Receiving…" : "Confirm Stock Receipt"}
        </button>
      </form>
    </Modal>
  );
}

// ---------------- OFFLINE QUEUE MODAL ----------------

export function OfflineQueueModal({ items, syncing, onSync, onDismiss, onClose }) {
  return (
    <Modal title="Offline Transactions Queue" onClose={onClose}>
      <p className="quantity-help">
        Sales completed offline are stored securely in IndexedDB on this device and synced with idempotency keys once reconnected.
        Stock conflicts are never silently overwritten.
      </p>
      <div className="row" style={{ marginBottom: 14, justifyContent: "space-between" }}>
        <b>{items.length} queued transaction{items.length === 1 ? "" : "s"}</b>
        <button className="primary" disabled={syncing || !items.some((x) => x.status === "pending")} onClick={onSync}>
          <RefreshCw size={14} className={syncing ? "vz-spin" : ""} /> {syncing ? "Syncing…" : "Sync pending now"}
        </button>
      </div>
      {!items.length ? (
        <Empty text="All transactions are synced." />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr><th>Created</th><th>Items</th><th>Est. Total</th><th>Status</th><th /></tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.key}>
                  <td>
                    <small>{date(item.createdAt)}</small>
                    <small className="vz-mono">{item.key.slice(0, 8)}</small>
                  </td>
                  <td>{item.payload?.items?.length || 0}</td>
                  <td><b>{money(item.estimatedTotalMinor || 0)}</b></td>
                  <td>
                    <span className={`tag ${item.status === "conflict" || item.status === "failed" ? "tag-danger" : item.status === "pending" ? "tag-warn" : ""}`}>
                      {item.status}
                    </span>
                    {item.error && <small className="vz-danger-text">{item.error}</small>}
                  </td>
                  <td>
                    {["synced", "duplicate", "conflict", "failed"].includes(item.status) && (
                      <button className="text-button" onClick={() => onDismiss(item.key)}>
                        Dismiss
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Modal>
  );
}
