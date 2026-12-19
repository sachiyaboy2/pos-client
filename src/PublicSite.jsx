import React, { useEffect, useState } from "react";
import {
  ShoppingBasket,
  ScanBarcode,
  Scale,
  Package,
  ReceiptText,
  Users,
  ShieldCheck,
  Check,
  Mail,
  Menu,
  X,
} from "lucide-react";
import { api, money } from "./api";
import { Field } from "./components";
import "./public.css";

const pages = ["Home", "Features", "Pricing", "Contact"];
const features = [
  {
    icon: ScanBarcode,
    title: "A quicker way to check out",
    text: "Scan a product barcode, search by name, or choose from your catalog. Keep the bill in view from the first item to the last.",
  },
  {
    icon: Scale,
    title: "Built for weighed products",
    text: "Set a price per kilogram. Enter the customer's weight in grams or kilograms and see the amount before adding it to the bill.",
  },
  {
    icon: Package,
    title: "Know what is on your shelves",
    text: "Track product stock, review stock movements and spot low quantities. Completed sales update inventory with the bill.",
  },
  {
    icon: ReceiptText,
    title: "Your shop on every receipt",
    text: "Add your business details and logo. Preview, print and reprint receipts using a 58 mm or 80 mm layout.",
  },
  {
    icon: Users,
    title: "Give your team the right access",
    text: "Owners manage products, stock and accounts. Cashiers have a focused workspace for selling and reviewing their own bills.",
  },
  {
    icon: ShieldCheck,
    title: "A separate workspace for each shop",
    text: "Your shop's products, staff and sales stay within your account. Manage your subscription with a clear renewal history.",
  },
];

