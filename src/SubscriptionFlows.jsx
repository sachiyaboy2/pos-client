import React, { useEffect, useState } from "react";
import { Check, Clock, Mail, RefreshCw } from "lucide-react";
import { api, money, date } from "./api";
import { Field } from "./components";
import "./public.css";

const showDate = (value) => (value ? date(value) : "—");

function RequestCard({ request, children }) {
  return (
    <article className="vz-renewal-card">
      <div className="vz-renewal-card-header">
        <div>
          <h3>
            {request.planName || "Subscription"} ·{" "}
            {request.period === "annual" ? "Annual" : "Monthly"}
          </h3>
          <small>Requested {showDate(request.createdAt)}</small>
        </div>
        <span className={`vz-status vz-status-${request.status}`}>
          {request.status}
        </span>
      </div>
      <p>
        <b>Plan price when requested:</b>{" "}
        {request.amountMinor > 0
          ? money(request.amountMinor)
          : "Quote required / amount agreed manually"}
      </p>
      <small>Reference: {request.reference || "—"}</small>
      {request.note && <p>{request.note}</p>}
      {request.adminNote && (
        <p>
          <b>Admin note:</b> {request.adminNote}
        </p>
      )}
      {request.reviewedAt && (
        <small>Reviewed {showDate(request.reviewedAt)}</small>
      )}
      {request.status === "approved" && request.newExpiresAt && (
        <p>
          <b>New expiry:</b> {showDate(request.newExpiresAt)}
        </p>
      )}
      {children}
    </article>
  );
}

