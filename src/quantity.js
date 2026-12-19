export const isMeasured = (unit) => ["kg", "g", "litre"].includes(unit);

export function isDecimalUnit(unit, customUnits = []) {
  if (isMeasured(unit)) return true;
  if (["piece", "pack"].includes(unit)) return false;
  const found = (customUnits || []).find(
    (u) => String(u.symbol).toLowerCase() === String(unit).toLowerCase(),
  );
  return Boolean(found?.allowDecimal);
}

export function quantityFromInput(raw, inputUnit, productUnit, allowDecimal = false) {
  const text = String(raw).trim();
  if (!/^\d+(?:\.\d{1,3})?$/.test(text))
    throw Error("Enter a positive number with at most 3 decimal places.");
  const [whole, fraction = ""] = text.split(".");
  const thousandths = BigInt(whole) * 1000n + BigInt(fraction.padEnd(3, "0"));
  const ratios = {
    kg: { kg: 1000n, g: 1n },
    g: { kg: 1000000n, g: 1000n },
    litre: { litre: 1000n, ml: 1n },
    piece: { piece: 1000n },
    pack: { pack: 1000n },
  };
  const factor =
    ratios[productUnit]?.[inputUnit] ??
    (inputUnit === productUnit ? 1000n : null);
  if (!factor) throw Error("Choose a compatible quantity unit.");
  const scaled = thousandths * factor;
  if (scaled % 1000n)
    throw Error(
      productUnit === "kg"
        ? "Use whole grams (for example 250 g or 0.250 kg)."
        : "Quantity is smaller than the supported precision.",
    );
  const amount = Number(scaled / 1000n);
  if (!Number.isSafeInteger(amount) || amount <= 0 || amount > 100000000)
    throw Error(
      "Enter a quantity greater than zero and within the allowed limit.",
    );
  if (!isMeasured(productUnit) && !allowDecimal && amount % 1000)
    throw Error(`Quantities for "${productUnit}" must be whole numbers.`);
  return amount;
}

export function describeQuantity(amount, unit) {
  if (unit === "kg" && amount < 1000) return `${amount} g`;
  if (unit === "litre" && amount < 1000) return `${amount} ml`;
  return `${Number((amount / 1000).toFixed(3))} ${unit}`;
}

export const lineSubtotal = (priceMinor, qtyMilli) =>
  Number((BigInt(priceMinor) * BigInt(qtyMilli) + 500n) / 1000n);
