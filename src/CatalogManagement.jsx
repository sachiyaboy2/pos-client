import React, { useState, useMemo } from "react";
import {
  Plus,
  Search,
  Edit3,
  Power,
  Trash2,
  Layers,
  Ruler,
  ShieldCheck,
  AlertCircle,
  Check,
  RefreshCw,
} from "lucide-react";
import { api, date } from "./api";
import { Modal, Field, Empty } from "./components";

export function CategoriesView({ categories, onRefresh, onOpenProducts }) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [modal, setModal] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (categories || []).filter((c) => {
      if (statusFilter === "active" && !c.active) return false;
      if (statusFilter === "inactive" && c.active) return false;
      if (!q) return true;
      return `${c.name} ${c.description || ""}`.toLowerCase().includes(q);
    });
  }, [categories, search, statusFilter]);

  const activeCount = (categories || []).filter((c) => c.active).length;
  const totalAssigned = (categories || []).reduce(
    (sum, c) => sum + (c.productCount || 0),
    0,
  );

  async function saveCategory(e) {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.currentTarget));
    const body = {
      name: String(form.name || "").trim(),
      description: String(form.description || "").trim(),
      active: modal.data ? form.active === "true" : true,
    };
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api(`/categories${modal.data ? "/" + modal.data._id : ""}`, {
        method: modal.data ? "PUT" : "POST",
        body,
      });
      setModal(null);
      setNotice(modal.data ? "Category updated." : "Category created.");
      await onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(c) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api(`/categories/${c._id}`, {
        method: "PUT",
        body: {
          name: c.name,
          description: c.description || "",
          active: !c.active,
        },
      });
      setNotice(`Category "${c.name}" ${c.active ? "deactivated" : "activated"}.`);
      await onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function deleteCategory(c) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api(`/categories/${c._id}`, { method: "DELETE" });
      setConfirmDelete(null);
      setNotice(`Category "${c.name}" deleted.`);
      await onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="vz-ops-stack">
      <div className="vz-kpi-grid vz-kpi-compact">
        <div className="vz-kpi-card glass-card tone-teal">
          <div className="vz-kpi-top">
            <span className="vz-kpi-label">Total Categories</span>
            <span className="vz-iso-badge"><Layers size={16} /></span>
          </div>
          <strong className="vz-kpi-value">{categories.length}</strong>
        </div>
        <div className="vz-kpi-card glass-card tone-emerald">
          <div className="vz-kpi-top">
            <span className="vz-kpi-label">Active Categories</span>
            <span className="vz-iso-badge"><Check size={16} /></span>
          </div>
          <strong className="vz-kpi-value">{activeCount}</strong>
        </div>
        <div className="vz-kpi-card glass-card tone-slate">
          <div className="vz-kpi-top">
            <span className="vz-kpi-label">Inactive</span>
            <span className="vz-iso-badge"><Power size={16} /></span>
          </div>
          <strong className="vz-kpi-value">{categories.length - activeCount}</strong>
        </div>
        <div className="vz-kpi-card glass-card tone-indigo">
          <div className="vz-kpi-top">
            <span className="vz-kpi-label">Categorized Products</span>
            <span className="vz-iso-badge"><Layers size={16} /></span>
          </div>
          <strong className="vz-kpi-value">{totalAssigned}</strong>
        </div>
      </div>

      <div className="panel glass-card">
        <div className="section-head">
          <div>
            <h2>Category Management</h2>
            <small>
              Shop-specific categories isolated to your store. Deactivate categories still used by products to protect history.
            </small>
          </div>
          <div className="row" style={{ flexWrap: "wrap" }}>
            <button className="secondary" disabled={busy} onClick={onRefresh}>
              <RefreshCw size={14} /> Refresh
            </button>
            <button className="primary" onClick={() => { setError(""); setModal({ data: null }); }}>
              <Plus size={16} /> Add Category
            </button>
          </div>
        </div>

        <div className="vz-filter-bar">
          <div className="search-box compact">
            <Search size={16} />
            <input
              aria-label="Search categories"
              placeholder="Search category name or description…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            aria-label="Filter category status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All statuses</option>
            <option value="active">Active only</option>
            <option value="inactive">Inactive only</option>
          </select>
        </div>

        {error && (
          <div className="alert error" role="alert">
            <AlertCircle size={16} />
            <span>{error}</span>
            <button onClick={() => setError("")}>Dismiss</button>
          </div>
        )}
        {notice && (
          <div className="alert success" role="status">
            <Check size={16} /> {notice}
          </div>
        )}

        {!filtered.length ? (
          <Empty
            text={
              categories.length
                ? "No categories match your search filter."
                : "No categories yet. Add your first shop category (e.g. Grocery, Beverages, Electronics)."
            }
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Category Name</th>
                  <th>Description</th>
                  <th>Products</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => (
                  <tr key={c._id}>
                    <td><b>{c.name}</b></td>
                    <td><small>{c.description || "—"}</small></td>
                    <td>
                      <span className="vz-chip">
                        {c.productCount || 0} product{c.productCount === 1 ? "" : "s"}
                      </span>
                    </td>
                    <td>
                      <span className={`tag ${c.active ? "" : "tag-muted"}`}>
                        {c.active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td><small>{c.createdAt ? date(c.createdAt) : "—"}</small></td>
                    <td>
                      <div className="row" style={{ gap: 6, justifyContent: "flex-end" }}>
                        <button
                          className="secondary"
                          disabled={busy}
                          onClick={() => { setError(""); setModal({ data: c }); }}
                        >
                          <Edit3 size={14} /> Edit
                        </button>
                        <button
                          className="secondary"
                          disabled={busy}
                          onClick={() => toggleActive(c)}
                        >
                          <Power size={14} /> {c.active ? "Deactivate" : "Activate"}
                        </button>
                        <button
                          className="icon-button"
                          aria-label={`Delete ${c.name}`}
                          disabled={busy}
                          onClick={() => setConfirmDelete(c)}
                        >
                          <Trash2 size={15} />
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

      {modal && (
        <Modal
          title={modal.data ? `Edit Category · ${modal.data.name}` : "Add Category"}
          onClose={() => setModal(null)}
        >
          <form onSubmit={saveCategory}>
            <Field
              label="Category name"
              name="name"
              required
              maxLength={160}
              defaultValue={modal.data?.name || ""}
              placeholder="e.g. Grocery, Cosmetics, Bakery"
            />
            <label className="field">
              <span>Description (optional)</span>
              <textarea
                name="description"
                rows={3}
                maxLength={300}
                defaultValue={modal.data?.description || ""}
                placeholder="Short note describing products in this category"
                style={{
                  border: "1px solid #dce4df",
                  borderRadius: 9,
                  padding: "10px 12px",
                  background: "white",
                  color: "#203a32",
                  width: "100%",
                }}
              />
            </label>
            {modal.data && (
              <Field label="Status">
                <select name="active" defaultValue={String(modal.data.active)}>
                  <option value="true">Active (selectable for new products)</option>
                  <option value="false">Inactive (existing products kept safe)</option>
                </select>
              </Field>
            )}
            <button className="primary wide" disabled={busy}>
              {busy ? "Saving…" : modal.data ? "Save Category" : "Create Category"}
            </button>
          </form>
        </Modal>
      )}

      {confirmDelete && (
        <Modal title={`Delete Category · ${confirmDelete.name}`} onClose={() => setConfirmDelete(null)}>
          {(confirmDelete.productCount || 0) > 0 ? (
            <>
              <div className="alert warning">
                <AlertCircle size={18} />
                <span>
                  This category is currently assigned to <b>{confirmDelete.productCount}</b> product(s), so permanent deletion is blocked to protect your catalog and reports.
                </span>
              </div>
              <p className="quantity-help">
                Recommended: <b>Deactivate</b> this category instead so existing products remain intact while preventing it from being selected for new products.
              </p>
              <div className="row" style={{ justifyContent: "flex-end" }}>
                <button className="secondary" onClick={() => setConfirmDelete(null)}>Cancel</button>
                {confirmDelete.active && (
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={async () => {
                      const c = confirmDelete;
                      setConfirmDelete(null);
                      await toggleActive(c);
                    }}
                  >
                    Deactivate Instead
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              <p className="quantity-help">
                No products are assigned to <b>{confirmDelete.name}</b>. Deleting it permanently is safe.
              </p>
              <div className="row" style={{ justifyContent: "flex-end" }}>
                <button className="secondary" onClick={() => setConfirmDelete(null)}>Cancel</button>
                <button
                  className="primary"
                  style={{ background: "#b91c1c", borderColor: "#991b1b" }}
                  disabled={busy}
                  onClick={() => deleteCategory(confirmDelete)}
                >
                  Delete Permanently
                </button>
              </div>
            </>
          )}
        </Modal>
      )}
    </div>
  );
}

export function UnitsView({ units, onRefresh }) {
  const defaults = units?.defaults || [];
  const custom = units?.custom || [];
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [modal, setModal] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const q = search.trim().toLowerCase();
  const filteredDefaults = useMemo(
    () => defaults.filter((u) => !q || `${u.name} ${u.symbol}`.toLowerCase().includes(q)),
    [defaults, q],
  );
  const filteredCustom = useMemo(
    () =>
      custom.filter((u) => {
        if (statusFilter === "active" && !u.active) return false;
        if (statusFilter === "inactive" && u.active) return false;
        if (!q) return true;
        return `${u.name} ${u.symbol} ${u.description || ""}`.toLowerCase().includes(q);
      }),
    [custom, q, statusFilter],
  );

  async function saveUnit(e) {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.currentTarget));
    const body = {
      name: String(form.name || "").trim(),
      symbol: String(form.symbol || "").trim(),
      description: String(form.description || "").trim(),
      allowDecimal: form.allowDecimal === "true",
      active: modal.data ? form.active === "true" : true,
    };
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api(`/units${modal.data ? "/" + modal.data._id : ""}`, {
        method: modal.data ? "PUT" : "POST",
        body,
      });
      setModal(null);
      setNotice(modal.data ? "Custom unit updated." : "Custom unit added.");
      await onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(u) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api(`/units/${u._id}`, {
        method: "PUT",
        body: {
          name: u.name,
          symbol: u.symbol,
          description: u.description || "",
          allowDecimal: Boolean(u.allowDecimal),
          active: !u.active,
        },
      });
      setNotice(`Unit "${u.name}" ${u.active ? "deactivated" : "activated"}.`);
      await onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function deleteUnit(u) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await api(`/units/${u._id}`, { method: "DELETE" });
      setConfirmDelete(null);
      setNotice(`Custom unit "${u.name}" deleted.`);
      await onRefresh();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="vz-ops-stack">
      <div className="vz-kpi-grid vz-kpi-compact">
        <div className="vz-kpi-card glass-card tone-teal">
          <div className="vz-kpi-top">
            <span className="vz-kpi-label">Default System Units</span>
            <span className="vz-iso-badge"><ShieldCheck size={16} /></span>
          </div>
          <strong className="vz-kpi-value">{defaults.length}</strong>
        </div>
        <div className="vz-kpi-card glass-card tone-indigo">
          <div className="vz-kpi-top">
            <span className="vz-kpi-label">Custom Shop Units</span>
            <span className="vz-iso-badge"><Ruler size={16} /></span>
          </div>
          <strong className="vz-kpi-value">{custom.length}</strong>
        </div>
        <div className="vz-kpi-card glass-card tone-emerald">
          <div className="vz-kpi-top">
            <span className="vz-kpi-label">Active Custom Units</span>
            <span className="vz-iso-badge"><Check size={16} /></span>
          </div>
          <strong className="vz-kpi-value">{custom.filter((u) => u.active).length}</strong>
        </div>
        <div className="vz-kpi-card glass-card tone-slate">
          <div className="vz-kpi-top">
            <span className="vz-kpi-label">Products Using Custom</span>
            <span className="vz-iso-badge"><Ruler size={16} /></span>
          </div>
          <strong className="vz-kpi-value">
            {custom.reduce((sum, u) => sum + (u.productCount || 0), 0)}
          </strong>
        </div>
      </div>

      <div className="panel glass-card">
        <div className="section-head">
          <div>
            <h2>Unit Management</h2>
            <small>
              Built-in default units are always preserved. Add shop-specific custom units like dozen, bundle, roll, carton, pair, or tray.
            </small>
          </div>
          <div className="row" style={{ flexWrap: "wrap" }}>
            <button className="secondary" disabled={busy} onClick={onRefresh}>
              <RefreshCw size={14} /> Refresh
            </button>
            <button className="primary" onClick={() => { setError(""); setModal({ data: null }); }}>
              <Plus size={16} /> Add Custom Unit
            </button>
          </div>
        </div>

        <div className="vz-filter-bar">
          <div className="search-box compact">
            <Search size={16} />
            <input
              aria-label="Search units"
              placeholder="Search unit name or symbol…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select
            aria-label="Filter custom unit status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All custom statuses</option>
            <option value="active">Active custom</option>
            <option value="inactive">Inactive custom</option>
          </select>
        </div>

        {error && (
          <div className="alert error" role="alert">
            <AlertCircle size={16} />
            <span>{error}</span>
            <button onClick={() => setError("")}>Dismiss</button>
          </div>
        )}
        {notice && (
          <div className="alert success" role="status">
            <Check size={16} /> {notice}
          </div>
        )}

        <h3 style={{ margin: "6px 0 12px" }}>Built-in Default Units (Protected)</h3>
        <div className="table-wrap" style={{ marginBottom: 24 }}>
          <table>
            <thead>
              <tr>
                <th>Unit Name</th>
                <th>Symbol</th>
                <th>Quantity Type</th>
                <th>Products</th>
                <th>Type</th>
              </tr>
            </thead>
            <tbody>
              {filteredDefaults.map((u) => (
                <tr key={u.symbol}>
                  <td><b>{u.name}</b></td>
                  <td><span className="vz-mono">{u.symbol}</span></td>
                  <td>{u.allowDecimal ? "Decimal / measured" : "Whole numbers"}</td>
                  <td><span className="vz-chip">{u.productCount || 0}</span></td>
                  <td>
                    <span className={`tag ${u.legacy ? "tag-warn" : ""}`}>
                      {u.legacy ? "Legacy default" : "System default"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <h3 style={{ margin: "6px 0 12px" }}>Custom Units for Your Shop</h3>
        {!filteredCustom.length ? (
          <Empty
            text={
              custom.length
                ? "No custom units match your filter."
                : "No custom units yet. Create units like dozen, carton, bundle, roll, pair, bag, or can."
            }
          />
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Unit Name</th>
                  <th>Symbol</th>
                  <th>Quantity Type</th>
                  <th>Products</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {filteredCustom.map((u) => (
                  <tr key={u._id}>
                    <td>
                      <b>{u.name}</b>
                      {u.description && <small>{u.description}</small>}
                    </td>
                    <td><span className="vz-mono">{u.symbol}</span></td>
                    <td>{u.allowDecimal ? "Decimal allowed" : "Whole numbers"}</td>
                    <td><span className="vz-chip">{u.productCount || 0}</span></td>
                    <td>
                      <span className={`tag ${u.active ? "" : "tag-muted"}`}>
                        {u.active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td><small>{u.createdAt ? date(u.createdAt) : "—"}</small></td>
                    <td>
                      <div className="row" style={{ gap: 6, justifyContent: "flex-end" }}>
                        <button
                          className="secondary"
                          disabled={busy}
                          onClick={() => { setError(""); setModal({ data: u }); }}
                        >
                          <Edit3 size={14} /> Edit
                        </button>
                        <button
                          className="secondary"
                          disabled={busy}
                          onClick={() => toggleActive(u)}
                        >
                          <Power size={14} /> {u.active ? "Deactivate" : "Activate"}
                        </button>
                        <button
                          className="icon-button"
                          aria-label={`Delete ${u.name}`}
                          disabled={busy}
                          onClick={() => setConfirmDelete(u)}
                        >
                          <Trash2 size={15} />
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

      {modal && (
        <Modal
          title={modal.data ? `Edit Custom Unit · ${modal.data.name}` : "Add Custom Unit"}
          onClose={() => setModal(null)}
        >
          <form onSubmit={saveUnit}>
            <div className="form-grid">
              <Field
                label="Unit name"
                name="name"
                required
                maxLength={60}
                defaultValue={modal.data?.name || ""}
                placeholder="e.g. Dozen, Carton, Bundle"
              />
              <Field
                label="Symbol / abbreviation"
                name="symbol"
                required
                maxLength={24}
                pattern="[a-zA-Z0-9][a-zA-Z0-9._-]{0,23}"
                readOnly={Boolean(modal.data && (modal.data.productCount || 0) > 0)}
                defaultValue={modal.data?.symbol || ""}
                placeholder="e.g. dozen, ctn, roll"
              />
            </div>
            {modal.data && (modal.data.productCount || 0) > 0 && (
              <small style={{ marginTop: -8, marginBottom: 12 }}>
                Symbol is locked because {modal.data.productCount} product(s) use it.
              </small>
            )}
            <Field
              label="Description (optional)"
              name="description"
              maxLength={200}
              defaultValue={modal.data?.description || ""}
              placeholder="e.g. Sold as a pack of 12 items"
            />
            <div className="form-grid">
              <Field label="Quantity precision">
                <select name="allowDecimal" defaultValue={String(Boolean(modal.data?.allowDecimal))}>
                  <option value="false">Whole numbers (e.g. 1, 2, 3)</option>
                  <option value="true">Decimal allowed (up to 3 decimals)</option>
                </select>
              </Field>
              {modal.data && (
                <Field label="Status">
                  <select name="active" defaultValue={String(modal.data.active)}>
                    <option value="true">Active (selectable for new products)</option>
                    <option value="false">Inactive (existing products preserved)</option>
                  </select>
                </Field>
              )}
            </div>
            <button className="primary wide" disabled={busy}>
              {busy ? "Saving…" : modal.data ? "Save Custom Unit" : "Create Custom Unit"}
            </button>
          </form>
        </Modal>
      )}

      {confirmDelete && (
        <Modal title={`Delete Unit · ${confirmDelete.name}`} onClose={() => setConfirmDelete(null)}>
          {(confirmDelete.productCount || 0) > 0 ? (
            <>
              <div className="alert warning">
                <AlertCircle size={18} />
                <span>
                  This unit is assigned to <b>{confirmDelete.productCount}</b> product(s). Permanent deletion is blocked to preserve products and historical sales.
                </span>
              </div>
              <div className="row" style={{ justifyContent: "flex-end" }}>
                <button className="secondary" onClick={() => setConfirmDelete(null)}>Cancel</button>
                {confirmDelete.active && (
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={async () => {
                      const u = confirmDelete;
                      setConfirmDelete(null);
                      await toggleActive(u);
                    }}
                  >
                    Deactivate Instead
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              <p className="quantity-help">
                If any historical sales reference <b>{confirmDelete.symbol}</b>, deletion will also be blocked safely by the server. Otherwise it will be removed permanently.
              </p>
              <div className="row" style={{ justifyContent: "flex-end" }}>
                <button className="secondary" onClick={() => setConfirmDelete(null)}>Cancel</button>
                <button
                  className="primary"
                  style={{ background: "#b91c1c", borderColor: "#991b1b" }}
                  disabled={busy}
                  onClick={() => deleteUnit(confirmDelete)}
                >
                  Attempt Safe Delete
                </button>
              </div>
            </>
          )}
        </Modal>
      )}
    </div>
  );
}
