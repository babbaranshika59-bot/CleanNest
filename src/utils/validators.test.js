import { describe, expect, it } from "vitest";
import { safeNextPath, validateBooking, validateLogin, validateSignup } from "./validators.js";
import { futureDate } from "../test/dates.js";

describe("validateLogin", () => {
  it("requires email and password", () => {
    expect(validateLogin({ email: "", password: "" })).toEqual({
      email: "Email is required.",
      password: "Password is required.",
    });
  });

  it("rejects a badly formed email", () => {
    expect(validateLogin({ email: "priya@", password: "secret1" }).email).toBe("Enter a valid email.");
  });

  it("accepts valid input (returns no errors)", () => {
    expect(validateLogin({ email: "customer@cleannest.com", password: "customer123" })).toEqual({});
  });
});

describe("validateSignup", () => {
  const valid = { role: "customer", name: "Asha", email: "asha@example.com", password: "abc123", confirm: "abc123" };

  it("accepts a valid customer", () => {
    expect(validateSignup(valid)).toEqual({});
  });

  it("rejects a short password and a mismatching confirmation", () => {
    expect(validateSignup({ ...valid, password: "abc" }).password).toBe("Use at least 6 characters.");
    expect(validateSignup({ ...valid, confirm: "different" }).confirm).toBe("Passwords do not match.");
  });

  it("asks for business details only when the role is provider", () => {
    expect(validateSignup(valid).businessName).toBeUndefined();
    const errors = validateSignup({ ...valid, role: "provider" });
    expect(errors).toMatchObject({
      businessName: "Business name is required.",
      category: "Select your service category.",
      location: "Enter your service location.",
    });
  });
});

describe("validateBooking", () => {
  const valid = {
    name: "Priya Singh",
    phone: "9876543210",
    service: "Kitchen Cleaning",
    date: futureDate(),
    time: "10:00 AM",
    address: "12 Model Town, Ludhiana",
    paymentMethod: "UPI",
    notes: "",
  };

  it("accepts a complete form", () => {
    expect(validateBooking(valid)).toEqual({});
  });

  it("reports every missing required field", () => {
    const errors = validateBooking({});
    expect(Object.keys(errors).sort()).toEqual(["address", "date", "name", "paymentMethod", "phone", "service", "time"]);
  });

  it("rejects a phone number that is not 10 digits", () => {
    expect(validateBooking({ ...valid, phone: "12345" }).phone).toMatch(/10-digit/);
  });

  it("rejects a date in the past", () => {
    expect(validateBooking({ ...valid, date: "2000-01-01" }).date).toBe("Date cannot be in the past.");
  });

  it("rejects a too-short address and over-long notes", () => {
    expect(validateBooking({ ...valid, address: "Street" }).address).toMatch(/min 8/);
    expect(validateBooking({ ...valid, notes: "x".repeat(301) }).notes).toMatch(/300/);
  });
});

describe("safeNextPath (post-login redirect safety)", () => {
  it("allows in-app paths", () => {
    expect(safeNextPath("/customer/bookings")).toBe("/customer/bookings");
  });
  it("blocks external or protocol-relative targets", () => {
    expect(safeNextPath("//evil.com")).toBeNull();
    expect(safeNextPath("https://evil.com")).toBeNull();
    expect(safeNextPath(null)).toBeNull();
  });
});
