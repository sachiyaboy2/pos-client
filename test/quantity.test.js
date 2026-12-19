import test from "node:test";
import assert from "node:assert/strict";
import {
  quantityFromInput,
  lineSubtotal,
  describeQuantity,
} from "../src/quantity.js";
test("kg-priced products accept grams and kg with identical exact results", () => {
  for (const [g, price] of [
    [250, 10000],
    [500, 20000],
    [750, 30000],
    [1250, 50000],
  ]) {
    const amount = quantityFromInput(String(g), "g", "kg");
    assert.equal(amount, g);
    assert.equal(lineSubtotal(40000, amount), price);
    assert.equal(quantityFromInput(String(g / 1000), "kg", "kg"), amount);
  }
});
test("rejects zero, negative, incomplete, nonfinite and precision-losing entries", () => {
  for (const raw of ["", "0", "-1", "NaN", "Infinity", "1e3", "1.", "0.0001"])
    assert.throws(() => quantityFromInput(raw, "kg", "kg"));
  assert.throws(() => quantityFromInput("0.5", "g", "kg"));
  assert.throws(() => quantityFromInput("0.5", "piece", "piece"));
  assert.throws(() => quantityFromInput("0.5", "pack", "pack"));
  assert.throws(() => quantityFromInput("1", "ml", "kg"));
});
test("legacy grams and volume preserve the stored pricing unit", () => {
  assert.equal(quantityFromInput("0.25", "kg", "g"), 250000);
  assert.equal(quantityFromInput("250", "ml", "litre"), 250);
  assert.equal(describeQuantity(250, "kg"), "250 g");
  assert.equal(describeQuantity(1250, "kg"), "1.25 kg");
});
