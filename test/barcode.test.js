import test from "node:test";
import assert from "node:assert/strict";
import JsBarcode from "jsbarcode";
import { Code128Reader, BitArray } from "@zxing/library";
test("printed Code128 stripe data decodes to exact stored barcode including leading zeroes", () => {
  for (const code of ["VZ123456ABCDEF", "0001001", "0099999"]) {
    const target = {};
    JsBarcode(target, code, { format: "CODE128" });
    const bits =
      "00000000000000000000" +
      target.encodings.map((e) => e.data).join("") +
      "00000000000000000000";
    const row = new BitArray(bits.length);
    [...bits].forEach((bit, i) => {
      if (bit === "1") row.set(i);
    });
    assert.equal(new Code128Reader().decodeRow(0, row).getText(), code);
  }
});
