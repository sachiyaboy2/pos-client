import React, { useEffect, useRef, useState, useCallback } from "react";
import QuantityEditor from "./QuantityEditor";
import { isMeasured, isDecimalUnit, describeQuantity, lineSubtotal } from "./quantity";
import { CategoriesView, UnitsView } from "./CatalogManagement";
import PublicSite from "./PublicSite";
import { RenewalPanel, AdminInbox } from "./SubscriptionFlows";
import { LabelPrinter, CameraScanner } from "./BarcodeTools";
import ColomboClock from "./ColomboClock";
import CustomerDisplay from "./CustomerDisplay";
import OwnerDashboard from "./OwnerDashboard";
import { AdminConsole } from "./AdminConsole";
import {
  RefundsView,
  RefundModal,
  ShiftsView,
  SuppliersView,
  PurchasesView,
  OfflineQueueModal,
} from "./OperationsViews";
import { findProductByScan, createScanDeduper } from "./barcodeMatcher";
import {
  saveCatalogCache,
  loadCatalogCache,
  saveCartDraft,
  loadCartDraft,
  clearCartDraft,
  enqueueOfflineSale,
  updateOfflineSale,
  removeOfflineSale,
  listOfflineSales,
  clearSensitiveOfflineData,
} from "./offlineDb";
import {
  LayoutDashboard,
  ScanBarcode,
  Package,
  ReceiptText,
  Users,
  Settings,
  CreditCard,
  LogOut,
  Search,
  Plus,
  Minus,
  Trash2,
  ShoppingBasket,
  Layers,
  ShieldCheck,
  Check,
  Clock,
  AlertCircle,
  Menu,
  X,
  Monitor,
  RotateCcw,
  Wallet,
  Truck,
  ClipboardList,
  Database,
  Wifi,
  WifiOff,
  RefreshCw,
  Ruler,
} from "lucide-react";
import { api, money, qty, date, estimate } from "./api";
import {
  Picture,
  Field,
  Modal,
  ProductForm,
  Receipt,
  Empty,
  ImageField,
} from "./components";

const nav = [
  ["Dashboard", LayoutDashboard],
  ["Checkout", ScanBarcode],
  ["Products", Package],
  ["Categories", Layers],
  ["Units", Ruler],
  ["Stock", Layers],
  ["Sales", ReceiptText],
  ["Refunds", RotateCcw],
  ["Shifts", Wallet],
  ["Suppliers", Truck],
  ["Purchases", ClipboardList],
  ["Team", Users],
  ["Subscription", CreditCard],
  ["Settings", Settings],
];

function detectDisplayToken() {
  const pathMatch = window.location.pathname.match(/^\/display\/([a-f0-9]{48,64})$/i);
  if (pathMatch) return pathMatch[1];
  const params = new URLSearchParams(window.location.search);
  const queryToken = params.get("display");
  if (queryToken && /^[a-f0-9]{48,64}$/i.test(queryToken)) return queryToken;
  return null;
}

export default function App() {
  const displayTokenFromUrl = detectDisplayToken();
  if (displayTokenFromUrl) {
    return <CustomerDisplay token={displayTokenFromUrl} />;
  }
  return <ValyzaWorkspace />;
}

