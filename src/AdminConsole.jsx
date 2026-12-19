import React, { useEffect, useState, useCallback } from "react";
import {
  Search,
  Database,
  Download,
  RefreshCw,
  ShieldAlert,
  CheckCircle2,
  Eye,
  Store,
  Users,
  ShoppingBag,
} from "lucide-react";
import { api, money, date } from "./api";
import { Modal } from "./components";

export function AdminConsole({ page, plans, audit, onEditShop, onEditPlan, onRefresh }) {
  if (page === "Plans") {
    return (
      <div className="panel glass-card">
        <div className="section-head">
          <h2>Subscription plans</h2>
          <button className="primary" onClick={() => onEditPlan(null)}>
            Create plan
          </button>
        </div>
        {plans.map((p) => (
          <div className="list-row" key={p._id}>
            <div>
              <b>{p.name}</b>
              <small>
                {p.maxProducts} products · {p.maxStaff} cashiers ·{" "}
                {p.reports ? "Analytics on" : "History only"} ·{" "}
                {p.active ? "Active" : "Disabled"}
              </small>
            </div>
            <button className="secondary" onClick={() => onEditPlan(p)}>
              Edit entitlements
            </button>
          </div>
        ))}
      </div>
    );
  }

  if (page === "Audit log") {
    return (
      <div className="panel glass-card">
        <h2>Recent audit events</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Action</th>
                <th>Shop</th>
                <th>Actor</th>
              </tr>
            </thead>
            <tbody>
              {audit.map((a) => (
                <tr key={a._id}>
                  <td>{date(a.createdAt)}</td>
                  <td><span className="tag">{a.action}</span></td>
                  <td><small>{a.shopId || "Platform"}</small></td>
                  <td><small>{a.actorId}</small></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (page === "Backups") {
    return <BackupPanel />;
  }

  return (
    <RegisteredShopsPanel
      plans={plans}
      onEditShop={onEditShop}
      onRefreshParent={onRefresh}
    />
  );
}

function RegisteredShopsPanel({ plans, onEditShop }) {
  const [q, setQ] = useState("");
  const [status, setStatus] = useState("");
  const [planId, setPlanId] = useState("");
  const [renewal, setRenewal] = useState("");
  const [sort, setSort] = useState("createdAt");
  const [dir, setDir] = useState("desc");
  const [page, setPage] = useState(1);
  const [data, setData] = useState({ items: [], total: 0, pageSize: 15, summary: {} });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedShop, setSelectedShop] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams({
        paginate: "true",
        page: String(page),
        pageSize: "15",
        sort,
        dir,
      });
      if (q.trim()) qs.set("q", q.trim());
      if (status) qs.set("status", status);
      if (planId) qs.set("planId", planId);
      if (renewal) qs.set("renewal", renewal);
      setData(await api(`/admin/shops?${qs}`));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [q, status, planId, renewal, sort, dir, page]);

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);

  async function openDetail(shopId) {
    setDetailLoading(true);
    setError("");
    try {
      setSelectedShop(await api(`/admin/shops/${shopId}`));
    } catch (e) {
      setError(e.message);
    } finally {
      setDetailLoading(false);
    }
  }

  const totalPages = Math.max(1, Math.ceil((data.total || 0) / (data.pageSize || 15)));
  const sum = data.summary || {};

  return (
    <div className="vz-admin-shops">
      <div className="vz-kpi-grid vz-kpi-compact">
        {[
          { label: "Registered Shops", val: sum.totalShops ?? 0, icon: Store, tone: "teal" },
          { label: "Active / Trial", val: `${sum.activeShops ?? 0} / ${sum.trialShops ?? 0}`, icon: CheckCircle2, tone: "emerald" },
          { label: "Pending Renewals", val: sum.pendingRenewals ?? 0, icon: ShieldAlert, tone: sum.pendingRenewals > 0 ? "amber" : "slate" },
          { label: "Platform Sales", val: money(sum.totalGmvMinor || 0), icon: ShoppingBag, tone: "indigo" },
        ].map((k) => {
          const Icon = k.icon;
          return (
            <div className={`vz-kpi-card glass-card tone-${k.tone}`} key={k.label}>
              <div className="vz-kpi-top">
                <span className="vz-kpi-label">{k.label}</span>
                <span className="vz-iso-badge"><Icon size={16} /></span>
              </div>
              <strong className="vz-kpi-value">{k.val}</strong>
            </div>
          );
        })}
      </div>

      <div className="panel glass-card">
        <div className="section-head">
          <div>
            <h2>Registered Shops ({data.total || 0})</h2>
            <small>Full merchant overview · Search, filter, sort, and inspect without exposing passwords or tokens.</small>
          </div>
          <button className="secondary" disabled={loading} onClick={load}>
            <RefreshCw size={14} className={loading ? "vz-spin" : ""} /> Refresh
          </button>
        </div>

        <div className="vz-filter-bar">
          <div className="search-box compact">
            <Search size={16} />
            <input
              placeholder="Search shop, ID, owner, email, phone…"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
            <option value="">All statuses</option>
            <option value="trial">Trial</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </select>
          <select value={planId} onChange={(e) => { setPlanId(e.target.value); setPage(1); }}>
            <option value="">All plans</option>
            {plans.map((p) => (
              <option key={p._id} value={p._id}>{p.name}</option>
            ))}
          </select>
          <select value={renewal} onChange={(e) => { setRenewal(e.target.value); setPage(1); }}>
            <option value="">All renewal states</option>
            <option value="current">Current</option>
            <option value="pending">Pending renewal</option>
            <option value="expired">Expired</option>
          </select>
          <select value={`${sort}:${dir}`} onChange={(e) => {
            const [s, d] = e.target.value.split(":");
            setSort(s);
            setDir(d);
            setPage(1);
          }}>
            <option value="createdAt:desc">Newest first</option>
            <option value="createdAt:asc">Oldest first</option>
            <option value="totalSalesMinor:desc">Highest sales</option>
            <option value="totalTransactions:desc">Most transactions</option>
            <option value="expiresAt:asc">Expiring soonest</option>
            <option value="lastLoginAt:desc">Latest login</option>
            <option value="name:asc">Name A–Z</option>
          </select>
        </div>

        {error && <div className="alert error">{error}</div>}

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Shop & ID</th>
                <th>Owner</th>
                <th>Plan & Status</th>
                <th>Subscription Dates</th>
                <th>Activity</th>
                <th>Sales / Orders</th>
                <th>Renewal</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.items.map((s) => (
                <tr key={s._id}>
                  <td>
                    <b>{s.name}</b>
                    <small className="vz-mono">{String(s._id).slice(-8)}</small>
                    {s.city && <small>{s.city}</small>}
                  </td>
                  <td>
                    <b>{s.ownerName}</b>
                    <small>{s.ownerEmail}</small>
                    {s.ownerPhone && <small>{s.ownerPhone}</small>}
                  </td>
                  <td>
                    <span className="tag">{s.planId?.name || "—"}</span>
                    <small className={s.status === "suspended" ? "vz-danger-text" : s.expired ? "low-text" : ""}>
                      {s.status}{s.expired ? " (expired)" : ""}
                    </small>
                  </td>
                  <td>
                    <small>Reg: {date(s.createdAt)}</small>
                    <small>Start: {date(s.subscriptionStartedAt)}</small>
                    <small>Exp: {date(s.expiresAt)}</small>
                  </td>
                  <td>
                    <small>Last login: {s.lastLoginAt ? date(s.lastLoginAt) : "Never"}</small>
                    <small>{s.totalProducts} products · {s.cashierCount} cashiers</small>
                  </td>
                  <td>
                    <b>{money(s.totalSalesMinor)}</b>
                    <small>{s.totalTransactions} txns</small>
                  </td>
                  <td>
                    <span className={`tag ${s.renewalStatus === "pending" ? "tag-warn" : s.renewalStatus === "expired" ? "tag-danger" : ""}`}>
                      {s.renewalStatus}
                    </span>
                  </td>
                  <td>
                    <div className="row" style={{ gap: 6 }}>
                      <button
                        className="secondary"
                        disabled={detailLoading}
                        onClick={() => openDetail(s._id)}
                      >
                        <Eye size={14} /> Details
                      </button>
                      <button className="primary" onClick={() => onEditShop(s)}>
                        Manage
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!loading && !data.items.length && (
                <tr>
                  <td colSpan="8" style={{ textAlign: "center", padding: 30 }}>
                    No shops match your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="vz-pagination">
          <small>Page {page} of {totalPages} · {data.total} total</small>
          <div className="row">
            <button className="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Previous
            </button>
            <button className="secondary" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
              Next
            </button>
          </div>
        </div>
      </div>

      {selectedShop && (
        <Modal
          title={`Shop Details · ${selectedShop.name}`}
          onClose={() => setSelectedShop(null)}
        >
          <div className="vz-detail-grid">
            <div><small>Shop ID</small><b className="vz-mono">{selectedShop._id}</b></div>
            <div><small>Business Type</small><b>{selectedShop.businessType || "Grocery"}</b></div>
            <div><small>Owner</small><b>{selectedShop.owner?.name || "—"}</b></div>
            <div><small>Owner Email</small><b>{selectedShop.owner?.email || "—"}</b></div>
            <div><small>Phone</small><b>{selectedShop.owner?.phone || selectedShop.phone || "—"}</b></div>
            <div><small>Location</small><b>{[selectedShop.address, selectedShop.city, selectedShop.district].filter(Boolean).join(", ") || "—"}</b></div>
            <div><small>Plan / Status</small><b>{selectedShop.planId?.name} · {selectedShop.status}</b></div>
            <div><small>Expires</small><b>{date(selectedShop.expiresAt)}</b></div>
            <div><small>Total Products</small><b>{selectedShop.productCount}</b></div>
            <div><small>Cashiers</small><b>{selectedShop.cashierCount}</b></div>
            <div><small>Total Sales</small><b>{money(selectedShop.totalSalesMinor)}</b></div>
            <div><small>Net Sales (after refunds)</small><b>{money(selectedShop.netSalesMinor)}</b></div>
            <div><small>Transactions</small><b>{selectedShop.totalTransactions}</b></div>
            <div><small>Last Login</small><b>{selectedShop.lastLoginAt ? date(selectedShop.lastLoginAt) : "Never"}</b></div>
          </div>

          <h3 style={{ margin: "18px 0 10px" }}>Recent Renewals</h3>
          {!selectedShop.renewals?.length ? (
            <small>No renewal requests recorded.</small>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Date</th><th>Plan</th><th>Period</th><th>Status</th></tr>
                </thead>
                <tbody>
                  {selectedShop.renewals.map((r) => (
                    <tr key={r._id}>
                      <td><small>{date(r.createdAt)}</small></td>
                      <td>{r.planName}</td>
                      <td>{r.period}</td>
                      <td><span className="tag">{r.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <h3 style={{ margin: "18px 0 10px" }}>Recent Activity</h3>
          {!selectedShop.recentAudits?.length ? (
            <small>No audit events recorded.</small>
          ) : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Date</th><th>Action</th></tr></thead>
                <tbody>
                  {selectedShop.recentAudits.slice(0, 10).map((a) => (
                    <tr key={a._id}>
                      <td><small>{date(a.createdAt)}</small></td>
                      <td><span className="tag">{a.action}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="row" style={{ marginTop: 18, justifyContent: "flex-end" }}>
            <button
              className="primary"
              onClick={() => {
                const s = selectedShop;
                setSelectedShop(null);
                onEditShop(s);
              }}
            >
              Manage Subscription
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function BackupPanel() {
  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setInfo(await api("/admin/backups"));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function triggerBackup() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const job = await api("/admin/backups", { method: "POST", body: {} });
      setNotice(`Compressed backup completed (${(job.bytes / 1024).toFixed(1)} KB, ${job.recordCount} records).`);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  const failed = info?.jobs?.find((j) => j.status === "failed");

  return (
    <div className="panel glass-card">
      <div className="section-head">
        <div>
          <h2><Database size={18} style={{ verticalAlign: "middle", marginRight: 6 }} /> Database Backups</h2>
          <small>Compressed gzip JSON archives stored outside MongoDB with automatic retention pruning.</small>
        </div>
        <div className="row">
          <button className="secondary" disabled={loading || busy} onClick={load}>
            <RefreshCw size={14} /> Refresh
          </button>
          <button className="primary" disabled={busy} onClick={triggerBackup}>
            <Database size={14} /> {busy ? "Running…" : "Run backup now"}
          </button>
        </div>
      </div>

      {error && <div className="alert error">{error}</div>}
      {notice && <div className="alert success">{notice}</div>}
      {failed && (
        <div className="alert warning">
          <ShieldAlert size={16} />
          <span>Recent backup failed: {failed.error}</span>
        </div>
      )}

      {info?.config && (
        <div className="vz-detail-grid" style={{ marginBottom: 18 }}>
          <div><small>Scheduled Backups</small><b>{info.config.enabled ? `Every ${info.config.intervalHours}h` : "Disabled (manual only)"}</b></div>
          <div><small>Storage Target</small><b>{info.config.storage === "supabase" ? "Supabase Storage" : "Server Local Disk (outside DB)"}</b></div>
          <div><small>Retention Policy</small><b>{info.config.retentionDays} days / max {info.config.maxFiles} files</b></div>
          <div><small>Passwords & Sessions</small><b>Excluded for security</b></div>
        </div>
      )}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Started</th>
              <th>Trigger</th>
              <th>Status</th>
              <th>Records</th>
              <th>Size</th>
              <th>Archive</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {(info?.jobs || []).map((j) => (
              <tr key={j._id}>
                <td>{date(j.startedAt)}</td>
                <td><span className="tag">{j.trigger}</span></td>
                <td>
                  <span className={`tag ${j.status === "failed" ? "tag-danger" : j.status === "completed" ? "" : "tag-warn"}`}>
                    {j.status}
                  </span>
                </td>
                <td>{j.recordCount}</td>
                <td>{j.bytes ? `${(j.bytes / 1024).toFixed(1)} KB` : "—"}</td>
                <td><small className="vz-mono">{j.filename || j.error || "—"}</small></td>
                <td>
                  {j.downloadable && (
                    <a className="text-button" href={`/api/admin/backups/${j._id}/download`}>
                      <Download size={14} /> Download
                    </a>
                  )}
                </td>
              </tr>
            ))}
            {!loading && !(info?.jobs || []).length && (
              <tr>
                <td colSpan="7" style={{ textAlign: "center", padding: 28 }}>
                  No backups yet. Click "Run backup now" to create your first compressed archive.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
