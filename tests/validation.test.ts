import { describe, expect, it } from "vitest";
import { loginSchema, registerSchema } from "../src/lib/validation";

describe("authentication validation", () => {
  it("accepts valid registration details", () => {
    expect(
      registerSchema.safeParse({
        name: "Ada Lovelace",
        email: "ada@example.com",
        password: "secure-password",
      }).success,
    ).toBe(true);
  });

  it("rejects a short password", () => {
    expect(
      registerSchema.safeParse({
        name: "Ada Lovelace",
        email: "ada@example.com",
        password: "short",
      }).success,
    ).toBe(false);
  });

  it("accepts valid login details", () => {
    expect(
      loginSchema.safeParse({
        email: "ada@example.com",
        password: "secure-password",
      }).success,
    ).toBe(true);
  });
});
