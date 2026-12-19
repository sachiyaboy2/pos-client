const base = import.meta.env.VITE_API_URL || "";
export async function api(path, options = {}) {
  const isForm = options.body instanceof FormData;
  let response;
  try {
    response = await fetch(`${base}/api${path}`, {
      ...options,
      credentials: "include",
      headers: {
        "x-valyza-client": "web",
        ...(isForm ? {} : { "Content-Type": "application/json" }),
        ...options.headers,
      },
      body: options.body
        ? isForm
          ? options.body
          : JSON.stringify(options.body)
        : undefined,
    });
  } catch {
    throw new Error(
      "Cannot reach the server. Check your connection and retry.",
    );
  }
  const data = await response
    .json()
    .catch(() => ({ message: "Unexpected server response" }));
  if (!response.ok) {
    const error = new Error(data.message || "Request failed");
    error.status = response.status;
    throw error;
  }
  return data;
}
export const money = (n) =>
  new Intl.NumberFormat("en-LK", { style: "currency", currency: "LKR" }).format(
    (n || 0) / 100,
  );
export const qty = (n) => Number((n / 1000).toFixed(3));
export const date = (value) =>
  new Date(value).toLocaleString("en-LK", {
    timeZone: "Asia/Colombo",
    dateStyle: "medium",
    timeStyle: "short",
  });
const roundRatio = (a, b, d) =>
  Number((BigInt(a) * BigInt(b) + BigInt(d) / 2n) / BigInt(d));
export function estimate(cart, discountBps) {
  return cart.reduce(
    (t, l) => {
      const sub = roundRatio(l.priceMinor, l.qtyMilli, 1000);
      const discount = roundRatio(sub, discountBps, 10000);
      const tax = roundRatio(sub - discount, l.taxBps, 10000);
      return {
        subtotal: t.subtotal + sub,
        discount: t.discount + discount,
        tax: t.tax + tax,
        total: t.total + sub - discount + tax,
      };
    },
    { subtotal: 0, discount: 0, tax: 0, total: 0 },
  );
}
