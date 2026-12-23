import { describe, expect, it } from "vitest";
import {
  decimalStringToMinorUnits,
  formatMinorUnits,
  minorUnitsToDecimalString,
} from "../src/lib/format-currency";

describe("format-currency", () => {
  it("formats INR with en-IN digit grouping and omits trailing .00 on whole amounts", () => {
    expect(formatMinorUnits(15000000, "INR")).toBe("₹1,50,000");
    expect(formatMinorUnits(12550, "INR")).toBe("₹125.50");
  });

  it("preserves currency-specific precision across USD, JPY, and BHD", () => {
    expect(formatMinorUnits(250000, "USD")).toBe("$2,500");
    expect(formatMinorUnits(250050, "USD")).toBe("$2,500.50");
    expect(formatMinorUnits(12500, "JPY")).toBe("¥12,500");
    expect(formatMinorUnits(5000, "BHD")).toBe("BHD 5");
    expect(formatMinorUnits(1234, "BHD")).toBe("BHD 1.234");
  });

  it("converts minor units to and from decimal strings without floating-point drift", () => {
    expect(minorUnitsToDecimalString(100000, "INR")).toBe("1000.00");
    expect(minorUnitsToDecimalString(1234, "BHD")).toBe("1.234");
    expect(minorUnitsToDecimalString(125, "JPY")).toBe("125");
    expect(decimalStringToMinorUnits("1000.00", "INR")).toBe(100000);
    expect(decimalStringToMinorUnits("1.234", "BHD")).toBe(1234);
    expect(decimalStringToMinorUnits("1.1", "JPY")).toBeNull();
  });
});
