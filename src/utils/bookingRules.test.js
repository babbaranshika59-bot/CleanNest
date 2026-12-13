import { describe, expect, it } from "vitest";
import { allowedTransitions, canViewBooking, countByStatus } from "./bookingRules.js";

const customer = { id: "u_customer1", role: "customer" };
const otherCustomer = { id: "u_customer2", role: "customer" };
const provider = { id: "u_provider1", role: "provider", providerId: 1 };
const otherProvider = { id: "u_provider2", role: "provider", providerId: 4 };
const admin = { id: "u_admin", role: "admin" };
const booking = (status) => ({ id: "BK-1", status, customerId: "u_customer1", providerId: 1 });

describe("allowedTransitions (booking status rules)", () => {
  it("lets the owning provider accept or reject a pending request, but not cancel it", () => {
    expect(allowedTransitions(booking("pending"), provider).sort()).toEqual(["confirmed", "rejected"]);
  });

  it("lets the provider complete or cancel a confirmed booking", () => {
    expect(allowedTransitions(booking("confirmed"), provider).sort()).toEqual(["cancelled", "completed"]);
  });

  it("lets the owning customer only cancel", () => {
    expect(allowedTransitions(booking("pending"), customer)).toEqual(["cancelled"]);
    expect(allowedTransitions(booking("confirmed"), customer)).toEqual(["cancelled"]);
  });

  it("gives nothing to another customer or another provider", () => {
    expect(allowedTransitions(booking("pending"), otherCustomer)).toEqual([]);
    expect(allowedTransitions(booking("pending"), otherProvider)).toEqual([]);
  });

  it("allows nothing once a booking is finished", () => {
    ["completed", "cancelled", "rejected"].forEach((status) => {
      expect(allowedTransitions(booking(status), admin)).toEqual([]);
    });
  });
});

describe("canViewBooking / countByStatus", () => {
  it("shows a booking only to its customer, its provider and admins", () => {
    const b = booking("pending");
    expect(canViewBooking(b, customer)).toBe(true);
    expect(canViewBooking(b, provider)).toBe(true);
    expect(canViewBooking(b, admin)).toBe(true);
    expect(canViewBooking(b, otherCustomer)).toBe(false);
    expect(canViewBooking(b, otherProvider)).toBe(false);
  });

  it("counts bookings per status", () => {
    const counts = countByStatus([booking("pending"), booking("pending"), booking("completed")]);
    expect(counts).toMatchObject({ total: 3, pending: 2, completed: 1, cancelled: 0 });
  });
});