export function RenewalPanel({ plans = [], onError }) {
  const [history, setHistory] = useState([]),
    [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [success, setSuccess] = useState("");
  const [selectedId, setSelectedId] = useState(""),
    [period, setPeriod] = useState("monthly");
  const [reference, setReference] = useState(""),
    [note, setNote] = useState("");
  const activePlans = plans.filter((p) => p.active !== false);
  const selected =
    activePlans.find((p) => p._id === selectedId) || activePlans[0];
  const amount =
    selected?.[period === "annual" ? "annualMinor" : "monthlyMinor"] || 0;
  const pending = history.some((r) => r.status === "pending");
  async function load() {
    setLoading(true);
    try {
      setHistory(await api("/renewals"));
    } catch (err) {
      setError(err.message);
      onError?.(err.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    load();
  }, []);
  async function submit(event) {
    event.preventDefault();
    if (!selected || busy) return;
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      await api("/renewals", {
        method: "POST",
        body: {
          planId: selected._id,
          period,
          reference: reference.trim(),
          note: note.trim(),
        },
      });
      setSuccess(
        "Your request has been saved for administrator review. Your subscription changes only after approval.",
      );
      setReference("");
      setNote("");
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="panel">
      <div className="section-head">
        <h2>Renew or change your plan</h2>
        <button
          type="button"
          className="secondary"
          disabled={busy || loading}
          onClick={load}
        >
          <RefreshCw size={15} />
          Refresh
        </button>
      </div>
      <div className="vz-renewal-note">
        Choose a plan and send a renewal request. An administrator verifies the
        payment or quote agreement outside this application before approving it.
        This form does not charge a card or make a bank payment. Existing paid
        time is preserved when an approved renewal extends your subscription.
      </div>
      {error && (
        <div className="vz-form-error" role="alert">
          {error}
        </div>
      )}
      {success && (
        <div className="vz-form-success" role="status">
          {success}
        </div>
      )}
      {pending ? (
        <div className="vz-renewal-note">
          <Clock
            size={17}
            style={{ verticalAlign: "middle", marginRight: 7 }}
          />
          You already have a pending request. Wait for it to be reviewed before
          submitting another.
        </div>
      ) : (
        <form className="vz-renewal-form" onSubmit={submit}>
          <div className="form-grid">
            <Field label="Requested plan">
              <select
                required
                value={selected?._id || ""}
                disabled={busy || !activePlans.length}
                onChange={(e) => setSelectedId(e.target.value)}
              >
                {!activePlans.length && (
                  <option value="">No active plans available</option>
                )}
                {activePlans.map((p) => (
                  <option value={p._id} key={p._id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Renewal period">
              <select
                value={period}
                disabled={busy}
                onChange={(e) => setPeriod(e.target.value)}
              >
                <option value="monthly">1 calendar month</option>
                <option value="annual">1 calendar year</option>
              </select>
            </Field>
          </div>
          <p style={{ marginBottom: 18 }}>
            <b>Plan price:</b>{" "}
            {amount > 0 ? money(amount) : "Pricing on request"}
            {amount === 0 && (
              <small>
                Use “Quote requested” as the reference if you have not agreed a
                price yet.
              </small>
            )}
          </p>
          <Field
            label="Payment or enquiry reference"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            required
            minLength={3}
            maxLength={160}
            disabled={busy}
            placeholder="Transfer reference or Quote requested"
          />
          <label className="field">
            <span>Note for the administrator (optional)</span>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={1000}
              rows={3}
              disabled={busy}
              placeholder="Add details that help the administrator review this request. Do not include card details."
            />
          </label>
          <button className="primary" disabled={busy || loading || !selected}>
            {busy ? "Sending request…" : "Request renewal"}
          </button>
        </form>
      )}
      <h3 style={{ margin: "22px 0 15px" }}>Renewal history</h3>
      {loading ? (
        <p className="vz-renewal-loading" role="status">
          Loading requests…
        </p>
      ) : !history.length ? (
        <p className="vz-inbox-empty">No renewal requests yet.</p>
      ) : (
        <div className="vz-renewal-history">
          {history.map((r) => (
            <RequestCard key={r._id} request={r} />
          ))}
        </div>
      )}
    </section>
  );
}

export function AdminInbox({ onChanged }) {
  const [tab, setTab] = useState("renewals"),
    [requests, setRequests] = useState([]),
    [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true),
    [busy, setBusy] = useState("");
  const [error, setError] = useState(""),
    [success, setSuccess] = useState("");
  const [review, setReview] = useState(null),
    [reviewNote, setReviewNote] = useState("");
  async function load() {
    setLoading(true);
    try {
      const [r, m] = await Promise.all([
        api("/admin/renewals"),
        api("/admin/messages"),
      ]);
      setRequests(r);
      setMessages(m);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    load();
  }, []);
  async function decide(event) {
    event.preventDefault();
    if (!review || busy) return;
    const decision = review;
    setBusy(decision.id);
    setError("");
    setSuccess("");
    try {
      await api(`/admin/renewals/${decision.id}/${decision.action}`, {
        method: "POST",
        body: { note: reviewNote.trim() },
      });
      setSuccess(
        decision.action === "approve"
          ? "Renewal approved. The shop subscription has been updated."
          : "Renewal request rejected. The shop subscription was not extended.",
      );
      setReview(null);
      setReviewNote("");
      await load();
      try {
        await onChanged?.();
      } catch {
        setError(
          "The decision was saved. Refresh the workspace to load the latest shop details.",
        );
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  }
  async function markRead(message) {
    setBusy(message._id);
    setError("");
    setSuccess("");
    try {
      await api(`/admin/messages/${message._id}`, {
        method: "PATCH",
        body: { status: "read" },
      });
      setMessages((current) =>
        current.map((m) =>
          m._id === message._id ? { ...m, status: "read" } : m,
        ),
      );
      setSuccess("Message marked as read.");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy("");
    }
  }
  function openReview(request, action) {
    setReview({ id: request._id, action });
    setReviewNote("");
    setError("");
    setSuccess("");
  }
  return (
    <section className="panel">
      <div className="section-head">
        <h2>Requests & enquiries</h2>
        <button
          className="secondary"
          disabled={!!busy || loading}
          onClick={load}
        >
          <RefreshCw size={15} />
          Refresh
        </button>
      </div>
      <div className="vz-admin-tabs" role="tablist" aria-label="Admin inbox">
        <button
          role="tab"
          aria-selected={tab === "renewals"}
          onClick={() => setTab("renewals")}
        >
          Renewals ({requests.filter((r) => r.status === "pending").length}{" "}
          pending)
        </button>
        <button
          role="tab"
          aria-selected={tab === "messages"}
          onClick={() => setTab("messages")}
        >
          Contact messages ({messages.filter((m) => m.status === "new").length}{" "}
          new)
        </button>
      </div>
      {error && (
        <div className="vz-form-error" role="alert">
          {error}
        </div>
      )}
      {success && (
        <div className="vz-form-success" role="status">
          {success}
        </div>
      )}
      {loading ? (
        <p className="vz-renewal-loading" role="status">
          Loading inbox…
        </p>
      ) : tab === "renewals" ? (
        <>
          <div className="vz-renewal-note">
            Verify the actual payment or quote agreement before approving. This
            application does not validate bank transfers or collect subscription
            payments. Approval extends from the later of now or the current
            expiry, preserving remaining subscription time.
          </div>
          {!requests.length ? (
            <p className="vz-inbox-empty">No renewal requests yet.</p>
          ) : (
            <div className="vz-renewal-history">
              {requests.map((r) => (
                <RequestCard key={r._id} request={r}>
                  <p>
                    <b>Shop:</b>{" "}
                    {typeof r.shopId === "object"
                      ? r.shopId?.name || "Unavailable shop"
                      : r.shopId}
                  </p>
                  {typeof r.shopId === "object" && r.shopId?.phone && (
                    <small>Shop phone: {r.shopId.phone}</small>
                  )}
                  {r.status === "pending" &&
                    (review?.id === r._id ? (
                      <form className="vz-admin-review" onSubmit={decide}>
                        <h3>
                          {review.action === "approve"
                            ? "Confirm payment verification"
                            : "Reject this request"}
                        </h3>
                        <p>
                          {review.action === "approve"
                            ? `Approve ${r.planName} for ${r.period === "annual" ? "one calendar year" : "one calendar month"} after verifying payment outside VALYZA.`
                            : "The request will be recorded as rejected. The current plan and expiry will remain unchanged."}
                        </p>
                        <label className="field">
                          <span>
                            Review note
                            {review.action === "reject"
                              ? " (required)"
                              : " (recommended)"}
                          </span>
                          <textarea
                            className="vz-admin-note"
                            value={reviewNote}
                            onChange={(e) => setReviewNote(e.target.value)}
                            required={review.action === "reject"}
                            minLength={
                              review.action === "reject" ? 3 : undefined
                            }
                            maxLength={1000}
                            rows={3}
                            disabled={!!busy}
                          />
                        </label>
                        <div className="vz-admin-actions">
                          <button className="primary" disabled={!!busy}>
                            {busy === r._id
                              ? "Saving decision…"
                              : review.action === "approve"
                                ? "Payment verified · Approve"
                                : "Confirm rejection"}
                          </button>
                          <button
                            type="button"
                            className="secondary"
                            disabled={!!busy}
                            onClick={() => setReview(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div className="vz-admin-actions">
                        <button
                          className="primary"
                          disabled={!!busy}
                          onClick={() => openReview(r, "approve")}
                        >
                          <Check size={16} />
                          Review approval
                        </button>
                        <button
                          className="secondary"
                          disabled={!!busy}
                          onClick={() => openReview(r, "reject")}
                        >
                          Reject request
                        </button>
                      </div>
                    ))}
                </RequestCard>
              ))}
            </div>
          )}
        </>
      ) : (
        <>
          <div className="vz-renewal-note">
            <Mail
              size={17}
              style={{ verticalAlign: "middle", marginRight: 7 }}
            />
            Messages submitted through the public Contact page are stored here.
            Reply manually using the sender's email; marking a message as read
            does not send a reply.
          </div>
          {!messages.length ? (
            <p className="vz-inbox-empty">No contact messages yet.</p>
          ) : (
            <div className="vz-renewal-history">
              {messages.map((m) => (
                <article className="vz-renewal-card" key={m._id}>
                  <div className="vz-renewal-card-header">
                    <div>
                      <h3>{m.name}</h3>
                      <small>{m.email}</small>
                      {m.phone && <small>{m.phone}</small>}
                      <small>{showDate(m.createdAt)}</small>
                    </div>
                    <span className={`vz-status vz-status-${m.status}`}>
                      {m.status}
                    </span>
                  </div>
                  <div className="vz-saved-message">{m.message}</div>
                  {m.status === "new" && (
                    <button
                      className="secondary"
                      disabled={!!busy}
                      onClick={() => markRead(m)}
                    >
                      {busy === m._id ? "Saving…" : "Mark as read"}
                    </button>
                  )}
                </article>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