function ValyzaWorkspace() {
  const [me, setMe] = useState(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState("Checkout");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [publicView, setPublicView] = useState("home");
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [quantityEdit, setQuantityEdit] = useState(null);
  const [showLabels, setShowLabels] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const [refundTarget, setRefundTarget] = useState(null);

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [units, setUnits] = useState({ defaults: [], custom: [] });
  const [sales, setSales] = useState([]);
  const [stock, setStock] = useState([]);
  const [staff, setStaff] = useState([]);
  const [plans, setPlans] = useState([]);
  const [audit, setAudit] = useState([]);
  const [currentShift, setCurrentShift] = useState(null);

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [cart, setCart] = useState([]);
  const [held, setHeld] = useState(null);
  const [discount, setDiscount] = useState(0);
  const [payment, setPayment] = useState("cash");
  const [received, setReceived] = useState("");
  const [pending, setPending] = useState(null);
  const [receipt, setReceipt] = useState(null);
  const [modal, setModal] = useState(null);
  const [report, setReport] = useState(null);
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  // Offline POS state
  const [online, setOnline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true,
  );
  const [offlineQueue, setOfflineQueue] = useState([]);
  const [syncingOffline, setSyncingOffline] = useState(false);
  const [showOfflineModal, setShowOfflineModal] = useState(false);

  // Customer Display state
  const [displaySession, setDisplaySession] = useState(null);
  const displayChannelRef = useRef(null);
  const lastDisplayPaidRef = useRef(null);

  const scan = useRef(null);
  const checkoutLock = useRef(false);
  const cartRef = useRef(cart);
  cartRef.current = cart;
  const productsRef = useRef(products);
  productsRef.current = products;
  const scanDeduperRef = useRef(createScanDeduper(250));
  const scanBufferRef = useRef({ text: "", lastTime: 0 });
  const cartLoadedRef = useRef(false);

  const owner = me?.user.role === "owner";
  const admin = me?.user.role === "superadmin";
  const totals = estimate(cart, Math.round(discount * 100));

  const loadShift = useCallback(async () => {
    try {
      const s = await api("/shifts/current");
      setCurrentShift(s);
    } catch {}
  }, []);

  const refreshOfflineQueue = useCallback(async (user) => {
    if (!user || user.role === "superadmin") return;
    setOfflineQueue(await listOfflineSales(user._id, user.shopId));
  }, []);

  const refresh = useCallback(async () => {
    const current = await api("/auth/me");
    setMe(current);
    setPlans(await api("/plans"));
    if (current.user.role === "superadmin") {
      const [p, a] = await Promise.all([
        api("/admin/plans"),
        api("/admin/audit"),
      ]);
      setPlans(p);
      setAudit(a);
    } else {
      const [p, c, uList, s, shift] = await Promise.all([
        api("/products"),
        api("/categories"),
        api("/units").catch(() => ({ defaults: [], custom: [] })),
        api("/sales"),
        api("/shifts/current").catch(() => null),
      ]);
      setProducts(p);
      setCategories(c);
      setUnits(uList);
      setSales(s);
      setCurrentShift(shift);
      saveCatalogCache(current.user._id, current.user.shopId, {
        products: p,
        categories: c,
        units: uList,
        shop: current.shop,
        plan: current.plan,
      });
      if (current.user.role === "owner") {
        const [m, u] = await Promise.all([api("/stock"), api("/staff")]);
        setStock(m);
        setStaff(u);
      }
      await refreshOfflineQueue(current.user);
    }
    return current;
  }, [refreshOfflineQueue]);

  // Initial load + bfcache back-button guard
  useEffect(() => {
    refresh()
      .then(async (m) => {
        setPage(
          m.user.role === "superadmin"
            ? "Shops"
            : m.user.role === "owner"
              ? "Dashboard"
              : "Checkout",
        );
        try {
          const saved = JSON.parse(
            sessionStorage.getItem(`pending-${m.user._id}`) || "null",
          );
          setPending(saved);
        } catch {}
        if (m.user.role !== "superadmin") {
          const draft = await loadCartDraft(m.user._id, m.user.shopId);
          if (draft?.cart?.length) {
            setCart(draft.cart);
            setDiscount(draft.discount || 0);
            setPayment(draft.payment || "cash");
          }
          cartLoadedRef.current = true;
        }
      })
      .catch((e) => {
        if (e.status !== 401) setError(e.message);
      })
      .finally(() => setLoading(false));

    const handlePageShow = (event) => {
      if (event.persisted) {
        api("/auth/me")
          .then((m) => setMe(m))
          .catch(() => {
            setMe(null);
            setPublicView("login");
          });
      }
    };
    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, []);

  // Persist cart draft to IndexedDB for offline resilience
  useEffect(() => {
    if (!me || admin || !cartLoadedRef.current) return;
    if (cart.length > 0) {
      saveCartDraft(me.user._id, me.user.shopId, { cart, discount, payment });
    } else {
      clearCartDraft(me.user._id, me.user.shopId);
    }
  }, [cart, discount, payment, me, admin]);

  // Online / offline detection & auto-sync queue on reconnect
  const syncOfflineQueue = useCallback(async () => {
    if (!me || admin || syncingOffline || !navigator.onLine) return;
    const queued = await listOfflineSales(me.user._id, me.user.shopId);
    const pendingItems = queued.filter((q) => q.status === "pending");
    if (!pendingItems.length) return;
    setSyncingOffline(true);
    try {
      const { results } = await api("/sales/sync", {
        method: "POST",
        body: { sales: pendingItems.map((p) => p.payload) },
      });
      let syncedCount = 0;
      let conflictCount = 0;
      for (const r of results || []) {
        if (r.status === "synced" || r.status === "duplicate") {
          syncedCount++;
          await updateOfflineSale(r.key, {
            status: r.status,
            saleId: r.sale?._id,
            invoice: r.sale?.invoice,
            syncedAt: new Date().toISOString(),
            error: "",
          });
        } else {
          conflictCount++;
          await updateOfflineSale(r.key, {
            status: r.status,
            error: r.message || "Conflict requires review",
          });
        }
      }
      await refreshOfflineQueue(me.user);
      await refresh();
      if (conflictCount > 0) {
        setError(
          `${conflictCount} offline sale(s) have stock conflicts and need review. Open the Offline Queue to inspect.`,
        );
      } else if (syncedCount > 0) {
        setNotice(`${syncedCount} offline sale(s) synced successfully.`);
      }
    } catch {
      // Remain pending until next reconnect
    } finally {
      setSyncingOffline(false);
    }
  }, [me, admin, syncingOffline, refresh, refreshOfflineQueue]);

  useEffect(() => {
    const goOnline = () => {
      setOnline(true);
      syncOfflineQueue();
    };
    const goOffline = () => setOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, [syncOfflineQueue]);

  // Customer Display sync effect (BroadcastChannel + server SSE push)
  const pushDisplayState = useCallback(
    async (state) => {
      if (!displaySession?.token) return;
      const packet = {
        shop: displaySession.shop,
        state: { ...state, updatedAt: new Date().toISOString() },
      };
      try {
        displayChannelRef.current?.postMessage(packet);
      } catch {}
      try {
        if (navigator.onLine) {
          await api(`/display-sessions/${displaySession.token}`, {
            method: "PUT",
            body: state,
          });
        }
      } catch {}
    },
    [displaySession],
  );

  useEffect(() => {
    if (!displaySession?.token) return;
    if (cart.length > 0) {
      lastDisplayPaidRef.current = null;
      pushDisplayState({
        status: "active",
        items: cart.map((p) => ({
          name: p.name,
          unit: p.unit,
          qtyMilli: p.qtyMilli,
          priceMinor: p.priceMinor,
          lineTotalMinor: lineSubtotal(p.priceMinor, p.qtyMilli),
        })),
        subtotalMinor: totals.subtotal,
        discountMinor: totals.discount,
        taxMinor: totals.tax,
        totalMinor: totals.total,
        paymentMethod: payment,
        receivedMinor: payment === "cash" ? Math.round(Number(received || 0) * 100) : 0,
        changeMinor:
          payment === "cash"
            ? Math.max(0, Math.round(Number(received || 0) * 100) - totals.total)
            : 0,
        invoice: "",
        message: "Scanning your order…",
      });
    } else if (!lastDisplayPaidRef.current) {
      pushDisplayState({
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
      });
    }
  }, [cart, totals.subtotal, totals.discount, totals.tax, totals.total, payment, received, displaySession]);

  async function launchCustomerDisplay() {
    setError("");
    try {
      const session =
        displaySession ||
        (await api("/display-sessions", { method: "POST", body: {} }));
      setDisplaySession(session);
      try {
        displayChannelRef.current?.close();
        if (typeof BroadcastChannel !== "undefined") {
          displayChannelRef.current = new BroadcastChannel(
            `valyza-display-${session.token}`,
          );
        }
      } catch {}
      const url = `${window.location.origin}/display/${session.token}`;
      window.open(url, "valyza-customer-display", "noopener,width=1024,height=720");
      setNotice("Customer display launched in a separate window.");
    } catch (e) {
      setError(e.message);
    }
  }

  async function performSignOut() {
    setConfirmLogout(false);
    setBusy(true);
    const uid = me?.user._id;
    const sid = me?.user.shopId;
    try {
      if (displaySession?.token) {
        await api(`/display-sessions/${displaySession.token}`, {
          method: "DELETE",
        }).catch(() => {});
      }
      await api("/auth/logout", { method: "POST", body: {} }).catch(() => {});
    } finally {
      displayChannelRef.current?.close();
      displayChannelRef.current = null;
      setDisplaySession(null);
      if (uid) sessionStorage.removeItem(`pending-${uid}`);
      sessionStorage.clear();
      await clearSensitiveOfflineData(uid, sid, false);
      setMe(null);
      setProducts([]);
      setCategories([]);
      setUnits({ defaults: [], custom: [] });
      setSales([]);
      setStock([]);
      setStaff([]);
      setAudit([]);
      setCurrentShift(null);
      setCart([]);
      setHeld(null);
      setDiscount(0);
      setReceived("");
      setSearch("");
      setCategory("");
      setPending(null);
      setReceipt(null);
      setModal(null);
      setReport(null);
      setQuantityEdit(null);
      setShowLabels(false);
      setShowCamera(false);
      setRefundTarget(null);
      setOfflineQueue([]);
      setError("");
      setNotice("");
      setMobileMenu(false);
      setBusy(false);
      setPublicView("login");
      cartLoadedRef.current = false;
      try {
        window.history.replaceState(null, "", "/");
      } catch {}
    }
  }

  async function action(fn, message) {
    setError("");
    setBusy(true);
    try {
      await fn();
      setNotice(message || "Saved");
      setModal(null);
      await refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 5000);
    return () => clearTimeout(t);
  }, [notice]);

  const add = useCallback(
    (p) => {
      if (pending) return;
      setError("");
      if (!p || !p.active) {
        setError("This product is unavailable.");
        return;
      }
      if (p.stockMilli <= 0) {
        setError(`Out of stock: ${p.name}`);
        return;
      }
      const existing = cartRef.current.find((x) => x._id === p._id);
      if (isDecimalUnit(p.unit, units.custom)) {
        setQuantityEdit({ product: p, existing: existing?.qtyMilli });
        return;
      }
      const nextQty = (existing?.qtyMilli || 0) + 1000;
      if (nextQty > p.stockMilli) {
        setError(
          `Only ${describeQuantity(p.stockMilli, p.unit)} of ${p.name} available.`,
        );
        return;
      }
      setCart((c) => {
        const old = c.find((x) => x._id === p._id);
        return old
          ? c.map((x) => (x._id === p._id ? { ...x, qtyMilli: (x.qtyMilli || 0) + 1000 } : x))
          : [...c, { ...p, qtyMilli: 1000 }];
      });
    },
    [pending],
  );

  const handleScanCode = useCallback(
    (rawCode) => {
      if (scanDeduperRef.current(rawCode)) return;
      const match = findProductByScan(productsRef.current, rawCode);
      if (match) {
        add(match.product);
        setSearch("");
      } else {
        setError(`Barcode / SKU not found: "${rawCode}". Try searching by product name.`);
      }
    },
    [add],
  );

  // Global USB keyboard-wedge barcode listener on Checkout screen
  useEffect(() => {
    if (!me || admin || page !== "Checkout" || modal || quantityEdit || showLabels || showCamera || receipt)
      return;
    const onKeyDown = (e) => {
      const tag = e.target?.tagName?.toLowerCase();
      const isEditable =
        tag === "input" || tag === "textarea" || tag === "select" || e.target?.isContentEditable;
      if (isEditable) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const now = Date.now();
      const buf = scanBufferRef.current;
      if (now - buf.lastTime > 120) buf.text = "";

      if (e.key === "Enter" && buf.text.length >= 2) {
        e.preventDefault();
        e.stopPropagation();
        const code = buf.text;
        buf.text = "";
        buf.lastTime = 0;
        handleScanCode(code);
        return;
      }
      if (e.key.length === 1) {
        buf.text += e.key;
        buf.lastTime = now;
      }
    };
    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [me, admin, page, modal, quantityEdit, showLabels, showCamera, receipt, handleScanCode]);

  function setQuantity(p, value) {
    if (pending) return;
    const live = productsRef.current.find((x) => x._id === p._id) || p;
    const q = Math.round(Number(value) * 1000);
    if (!Number.isFinite(q) || q <= 0) {
      setError("Quantity must be greater than zero. Use Remove to delete a line.");
      return;
    }
    if (q > live.stockMilli) {
      setError(`Only ${describeQuantity(live.stockMilli, live.unit)} is available.`);
      return;
    }
    if (!isDecimalUnit(live.unit, units.custom) && q % 1000) {
      setError(`Quantities for unit "${live.unit}" must be whole numbers.`);
      return;
    }
    setError("");
    setCart((c) => c.map((x) => (x._id === p._id ? { ...x, qtyMilli: q } : x)));
  }

  async function checkout() {
    if (checkoutLock.current) return;
    checkoutLock.current = true;
    setBusy(true);
    setError("");

    const receivedMinor =
      payment === "cash" ? Math.round(Number(received || 0) * 100) : 0;
    const body = pending || {
      key: crypto.randomUUID(),
      items: cart.map((p) => ({ productId: p._id, qtyMilli: p.qtyMilli })),
      discountBps: owner ? Math.round(discount * 100) : 0,
      paymentMethod: payment,
      receivedMinor,
    };

    // Offline fallback: enqueue in IndexedDB with idempotency key
    if (!navigator.onLine) {
      const localSale = {
        _id: `offline-${body.key}`,
        key: body.key,
        invoice: `OFFLINE-${body.key.slice(0, 8).toUpperCase()}`,
        createdAt: new Date().toISOString(),
        cashierName: me.user.name,
        source: "offline-sync",
        paymentMethod: body.paymentMethod,
        subtotalMinor: totals.subtotal,
        discountMinor: totals.discount,
        taxMinor: totals.tax,
        totalMinor: totals.total,
        receivedMinor: body.paymentMethod === "cash" ? receivedMinor : totals.total,
        changeMinor:
          body.paymentMethod === "cash" ? Math.max(0, receivedMinor - totals.total) : 0,
        shopSnapshot: {
          name: me.shop.name,
          address: me.shop.address,
          phone: me.shop.phone,
          image: me.shop.image,
          footer: me.shop.footer,
          receiptWidth: me.shop.receiptWidth,
        },
        lines: cart.map((p) => {
          const sub = lineSubtotal(p.priceMinor, p.qtyMilli);
          return {
            productId: p._id,
            name: p.name,
            unit: p.unit,
            qtyMilli: p.qtyMilli,
            priceMinor: p.priceMinor,
            taxBps: p.taxBps || 0,
            discountMinor: 0,
            taxMinor: 0,
            totalMinor: sub,
          };
        }),
      };
      await enqueueOfflineSale({
        key: body.key,
        userId: me.user._id,
        shopId: me.user.shopId,
        payload: body,
        estimatedTotalMinor: totals.total,
        status: "pending",
        createdAt: localSale.createdAt,
        error: "",
      });
      await refreshOfflineQueue(me.user);
      setReceipt(localSale);
      setCart([]);
      setReceived("");
      setDiscount(0);
      setNotice("Saved offline! Will sync automatically once reconnected.");
      setBusy(false);
      checkoutLock.current = false;
      return;
    }

    setPending(body);
    sessionStorage.setItem(`pending-${me.user._id}`, JSON.stringify(body));
    try {
      const sale = await api("/sales", { method: "POST", body });
      lastDisplayPaidRef.current = sale.invoice;
      if (displaySession?.token) {
        pushDisplayState({
          status: "paid",
          items: [],
          subtotalMinor: sale.subtotalMinor,
          discountMinor: sale.discountMinor,
          taxMinor: sale.taxMinor,
          totalMinor: sale.totalMinor,
          paymentMethod: sale.paymentMethod,
          receivedMinor: sale.receivedMinor,
          changeMinor: sale.changeMinor,
          invoice: sale.invoice,
          message: "Payment received! Thank you for shopping with us.",
        });
      }
      setReceipt(sale);
      setCart([]);
      setReceived("");
      setDiscount(0);
      setPending(null);
      sessionStorage.removeItem(`pending-${me.user._id}`);
      await refresh();
    } catch (e) {
      setError(e.message);
      if (e.status === 409) {
        // Immediately refresh stock so cashier sees actual server quantities
        await refresh().catch(() => {});
      }
      if (e.status && e.status < 500) {
        setPending(null);
        sessionStorage.removeItem(`pending-${me.user._id}`);
      }
    } finally {
      setBusy(false);
      checkoutLock.current = false;
    }
  }

  async function filterSales() {
    setBusy(true);
    try {
      const params = new URLSearchParams();
      if (from) params.set("from", new Date(`${from}T00:00:00+05:30`).toISOString());
      if (to) {
        const end = new Date(`${to}T00:00:00+05:30`);
        end.setUTCDate(end.getUTCDate() + 1);
        params.set("to", end.toISOString());
      }
      setSales(await api(`/sales?${params}`));
      if (owner && me.plan?.reports) setReport(await api(`/reports?${params}`));
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  if (loading)
    return (
      <div className="loading">
        <ShoppingBasket size={42} />
        <h2>Opening VALYZA…</h2>
      </div>
    );

  if (!me && publicView === "home")
    return (
      <PublicSite
        onLogin={() => setPublicView("login")}
        onRegister={() => setPublicView("register")}
      />
    );

  if (!me)
    return (
      <Auth
        initialRegister={publicView === "register"}
        onHome={() => setPublicView("home")}
        onLogin={async () => {
          setLoading(true);
          try {
            const m = await refresh();
            setPage(
              m.user.role === "superadmin"
                ? "Shops"
                : m.user.role === "owner"
                  ? "Dashboard"
                  : "Checkout",
            );
            try {
              setPending(
                JSON.parse(sessionStorage.getItem(`pending-${m.user._id}`) || "null"),
              );
            } catch {}
            if (m.user.role !== "superadmin") {
              const draft = await loadCartDraft(m.user._id, m.user.shopId);
              if (draft?.cart?.length) setCart(draft.cart);
              cartLoadedRef.current = true;
            }
          } finally {
            setLoading(false);
          }
        }}
      />
    );

  const filtered = products.filter(
    (p) =>
      (page === "Products" || p.active) &&
      (!category || p.categoryId === category) &&
      `${p.name} ${p.barcode || ""} ${p.sku || ""}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );

  const pendingOfflineCount = offlineQueue.filter((x) => x.status === "pending").length;
  const conflictOfflineCount = offlineQueue.filter((x) =>
    ["conflict", "failed"].includes(x.status),
  ).length;

  const navItems = admin
    ? [
        ["Shops", LayoutDashboard],
        ["Plans", CreditCard],
        ["Requests", CreditCard],
        ["Backups", Database],
        ["Audit log", ShieldCheck],
      ]
    : nav.filter(
        ([p]) =>
          owner ||
          ["Checkout", "Sales", "Refunds", "Shifts", "Subscription", "Settings"].includes(p),
      );

  return (
    <div className="app-shell">
      <div
        className={`vz-sidebar-backdrop ${mobileMenu ? "is-open" : ""}`}
        onClick={() => setMobileMenu(false)}
      />
      <aside className={`sidebar ${mobileMenu ? "is-open" : ""}`}>
        <div className="brand" style={{ justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
            <div className="brand-icon">
              <ShoppingBasket />
            </div>
            <div>
              VALYZA<span>POINT OF SALE</span>
            </div>
          </div>
          {mobileMenu && (
            <button
              className="icon-button"
              aria-label="Close navigation"
              onClick={() => setMobileMenu(false)}
            >
              <X size={20} />
            </button>
          )}
        </div>
        <div className="shop-label">
          <span className="shop-avatar">{admin ? "V" : me.shop.name[0]}</span>
          <div>
            <b>{admin ? "Platform console" : me.shop.name}</b>
            <small>{admin ? "VEXA Studio" : me.plan?.name + " plan"}</small>
          </div>
        </div>
        <p className="nav-label">WORKSPACE</p>
        <nav aria-label="Primary navigation">
          {navItems.map(([label, Icon]) => (
            <button
              key={label}
              className={page === label ? "active" : ""}
              onClick={() => {
                setPage(label);
                setSearch("");
                setCategory("");
                setMobileMenu(false);
              }}
            >
              <Icon size={18} />
              {label}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="help-card">
            <ShieldCheck size={20} />
            <b>Every sale, simplified.</b>
            <small>{me.user.name} · {me.user.role}</small>
          </div>
          <button
            className="logout"
            onClick={() => setConfirmLogout(true)}
            aria-label="Sign out of VALYZA POS"
          >
            <LogOut size={17} /> Sign out
          </button>
        </div>
      </aside>

      <main>
        <header className="topbar">
          <div className="row" style={{ gap: 10 }}>
            <button
              className="vz-mobile-nav-btn"
              aria-label="Open navigation menu"
              onClick={() => setMobileMenu(true)}
            >
              <Menu size={20} />
            </button>
            <div className="breadcrumb">
              Workspace <span>/</span> <b>{page}</b>
            </div>
          </div>
          <div className="row" style={{ gap: 10 }}>
            <ColomboClock variant="topbar" />
            <span className="user-avatar">{me.user.name[0]}</span>
            <div className="user-label">
              <b>{me.user.name}</b>
              <small>{me.user.role}</small>
            </div>
            <button
              className="topbar-signout"
              onClick={() => setConfirmLogout(true)}
              aria-label="Sign out"
            >
              <LogOut size={15} />
              <span>Sign out</span>
            </button>
          </div>
        </header>

        <div className="workspace">
          {page !== "Dashboard" && (
            <div className="page-heading">
              <div>
                <p className="eyebrow">
                  {admin
                    ? "PLATFORM MANAGEMENT"
                    : page === "Checkout"
                      ? "FAST RETAIL CHECKOUT"
                      : "WORKSPACE"}
                </p>
                <h1>{page === "Checkout" ? "Ready for the next sale." : page}</h1>
                <p>
                  {page === "Checkout"
                    ? "Scan barcodes anytime, search, and check out smoothly."
                    : admin
                      ? "Manage registered shops, plans, renewals, and backups."
                      : `${me.shop.name} · LKR · Asia/Colombo`}
                </p>
              </div>
              {!admin && (
                <span
                  className={
                    "pill " +
                    (me.shop.status === "suspended" ||
                    new Date(me.shop.expiresAt) < new Date()
                      ? "warning"
                      : "")
                  }
                >
                  <span /> {me.shop.status} · {me.plan?.name}
                </span>
              )}
            </div>
          )}

          {error && (
            <div className="alert error" role="alert">
              <AlertCircle size={18} />
              <span>{error}</span>
              <button onClick={() => setError("")}>Dismiss</button>
            </div>
          )}
          {notice && (
            <div className="alert success" role="status">
              <Check size={18} />
              {notice}
            </div>
          )}
          {pending && (
            <div className="alert warning">
              <Clock size={18} />
              <span>
                A checkout needs confirmation. Retry safely with the same bill reference.
              </span>
              <button disabled={busy} onClick={checkout}>
                Retry checkout
              </button>
            </div>
          )}

          {admin && page === "Requests" ? (
            <AdminInbox onChanged={refresh} />
          ) : admin ? (
            <AdminConsole
              page={page}
              plans={plans}
              audit={audit}
              onRefresh={refresh}
              onEditShop={(s) => setModal({ type: "subscription", data: s })}
              onEditPlan={(p) => setModal({ type: "plan", data: p })}
            />
          ) : (
            <>
              {page === "Dashboard" && owner && (
                <OwnerDashboard
                  shop={me.shop}
                  onNavigate={setPage}
                  onReceipt={setReceipt}
                />
              )}

              {page === "Checkout" && (
                <>
                  <div className="vz-pos-toolbar">
                    <span className={`vz-status-pill ${online ? "" : "is-offline"}`}>
                      {online ? <Wifi size={14} /> : <WifiOff size={14} />}
                      {online ? "Online" : "Offline Mode (IndexedDB)"}
                    </span>
                    {(pendingOfflineCount > 0 || conflictOfflineCount > 0) && (
                      <button
                        className="vz-status-pill is-pending"
                        onClick={() => setShowOfflineModal(true)}
                      >
                        <RefreshCw size={13} className={syncingOffline ? "vz-spin" : ""} />
                        {pendingOfflineCount} pending
                        {conflictOfflineCount > 0 ? ` · ${conflictOfflineCount} conflict` : ""}
                      </button>
                    )}
                    <button
                      className="secondary"
                      onClick={() => setPage("Shifts")}
                    >
                      <Wallet size={14} />
                      {currentShift
                        ? `Shift Open (${money(currentShift.expectedCashMinor)})`
                        : "Open Shift"}
                    </button>
                    <button
                      className="secondary"
                      onClick={launchCustomerDisplay}
                    >
                      <Monitor size={14} /> Customer Display
                    </button>
                    <button
                      className="secondary"
                      disabled={!!pending}
                      onClick={() => setShowCamera(true)}
                    >
                      Scan with camera
                    </button>
                    <button
                      className="secondary"
                      onClick={() => setShowOfflineModal(true)}
                    >
                      Offline Queue
                    </button>
                  </div>

                  <div className="pos-layout">
                    <section className="catalog">
                      <div className="search-box">
                        <Search size={19} />
                        <input
                          ref={scan}
                          autoFocus
                          aria-label="Scan barcode or search products"
                          placeholder="Scan barcode, SKU, or search product name…"
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && !e.repeat) {
                              e.preventDefault();
                              handleScanCode(search);
                            }
                          }}
                        />
                        <kbd>ENTER</kbd>
                      </div>
                      <p className="vz-scan-hint">
                        USB keyboard barcode scanners work anywhere on this screen — no click required.
                      </p>

                      <div className="category-tabs">
                        <button
                          className={!category ? "selected" : ""}
                          onClick={() => setCategory("")}
                        >
                          All products
                        </button>
                        {categories
                          .filter((c) => c.active)
                          .map((c) => (
                            <button
                              key={c._id}
                              className={category === c._id ? "selected" : ""}
                              onClick={() => setCategory(c._id)}
                            >
                              {c.name}
                            </button>
                          ))}
                      </div>

                      <div className="section-head">
                        <h3>
                          Products <span>{filtered.length}</span>
                        </h3>
                        <small>Live stock verified at checkout</small>
                      </div>

                      <div className="product-grid">
                        {filtered.map((p) => {
                          const inCart = cart.find((x) => x._id === p._id);
                          return (
                            <button
                              className="product-card"
                              key={p._id}
                              disabled={!!pending || p.stockMilli <= 0}
                              onClick={() => add(p)}
                            >
                              <div className="product-image">
                                <Picture image={p.image} />
                                <span
                                  className={
                                    "stock-tag " +
                                    (p.stockMilli <= p.minStockMilli ? "low" : "")
                                  }
                                >
                                  {describeQuantity(p.stockMilli, p.unit)} in stock
                                </span>
                              </div>
                              <small>
                                {categories.find((c) => c._id === p.categoryId)?.name ||
                                  "General"}
                                {p.sku ? ` · ${p.sku}` : ""}
                              </small>
                              <h3>{p.name}</h3>
                              <div>
                                <b>
                                  {money(p.priceMinor)} <small>/ {p.unit}</small>
                                </b>
                                <span className="add-icon">
                                  {inCart ? (
                                    <b style={{ fontSize: 11 }}>{qty(inCart.qtyMilli)}</b>
                                  ) : (
                                    <Plus size={17} />
                                  )}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                      {!filtered.length && (
                        <Empty text="No products found. Add products or clear your search filter." />
                      )}
                    </section>

                    <section className="cart-panel">
                      <div className="section-head">
                        <h2>
                          Current bill <span>{cart.length}</span>
                        </h2>
                        <ShoppingBasket size={22} />
                      </div>
                      <div className="bill-meta">
                        <span>{online ? "New sale" : "Offline bill"}</span>
                        <span>{me.user.name}</span>
                      </div>
                      <div className="cart-items">
                        {!cart.length ? (
                          <Empty text="Scan a barcode or tap a product to start a bill." />
                        ) : (
                          cart.map((p) => (
                            <div className="cart-item" key={p._id}>
                              <Picture image={p.image} />
                              <div className="grow">
                                <b>{p.name}</b>
                                <small>
                                  {money(p.priceMinor)} / {p.unit}
                                </small>
                                <div className="quantity">
                                  {!isMeasured(p.unit) && (
                                    <button
                                      aria-label={`Decrease ${p.name}`}
                                      disabled={!!pending}
                                      onClick={() => setQuantity(p, qty(p.qtyMilli) - 1)}
                                    >
                                      <Minus size={13} />
                                    </button>
                                  )}
                                  <button
                                    className="quantity-edit"
                                    aria-label={`Edit quantity for ${p.name}`}
                                    disabled={!!pending}
                                    onClick={() =>
                                      setQuantityEdit({ product: p, existing: p.qtyMilli })
                                    }
                                  >
                                    {describeQuantity(p.qtyMilli, p.unit)}
                                  </button>
                                  {!isMeasured(p.unit) && (
                                    <button
                                      aria-label={`Increase ${p.name}`}
                                      disabled={!!pending}
                                      onClick={() => setQuantity(p, qty(p.qtyMilli) + 1)}
                                    >
                                      <Plus size={13} />
                                    </button>
                                  )}
                                </div>
                              </div>
                              <div className="item-end">
                                <b>{money(lineSubtotal(p.priceMinor, p.qtyMilli))}</b>
                                <button
                                  aria-label={`Remove ${p.name}`}
                                  disabled={!!pending}
                                  onClick={() =>
                                    setCart((c) => c.filter((x) => x._id !== p._id))
                                  }
                                >
                                  <Trash2 size={15} />
                                </button>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                      <div className="bill-actions">
                        <button
                          disabled={!cart.length || !!pending || !!held}
                          onClick={() => {
                            setHeld(cart);
                            setCart([]);
                            setDiscount(0);
                            setReceived("");
                          }}
                        >
                          Hold bill
                        </button>
                        <button
                          disabled={!held || !!cart.length || !!pending}
                          onClick={() => {
                            setCart(held);
                            setHeld(null);
                          }}
                        >
                          Resume {held ? "(1)" : ""}
                        </button>
                        <button
                          disabled={!cart.length || !!pending}
                          onClick={() => {
                            if (window.confirm("Clear the current bill?")) {
                              setCart([]);
                              setDiscount(0);
                              setReceived("");
                            }
                          }}
                        >
                          Clear
                        </button>
                      </div>
                      <div className="cart-summary">
                        <div>
                          <span>Subtotal</span>
                          <b>{money(totals.subtotal)}</b>
                        </div>
                        {owner && (
                          <div>
                            <label htmlFor="discount">Discount (%)</label>
                            <input
                              id="discount"
                              type="number"
                              min="0"
                              max="100"
                              step="0.01"
                              value={discount}
                              disabled={!!pending}
                              onChange={(e) =>
                                setDiscount(
                                  Math.min(100, Math.max(0, Number(e.target.value))),
                                )
                              }
                            />
                          </div>
                        )}
                        {totals.discount > 0 && (
                          <div>
                            <span>Discount</span>
                            <b>−{money(totals.discount)}</b>
                          </div>
                        )}
                        <div>
                          <span>Tax</span>
                          <b>{money(totals.tax)}</b>
                        </div>
                        <div className="grand-total">
                          <span>Total</span>
                          <b>{money(totals.total)}</b>
                        </div>
                        <div className="payment-tabs">
                          {["cash", "card"].map((p) => (
                            <button
                              key={p}
                              disabled={!!pending}
                              className={payment === p ? "selected" : ""}
                              onClick={() => setPayment(p)}
                            >
                              {p === "cash" ? "Cash" : "External card"}
                            </button>
                          ))}
                        </div>
                        {payment === "cash" ? (
                          <>
                            {totals.total > 0 && (
                              <div className="vz-quick-cash">
                                <button
                                  type="button"
                                  onClick={() => setReceived((totals.total / 100).toFixed(2))}
                                >
                                  Exact
                                </button>
                                {[500, 1000, 2000, 5000].map((amt) => (
                                  <button
                                    type="button"
                                    key={amt}
                                    onClick={() => setReceived(String(amt))}
                                  >
                                    {amt}
                                  </button>
                                ))}
                              </div>
                            )}
                            <Field
                              label="Cash received (LKR)"
                              type="number"
                              min="0"
                              step="0.01"
                              value={received}
                              disabled={!!pending}
                              onChange={(e) => setReceived(e.target.value)}
                            />
                            <div>
                              <span>Change</span>
                              <b>
                                {money(
                                  Math.max(
                                    0,
                                    Math.round(Number(received || 0) * 100) - totals.total,
                                  ),
                                )}
                              </b>
                            </div>
                          </>
                        ) : (
                          <small>
                            Record only after the external card terminal confirms payment.
                          </small>
                        )}
                        <button
                          className="primary checkout-button"
                          disabled={
                            busy ||
                            !!pending ||
                            !cart.length ||
                            (payment === "cash" &&
                              Math.round(Number(received || 0) * 100) < totals.total)
                          }
                          onClick={checkout}
                        >
                          <CreditCard size={20} />
                          {busy
                            ? "Completing…"
                            : online
                              ? "Complete sale"
                              : "Complete offline"}
                          <span>{money(totals.total)}</span>
                        </button>
                        <p className="secure-note">
                          <ShieldCheck size={13} /> Atomic stock check · idempotent checkout
                        </p>
                      </div>
                    </section>
                  </div>
                </>
              )}

              {page === "Products" && (
                <div className="panel glass-card">
                  <div className="section-head">
                    <div className="search-box compact">
                      <Search size={18} />
                      <input
                        aria-label="Search inventory"
                        placeholder="Search name, barcode, or SKU…"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                      />
                    </div>
                    <div className="row" style={{ flexWrap: "wrap" }}>
                      <button
                        className="primary"
                        onClick={() => setModal({ type: "product" })}
                      >
                        <Plus size={17} /> Add product
                      </button>
                      <button
                        className="secondary"
                        onClick={() => setShowLabels(true)}
                      >
                        Print barcode labels
                      </button>
                    </div>
                  </div>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Product</th>
                          <th>Barcode / SKU</th>
                          <th>Price</th>
                          <th>Cost</th>
                          <th>Stock</th>
                          <th>Status</th>
                          <th />
                        </tr>
                      </thead>
                      <tbody>
                        {filtered.map((p) => (
                          <tr key={p._id}>
                            <td>
                              <div className="table-product">
                                <Picture image={p.image} />
                                <b>{p.name}</b>
                              </div>
                            </td>
                            <td>
                              {p.barcode || "—"}
                              <small className="vz-mono">{p.sku || "—"}</small>
                            </td>
                            <td>{money(p.priceMinor)}</td>
                            <td>{money(p.costMinor)}</td>
                            <td>
                              <span
                                className={
                                  p.stockMilli <= 0
                                    ? "vz-danger-text"
                                    : p.stockMilli <= p.minStockMilli
                                      ? "low-text"
                                      : ""
                                }
                              >
                                {qty(p.stockMilli)} {p.unit}
                              </span>
                            </td>
                            <td>{p.active ? "Active" : "Archived"}</td>
                            <td>
                              {!p.barcode && (
                                <button
                                  className="text-button"
                                  disabled={busy}
                                  onClick={() =>
                                    action(
                                      () =>
                                        api(`/products/${p._id}/barcode`, {
                                          method: "POST",
                                        }),
                                      "Barcode generated",
                                    )
                                  }
                                >
                                  Generate barcode
                                </button>
                              )}
                              <button
                                className="text-button"
                                onClick={() => setModal({ type: "product", data: p })}
                              >
                                Edit
                              </button>
                              <button
                                className="text-button"
                                onClick={() => setModal({ type: "stock", data: p })}
                              >
                                Adjust stock
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {!filtered.length && <Empty text="Your product catalog is empty." />}
                </div>
              )}

              {page === "Categories" && owner && (
                <CategoriesView
                  categories={categories}
                  onRefresh={refresh}
                  onOpenProducts={() => setPage("Products")}
                />
              )}

              {page === "Units" && owner && (
                <UnitsView units={units} onRefresh={refresh} />
              )}

              {page === "Stock" && (
                <div className="panel glass-card">
                  <h2>Stock movements</h2>
                  <p>Latest 300 entries covering opening stock, sales, refunds, purchases, damages, and adjustments.</p>
                  <div className="table-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Date</th>
                          <th>Product</th>
                          <th>Type</th>
                          <th>Change</th>
                          <th>Balance</th>
                          <th>Reason</th>
                        </tr>
                      </thead>
                      <tbody>
                        {stock.map((m) => (
                          <tr key={m._id}>
                            <td>{date(m.createdAt)}</td>
                            <td>{m.productName}</td>
                            <td><span className="tag">{m.type || "adjustment"}</span></td>
                            <td className={m.deltaMilli < 0 ? "low-text" : ""}>
                              {m.deltaMilli > 0 ? "+" : ""}
                              {qty(m.deltaMilli)}
                            </td>
                            <td>{qty(m.balanceMilli)}</td>
                            <td>{m.reason}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {page === "Sales" && (
                <div className="panel glass-card">
                  <div className="section-head">
                    <div>
                      <h2>Sales history</h2>
                      <p>{owner ? "Shop sales" : "Your sales"} · latest 500 matching bills</p>
                    </div>
                    <button className="secondary" disabled={busy} onClick={filterSales}>
                      Refresh / apply dates
                    </button>
                  </div>
                  <div className="row date-filters">
                    <Field
                      label="From (Colombo)"
                      type="date"
                      value={from}
                      onChange={(e) => setFrom(e.target.value)}
                    />
                    <Field
                      label="Through (Colombo)"
                      type="date"
                      value={to}
                      onChange={(e) => setTo(e.target.value)}
                    />
                  </div>
                  {report && (
                    <div className="alert success">
                      Period: {report.bills} bills · Gross {money(report.grossRevenueMinor ?? report.revenueMinor)} ·
                      Refunds {money(report.refundedMinor || 0)} · Net{" "}
                      <b>{money(report.netRevenueMinor ?? report.revenueMinor)}</b> · Tax{" "}
                      {money(report.taxMinor)}
                    </div>
                  )}
                  <SalesTable
                    sales={sales}
                    onReceipt={setReceipt}
                    onRefund={(s) => setRefundTarget(s)}
                  />
                </div>
              )}

              {page === "Refunds" && (
                <RefundsView
                  isOwner={owner}
                  shop={me.shop}
                  sales={sales}
                  onChanged={refresh}
                />
              )}

              {page === "Shifts" && (
                <ShiftsView
                  isOwner={owner}
                  currentShift={currentShift}
                  onShiftChanged={loadShift}
                />
              )}

              {page === "Suppliers" && owner && <SuppliersView onChanged={refresh} />}

              {page === "Purchases" && owner && (
                <PurchasesView products={products} onChanged={refresh} />
              )}

              {page === "Team" && (
                <div className="panel glass-card">
                  <div className="section-head">
                    <h2>
                      Cashier accounts{" "}
                      <span>
                        {staff.filter((s) => s.active).length} / {me.plan.maxStaff}
                      </span>
                    </h2>
                    <button
                      className="primary"
                      onClick={() => setModal({ type: "staff" })}
                    >
                      <Plus size={17} /> Add cashier
                    </button>
                  </div>
                  {staff.map((u) => (
                    <div className="list-row" key={u._id}>
                      <div>
                        <b>{u.name}</b>
                        <small>
                          {u.email} · {u.active ? "Active" : "Disabled"}
                        </small>
                      </div>
                      <button
                        className="secondary"
                        disabled={busy}
                        onClick={() =>
                          action(
                            () =>
                              api(`/staff/${u._id}`, {
                                method: "PATCH",
                                body: { active: !u.active },
                              }),
                            "Account updated",
                          )
                        }
                      >
                        {u.active ? "Disable" : "Enable"}
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {page === "Subscription" && (
                <>
                  {owner && <RenewalPanel plans={plans} />}
                  <div className="panel glass-card">
                    <h2>Your subscription</h2>
                    <p>
                      <b>{me.plan.name}</b> · {me.shop.status} · Expires{" "}
                      {date(me.shop.expiresAt)}
                    </p>
                  </div>
                  <div className="plan-grid">
                    {plans.map((p) => (
                      <div
                        className={
                          "panel glass-card plan " +
                          (p._id === me.plan._id ? "current-plan" : "")
                        }
                        key={p._id}
                      >
                        <span className="eyebrow">
                          {p._id === me.plan._id ? "YOUR CURRENT PLAN" : "VALYZA POS"}
                        </span>
                        <h2>{p.name}</h2>
                        <h3>
                          {p.monthlyMinor ? `${money(p.monthlyMinor)} / month` : "Pricing on request"}
                        </h3>
                        <p>{p.maxProducts} active products</p>
                        <p>{p.maxStaff} active cashiers</p>
                        <p>{p.reports ? "Sales analytics included" : "Sales history included"}</p>
                        {p.annualMinor > 0 && <p>{money(p.annualMinor)} / year</p>}
                      </div>
                    ))}
                  </div>
                </>
              )}

              {page === "Settings" && (
                <SettingsPage
                  me={me}
                  busy={busy}
                  onError={setError}
                  onSave={(b) =>
                    action(
                      () => api("/shop", { method: "PATCH", body: b }),
                      "Shop settings saved",
                    )
                  }
                  onPassword={async (b) => {
                    setBusy(true);
                    setError("");
                    try {
                      await api("/auth/password", { method: "POST", body: b });
                      await performSignOut();
                    } catch (e) {
                      setError(e.message);
                    } finally {
                      setBusy(false);
                    }
                  }}
                />
              )}
            </>
          )}
        </div>
        <footer className="app-footer">
          VALYZA POS <span>Every Sale, Simplified. · VEXA Studio</span>
        </footer>
      </main>

      {confirmLogout && (
        <Modal title="Sign out?" onClose={() => setConfirmLogout(false)}>
          <p className="quantity-help">
            You will be signed out and cached session data will be cleared.
            {cart.length > 0 && (
              <>
                <br />
                <b>Note:</b> Your current cart has {cart.length} item(s) that will be cleared from this screen.
              </>
            )}
            {pendingOfflineCount > 0 && (
              <>
                <br />
                <b>Offline sales safe:</b> {pendingOfflineCount} unsynced offline transaction(s) remain safely stored in IndexedDB on this device.
              </>
            )}
          </p>
          <div className="row" style={{ justifyContent: "flex-end" }}>
            <button className="secondary" onClick={() => setConfirmLogout(false)}>
              Cancel
            </button>
            <button className="primary" style={{ background: "#b91c1c", borderColor: "#991b1b" }} onClick={performSignOut}>
              <LogOut size={15} /> Yes, Sign Out
            </button>
          </div>
        </Modal>
      )}

      {modal?.type === "product" && (
        <ProductForm
          product={modal.data}
          categories={categories}
          units={units}
          existingProducts={products}
          busy={busy}
          onClose={() => setModal(null)}
          onManageCategories={() => {
            setModal(null);
            setPage("Categories");
          }}
          onManageUnits={() => {
            setModal(null);
            setPage("Units");
          }}
          onError={setError}
          onNotice={setNotice}
          onSave={(p) =>
            action(
              () =>
                api(`/products${modal.data ? "/" + modal.data._id : ""}`, {
                  method: modal.data ? "PUT" : "POST",
                  body: p,
                }),
              "Product saved",
            )
          }
        />
      )}

      {modal && modal.type !== "product" && (
        <EditModal
          modal={modal}
          plans={plans}
          busy={busy}
          onClose={() => setModal(null)}
          onSubmit={(b) =>
            action(async () => {
              const { type, data } = modal;
              const routes = {
                category: [
                  `/categories${data ? "/" + data._id : ""}`,
                  data ? "PUT" : "POST",
                ],
                staff: ["/staff", "POST"],
                stock: [`/products/${data?._id}/stock`, "POST"],
                subscription: [`/admin/shops/${data?._id}`, "PATCH"],
                plan: [
                  `/admin/plans${data ? "/" + data._id : ""}`,
                  data ? "PUT" : "POST",
                ],
              };
              const [path, method] = routes[type];
              await api(path, { method, body: b });
            }, "Changes saved")
          }
        />
      )}

      {quantityEdit && (
        <QuantityEditor
          product={quantityEdit.product}
          existing={quantityEdit.existing}
          allowDecimal={isDecimalUnit(quantityEdit.product.unit, units.custom)}
          onClose={() => setQuantityEdit(null)}
          onConfirm={(amount) => {
            const p = quantityEdit.product;
            setCart((c) =>
              c.some((x) => x._id === p._id)
                ? c.map((x) => (x._id === p._id ? { ...x, qtyMilli: amount } : x))
                : [...c, { ...p, qtyMilli: amount }],
            );
            setQuantityEdit(null);
            setError("");
            scan.current?.focus();
          }}
        />
      )}

      {showLabels && (
        <LabelPrinter products={products} onClose={() => setShowLabels(false)} />
      )}

      {showCamera && (
        <CameraScanner
          onClose={() => setShowCamera(false)}
          onDetected={(code) => {
            setShowCamera(false);
            handleScanCode(code);
          }}
        />
      )}

      {refundTarget && (
        <RefundModal
          sale={refundTarget}
          isOwner={owner}
          onClose={() => setRefundTarget(null)}
          onDone={async (refund) => {
            setRefundTarget(null);
            setNotice(
              refund.status === "completed"
                ? `Refund ${refund.refundNumber} processed.`
                : `Refund request ${refund.refundNumber} sent for owner approval.`,
            );
            await refresh();
          }}
        />
      )}

      {showOfflineModal && (
        <OfflineQueueModal
          items={offlineQueue}
          syncing={syncingOffline}
          onSync={syncOfflineQueue}
          onDismiss={async (key) => {
            await removeOfflineSale(key);
            await refreshOfflineQueue(me.user);
          }}
          onClose={() => setShowOfflineModal(false)}
        />
      )}

      {receipt && <Receipt sale={receipt} onClose={() => setReceipt(null)} />}
    </div>
  );
}

function SalesTable({ sales, onReceipt, onRefund }) {
  return (
    <>
      {!sales.length ? (
        <Empty text="No completed sales yet." />
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Invoice</th>
                <th>Date</th>
                <th>Cashier</th>
                <th>Payment</th>
                <th>Status</th>
                <th>Total</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {sales.map((s) => (
                <tr key={s._id}>
                  <td>
                    <b>{s.invoice}</b>
                    {s.source === "offline-sync" && <small>Offline synced</small>}
                  </td>
                  <td>{date(s.createdAt)}</td>
                  <td>{s.cashierName}</td>
                  <td><span className="tag">{s.paymentMethod}</span></td>
                  <td>
                    <span className={`tag ${s.refundStatus !== "none" ? "tag-warn" : ""}`}>
                      {s.refundStatus === "full"
                        ? "Refunded"
                        : s.refundStatus === "partial"
                          ? "Partial Ref."
                          : "Completed"}
                    </span>
                  </td>
                  <td><b>{money(s.totalMinor)}</b></td>
                  <td>
                    <button className="text-button" onClick={() => onReceipt(s)}>
                      Receipt
                    </button>
                    {onRefund && s.refundStatus !== "full" && (
                      <button className="text-button" onClick={() => onRefund(s)}>
                        Return
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

function Auth({ onLogin, initialRegister = false, onHome }) {
  const [register, setRegister] = useState(initialRegister);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div className="auth-layout">
      <section className="auth-story">
        <div className="brand">
          <ShoppingBasket size={32} /> VALYZA
        </div>
        <div>
          <span className="eyebrow">BUILT FOR YOUR EVERYDAY</span>
          <h1>
            A better day
            <br />
            at the counter.
          </h1>
          <p>
            From the first scan to the last receipt.
            <br />
            One simple workspace for your retail business.
          </p>
          <div className="auth-features">
            <span><Check /> Faster checkout & USB barcode scanning</span>
            <span><Check /> Atomic multi-cashier stock protection</span>
            <span><Check /> Customer display & offline queue</span>
          </div>
        </div>
        <small>Every Sale, Simplified. · VEXA Studio</small>
      </section>
      <section className="auth-form">
        <div>
          <button className="text-button" onClick={onHome}>Home</button>
          <span className="eyebrow">WELCOME TO VALYZA POS</span>
          <h1>{register ? "Let’s open your shop." : "Good to see you again."}</h1>
          <p>
            {register
              ? "Start with a 14-day Starter trial."
              : "Sign in to your shop workspace."}
          </p>
          {error && (
            <div className="alert error" role="alert">{error}</div>
          )}
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setError("");
              const b = Object.fromEntries(new FormData(e.currentTarget));
              try {
                await api(`/auth/${register ? "register" : "login"}`, {
                  method: "POST",
                  body: b,
                });
                await onLogin();
              } catch (err) {
                setError(err.message);
              } finally {
                setBusy(false);
              }
            }}
          >
            {register && (
              <>
                <Field label="Your full name" name="name" required autoComplete="name" />
                <Field label="Shop name" name="shopName" required />
                <div className="form-grid">
                  <Field label="Phone" name="phone" />
                  <Field label="Business type" name="businessType" defaultValue="Grocery" />
                </div>
                <Field label="Shop address" name="address" />
                <div className="form-grid">
                  <Field label="City" name="city" />
                  <Field label="District" name="district" />
                </div>
              </>
            )}
            <Field
              label="Email address"
              name="email"
              type="email"
              required
              autoComplete="username"
              placeholder="you@yourshop.com"
            />
            <Field
              label="Password"
              name="password"
              type="password"
              minLength={register ? 10 : 1}
              maxLength={72}
              required
              autoComplete={register ? "new-password" : "current-password"}
            />
            <button className="primary wide" disabled={busy}>
              {busy ? "Please wait…" : register ? "Create shop" : "Sign in"}
            </button>
          </form>
          <p>
            {register ? "Already have a shop?" : "New to VALYZA?"}{" "}
            <button
              className="text-button"
              onClick={() => {
                setRegister(!register);
                setError("");
              }}
            >
              {register ? "Sign in" : "Register your shop"}
            </button>
          </p>
          <small>Need account recovery? Contact your platform administrator.</small>
        </div>
      </section>
    </div>
  );
}

function SettingsPage({ me, busy, onSave, onPassword, onError }) {
  const [image, setImage] = useState(me.shop.image);
  return (
    <div className="settings-grid">
      {me.user.role === "owner" && (
        <form
          className="panel glass-card"
          onSubmit={(e) => {
            e.preventDefault();
            const b = Object.fromEntries(new FormData(e.currentTarget));
            onSave({ ...b, receiptWidth: Number(b.receiptWidth), image });
          }}
        >
          <h2>Shop & receipt settings</h2>
          <Field label="Shop name" name="name" required defaultValue={me.shop.name} />
          <Field label="Address" name="address" defaultValue={me.shop.address} />
          <Field label="Phone" name="phone" defaultValue={me.shop.phone} />
          <Field label="Receipt footer" name="footer" defaultValue={me.shop.footer} />
          <Field label="Receipt paper width">
            <select name="receiptWidth" defaultValue={me.shop.receiptWidth}>
              <option value="80">80 mm</option>
              <option value="58">58 mm</option>
            </select>
          </Field>
          <ImageField value={image} onChange={setImage} onError={onError} />
          <button className="primary" disabled={busy}>Save settings</button>
        </form>
      )}
      <form
        className="panel glass-card"
        onSubmit={(e) => {
          e.preventDefault();
          onPassword(Object.fromEntries(new FormData(e.currentTarget)));
        }}
      >
        <h2>Change password</h2>
        <p>Changing your password signs out all your sessions.</p>
        <Field label="Current password" name="current" type="password" required autoComplete="current-password" />
        <Field
          label="New password (10–72 characters)"
          name="password"
          type="password"
          minLength="10"
          maxLength="72"
          required
          autoComplete="new-password"
        />
        <button className="secondary" disabled={busy}>Change password</button>
      </form>
    </div>
  );
}

function EditModal({ modal, plans, busy, onClose, onSubmit }) {
  const { type, data: d } = modal;
  const [isActive, setActive] = useState(d?.active ?? true);
  const title = {
    category: "Category",
    staff: "Add cashier",
    stock: `Adjust stock · ${d?.name}`,
    subscription: "Manage subscription",
    plan: "Subscription plan",
  }[type];
  return (
    <Modal title={title} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const b = Object.fromEntries(new FormData(e.currentTarget));
          if (type === "category" && d) b.active = isActive;
          if (type === "stock") {
            b.deltaMilli = Math.round(Number(b.quantity) * 1000);
            delete b.quantity;
          }
          if (type === "subscription")
            b.expiresAt = new Date(`${b.expiresAt}T23:59:59+05:30`).toISOString();
          if (type === "plan") {
            for (const k of ["maxProducts", "maxStaff", "monthlyMinor", "annualMinor"])
              b[k] = Number(b[k]) * (k.endsWith("Minor") ? 100 : 1);
            b.active = isActive;
            b.reports = b.reports === "true";
          }
          onSubmit(b);
        }}
      >
        {["category", "staff", "plan"].includes(type) && (
          <Field label="Name" name="name" defaultValue={d?.name} required />
        )}
        {type === "staff" && (
          <>
            <Field label="Email" name="email" type="email" required />
            <Field
              label="Initial password"
              name="password"
              type="password"
              minLength="10"
              maxLength="72"
              required
            />
          </>
        )}
        {type === "stock" && (
          <>
            <p>
              Current stock: {qty(d.stockMilli)} {d.unit}. Use a negative adjustment for damage or corrections.
            </p>
            <Field
              label="Quantity adjustment"
              name="quantity"
              type="number"
              step={d.unit === "piece" ? "1" : "0.001"}
              required
            />
            <Field label="Reason" name="reason" minLength="3" required />
          </>
        )}
        {type === "subscription" && (
          <>
            <Field label="Status">
              <select name="status" defaultValue={d.status}>
                {["trial", "active", "suspended"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </Field>
            <Field label="Plan">
              <select name="planId" defaultValue={d.planId?._id}>
                {plans.map((p) => (
                  <option value={p._id} key={p._id}>{p.name}</option>
                ))}
              </select>
            </Field>
            <Field
              label="Expires at end of day (Colombo)"
              name="expiresAt"
              type="date"
              required
              defaultValue={new Date(d.expiresAt).toLocaleDateString("en-CA", {
                timeZone: "Asia/Colombo",
              })}
            />
          </>
        )}
        {type === "plan" && (
          <>
            <Field label="Code" name="code" defaultValue={d?.code} required pattern="[a-z0-9-]{2,30}" />
            {[
              ["Product limit", "maxProducts", 100],
              ["Cashier limit", "maxStaff", 1],
              ["Monthly price (LKR)", "monthlyMinor", 0],
              ["Annual price (LKR)", "annualMinor", 0],
            ].map(([l, k, v]) => (
              <Field
                key={k}
                label={l}
                name={k}
                type="number"
                min={k === "maxProducts" ? 1 : 0}
                step={k.endsWith("Minor") ? "0.01" : "1"}
                defaultValue={d ? (k.endsWith("Minor") ? d[k] / 100 : d[k]) : v}
                required
              />
            ))}
            <Field label="Sales analytics">
              <select name="reports" defaultValue={String(d?.reports ?? false)}>
                <option value="true">Enabled</option>
                <option value="false">Disabled</option>
              </select>
            </Field>
          </>
        )}
        {(type === "plan" || (type === "category" && d)) && (
          <Field label="Status">
            <select
              value={String(isActive)}
              onChange={(e) => setActive(e.target.value === "true")}
            >
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
          </Field>
        )}
        <button className="primary wide" disabled={busy}>
          {busy ? "Saving…" : "Save changes"}
        </button>
      </form>
    </Modal>
  );
}
