import React, { useState } from "react";
import { Modal, Field } from "./components";
import { money } from "./api";
import {
  quantityFromInput,
  describeQuantity,
  isMeasured,
  lineSubtotal,
} from "./quantity";
export default function QuantityEditor({
  product,
  existing,
  allowDecimal = false,
  onConfirm,
  onClose,
}) {
  const p = product;
  const options =
    p.unit === "kg" || p.unit === "g"
      ? ["g", "kg"]
      : p.unit === "litre"
        ? ["ml", "litre"]
        : [p.unit];
  const [unit, setUnit] = useState(
    p.unit === "kg" ? "g" : p.unit === "litre" ? "ml" : p.unit,
  );
  const [raw, setRaw] = useState(
    existing
      ? String(
          p.unit === "kg" || p.unit === "litre" ? existing : existing / 1000,
        )
      : "",
  );
  let amount = 0,
    message = "";
  try {
    amount = quantityFromInput(raw, unit, p.unit, allowDecimal);
    if (amount > p.stockMilli)
      message = `Only ${describeQuantity(p.stockMilli, p.unit)} is available.`;
  } catch (e) {
    message = e.message;
  }
  return (
    <Modal
      title={`${isMeasured(p.unit) ? "Enter weight / volume" : "Set quantity"} · ${p.name}`}
      onClose={onClose}
    >
      <p className="quantity-help">
        {money(p.priceMinor)} per 1 {p.unit} · Available:{" "}
        {describeQuantity(p.stockMilli, p.unit)}
      </p>
      {p.unit === "g" && (
        <div className="alert warning">
          Legacy product: the saved price is per gram, not per kg. Check the
          rate before selling.
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!message) onConfirm(amount);
        }}
      >
        <div className="form-grid">
          <Field
            label="Customer quantity"
            autoFocus
            inputMode="decimal"
            value={raw}
            onChange={(e) => setRaw(e.target.value)}
            placeholder={unit === "g" ? "250" : "1"}
            required
          />
          <Field label="Quantity unit">
            <select
              value={unit}
              onChange={(e) => {
                setUnit(e.target.value);
                setRaw("");
              }}
            >
              {options.map((u) => (
                <option key={u}>{u}</option>
              ))}
            </select>
          </Field>
        </div>
        {raw && message && (
          <div className="alert error" role="alert">
            {message}
          </div>
        )}
        {!message && (
          <div className="quantity-preview">
            <b>
              {describeQuantity(amount, p.unit)} × {money(p.priceMinor)} /{" "}
              {p.unit}
            </b>
            <strong>{money(lineSubtotal(p.priceMinor, amount))}</strong>
            <small>
              Before bill discount and tax. This sets the total quantity of this
              item in the bill.
            </small>
          </div>
        )}
        <button className="primary wide" disabled={!!message}>
          Confirm quantity
        </button>
      </form>
    </Modal>
  );
}