export default function PublicSite({ onLogin, onRegister }) {
  const getPage = () =>
    pages.find((p) => `#${p.toLowerCase()}` === window.location.hash) || "Home";
  const [page, setPage] = useState(getPage),
    [menuOpen, setMenuOpen] = useState(false);
  const [plans, setPlans] = useState([]),
    [planError, setPlanError] = useState(""),
    [plansLoading, setPlansLoading] = useState(true);
  const [sending, setSending] = useState(false),
    [contactError, setContactError] = useState(""),
    [sent, setSent] = useState(false);
  useEffect(() => {
    const listener = () => setPage(getPage());
    window.addEventListener("hashchange", listener);
    return () => window.removeEventListener("hashchange", listener);
  }, []);
  useEffect(() => {
    let active = true;
    api("/plans")
      .then((data) => {
        if (active) setPlans(data);
      })
      .catch((error) => {
        if (active) setPlanError(error.message);
      })
      .finally(() => {
        if (active) setPlansLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);
  function go(next) {
    setPage(next);
    setMenuOpen(false);
    window.location.hash = next.toLowerCase();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  async function submitContact(event) {
    event.preventDefault();
    const form = event.currentTarget;
    setSending(true);
    setContactError("");
    setSent(false);
    try {
      await api("/contact", {
        method: "POST",
        body: Object.fromEntries(new FormData(form)),
      });
      setSent(true);
      form.reset();
    } catch (error) {
      setContactError(error.message);
    } finally {
      setSending(false);
    }
  }
  return (
    <div className="vz-public">
      <header className="vz-public-header">
        <button
          className="vz-wordmark"
          onClick={() => go("Home")}
          aria-label="VALYZA home"
        >
          <span>
            <ShoppingBasket size={25} />
          </span>
          <b>
            VALYZA<small>EVERY SALE, SIMPLIFIED.</small>
          </b>
        </button>
        <button
          className="vz-mobile-menu"
          onClick={() => setMenuOpen(!menuOpen)}
          aria-expanded={menuOpen}
          aria-label="Toggle navigation"
        >
          {menuOpen ? <X /> : <Menu />}
        </button>
        <nav
          className={menuOpen ? "vz-public-nav is-open" : "vz-public-nav"}
          aria-label="Public navigation"
        >
          {pages.map((p) => (
            <a
              key={p}
              href={`#${p.toLowerCase()}`}
              aria-current={page === p ? "page" : undefined}
              onClick={(e) => {
                e.preventDefault();
                go(p);
              }}
            >
              {p}
            </a>
          ))}
        </nav>
        <div className="vz-header-actions">
          <button className="vz-link-button" onClick={onLogin}>
            Sign in
          </button>
          <button className="vz-button vz-button-dark" onClick={onRegister}>
            Start your shop
          </button>
        </div>
      </header>
      <div className="vz-public-content">
        {page === "Home" && (
          <>
            <section className="vz-hero">
              <div className="vz-hero-copy">
                <span className="vz-kicker">
                  FOR THE SHOPS THAT KEEP US GOING
                </span>
                <h1>
                  Less time on bills.
                  <br />
                  <em>
                    More time for
                    <br />
                    your business.
                  </em>
                </h1>
                <p>
                  A simple point of sale workspace for grocery and retail. Bring
                  your checkout, stock and team together with VALYZA POS.
                </p>
                <div className="vz-hero-actions">
                  <button
                    className="vz-button vz-button-dark"
                    onClick={onRegister}
                  >
                    Start your 14-day trial
                  </button>
                  <button
                    className="vz-button vz-button-light"
                    onClick={() => go("Features")}
                  >
                    Explore the features
                  </button>
                </div>
                <div className="vz-hero-notes">
                  <span>
                    <Check size={16} /> Prices in LKR
                  </span>
                  <span>
                    <Check size={16} /> Owner & cashier access
                  </span>
                </div>
              </div>
              <div
                className="vz-hero-preview"
                aria-label="Illustrative checkout preview"
              >
                <div className="vz-preview-top">
                  <div>
                    <ShoppingBasket size={19} />
                    <b>Green Basket Market</b>
                  </div>
                  <span>Checkout preview</span>
                </div>
                <div className="vz-preview-search">
                  <ScanBarcode size={19} />
                  <span>Scan, search, or choose a product</span>
                </div>
                <div className="vz-preview-grid">
                  <div className="vz-preview-products">
                    {[
                      ["Samba rice", "250 g"],
                      ["Fresh milk", "1 litre"],
                      ["Ceylon tea", "200 g"],
                      ["Red lentils", "500 g"],
                    ].map(([name, unit], i) => (
                      <div
                        className={`vz-preview-product vz-tone-${i}`}
                        key={name}
                      >
                        <Package size={31} />
                        <b>{name}</b>
                        <small>{unit}</small>
                      </div>
                    ))}
                  </div>
                  <div className="vz-preview-bill">
                    <span>CURRENT BILL</span>
                    <h3>Ready to go.</h3>
                    <div>
                      <b>Samba rice</b>
                      <small>250 g × LKR 400/kg</small>
                      <strong>LKR 100.00</strong>
                    </div>
                    <div>
                      <b>Fresh milk</b>
                      <small>1 × LKR 480</small>
                      <strong>LKR 480.00</strong>
                    </div>
                    <footer>
                      <span>Total</span>
                      <b>LKR 580.00</b>
                    </footer>
                    <div className="vz-preview-pay">
                      <Check size={16} /> Complete sale
                    </div>
                  </div>
                </div>
                <div className="vz-preview-bottom">
                  <ShieldCheck size={16} />
                  <span>
                    One checkout. Stock updated with every completed sale.
                  </span>
                </div>
              </div>
            </section>
            <section className="vz-value-strip">
              <div>
                <b>At the counter</b>
                <span>Keep the queue moving</span>
              </div>
              <div>
                <b>On the shelves</b>
                <span>Keep track of your stock</span>
              </div>
              <div>
                <b>Behind the scenes</b>
                <span>Keep your team connected</span>
              </div>
            </section>
            <section className="vz-public-section">
              <div className="vz-section-heading">
                <span className="vz-kicker">A WORKSPACE THAT MAKES SENSE</span>
                <h2>
                  The everyday essentials.
                  <br />
                  All in one place.
                </h2>
                <p>Made around the way a small retail business works.</p>
              </div>
              <div className="vz-feature-grid">
                {features.slice(0, 3).map(({ icon: Icon, title, text }) => (
                  <article key={title}>
                    <span className="vz-feature-icon">
                      <Icon size={25} />
                    </span>
                    <h3>{title}</h3>
                    <p>{text}</p>
                  </article>
                ))}
              </div>
            </section>
            <section className="vz-callout">
              <div>
                <span className="vz-kicker">YOUR NEXT CHAPTER STARTS HERE</span>
                <h2>
                  A calmer counter.
                  <br />A clearer picture of your shop.
                </h2>
              </div>
              <div>
                <button
                  className="vz-button vz-button-white"
                  onClick={onRegister}
                >
                  Create your shop
                </button>
                <button
                  className="vz-callout-contact"
                  onClick={() => go("Contact")}
                >
                  Talk to us first
                </button>
              </div>
            </section>
          </>
        )}
        {page === "Features" && (
          <section className="vz-public-section vz-page-section">
            <div className="vz-section-heading">
              <span className="vz-kicker">
                ONE SHOP. ONE CONNECTED WORKSPACE.
              </span>
              <h1>
                From the first scan
                <br />
                to the last receipt.
              </h1>
              <p>Practical tools for your counter, inventory and team.</p>
            </div>
            <div className="vz-feature-grid">
              {features.map(({ icon: Icon, title, text }) => (
                <article key={title}>
                  <span className="vz-feature-icon">
                    <Icon size={25} />
                  </span>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </article>
              ))}
            </div>
            <div className="vz-detail-note">
              <h3>Use the hardware that fits your shop.</h3>
              <p>
                Keyboard-mode USB barcode scanners work with the checkout input.
                Receipt printing uses your browser and printer driver. Camera
                scanning needs a supported browser, camera permission and a
                secure connection. Test your chosen scanner and printer before
                daily use.
              </p>
            </div>
          </section>
        )}
        {page === "Pricing" && (
          <section className="vz-public-section vz-page-section">
            <div className="vz-section-heading">
              <span className="vz-kicker">ROOM FOR YOUR BUSINESS TO GROW</span>
              <h1>A plan for your shop.</h1>
              <p>
                New shops start with a 14-day Starter trial. Choose the access
                and capacity your team needs.
              </p>
            </div>
            {plansLoading && <p role="status">Loading plans…</p>}
            {planError && (
              <div className="vz-form-error" role="alert">
                Plans are temporarily unavailable. {planError}
              </div>
            )}
            <div className="vz-pricing-grid">
              {plans.map((p) => (
                <article key={p._id}>
                  <span className="vz-kicker">VALYZA POS</span>
                  <h2>{p.name}</h2>
                  <div className="vz-plan-price">
                    {p.monthlyMinor > 0 ? (
                      <>
                        <b>{money(p.monthlyMinor)}</b>
                        <span>/ month</span>
                      </>
                    ) : (
                      <b>Pricing on request</b>
                    )}
                  </div>
                  {p.annualMinor > 0 && (
                    <p>{money(p.annualMinor)} billed annually</p>
                  )}
                  <ul>
                    <li>
                      <Check size={17} />
                      {p.maxProducts.toLocaleString()} active products
                    </li>
                    <li>
                      <Check size={17} />
                      {p.maxStaff} active cashier account
                      {p.maxStaff === 1 ? "" : "s"}
                    </li>
                    <li>
                      <Check size={17} />
                      Owner workspace
                    </li>
                    <li>
                      <Check size={17} />
                      {p.reports
                        ? "Sales analytics included"
                        : "Sales history included"}
                    </li>
                  </ul>
                  <button
                    className="vz-button vz-button-dark"
                    onClick={onRegister}
                  >
                    Start a Starter trial
                  </button>
                  <button
                    className="vz-link-button"
                    onClick={() => go("Contact")}
                  >
                    Ask about {p.name}
                  </button>
                </article>
              ))}
            </div>
            {!plansLoading && !planError && !plans.length && (
              <p>
                Plans will be available soon. Send us an enquiry to learn more.
              </p>
            )}
            <p className="vz-pricing-note">
              Displayed prices come from the platform's current plan settings.
              Renewals and plan changes are reviewed manually. No card is
              charged by this website.
            </p>
          </section>
        )}
        {page === "Contact" && (
          <section className="vz-public-section vz-contact-section">
            <div>
              <span className="vz-kicker">LET’S TALK ABOUT YOUR SHOP</span>
              <h1>
                A little help
                <br />
                to get started.
              </h1>
              <p>
                Ask about plans, setup or a feature your business needs. Leave
                your email so the VALYZA team can follow up.
              </p>
              <div className="vz-contact-note">
                <Mail size={25} />
                <div>
                  <b>Send an enquiry</b>
                  <p>
                    Your message is saved in the platform's admin inbox. Replies
                    are handled manually using the email you provide.
                  </p>
                </div>
              </div>
              <small>
                Please do not include passwords, payment-card details or other
                sensitive information.
              </small>
            </div>
            <form className="vz-contact-form" onSubmit={submitContact}>
              <h2>How can we help?</h2>
              {contactError && (
                <div className="vz-form-error" role="alert">
                  {contactError}
                </div>
              )}
              {sent && (
                <div className="vz-form-success" role="status">
                  Your message has been saved for the VALYZA team. Thank you for
                  getting in touch.
                </div>
              )}
              <Field
                label="Your name"
                name="name"
                required
                minLength={2}
                maxLength={120}
                autoComplete="name"
              />
              <Field
                label="Email address"
                name="email"
                type="email"
                required
                maxLength={254}
                autoComplete="email"
              />
              <label className="field">
                <span>Message</span>
                <textarea
                  name="message"
                  required
                  minLength={10}
                  maxLength={3000}
                  rows={6}
                  placeholder="Tell us about your shop and what you need."
                />
              </label>
              <button className="vz-button vz-button-dark" disabled={sending}>
                {sending ? "Saving message…" : "Send enquiry"}
              </button>
            </form>
          </section>
        )}
      </div>
      <footer className="vz-public-footer">
        <div className="vz-footer-brand">
          <ShoppingBasket size={21} />
          <b>VALYZA</b>
          <span>Every Sale, Simplified.</span>
        </div>
        <nav aria-label="Footer navigation">
          {pages.map((p) => (
            <a
              key={p}
              href={`#${p.toLowerCase()}`}
              onClick={(e) => {
                e.preventDefault();
                go(p);
              }}
            >
              {p}
            </a>
          ))}
        </nav>
        <small>Developed by VEXA Studio</small>
      </footer>
    </div>
  );
}
