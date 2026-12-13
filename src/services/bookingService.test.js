// Booking rules enforced by the (mock) REST server: creation, duplicate prevention, status updates.
// These call bookingService → apiClient → mockServer, exactly like the app does.
import { describe, expect, it } from "vitest";
import { bookingService } from "./bookingService.js";
import { futureDate } from "../test/dates.js";

const newBooking = (overrides = {}) => ({
  customerId: "u_customer1",
  customerName: "Priya Singh",
  providerId: 1,
  service: "Kitchen Cleaning",
  date: futureDate(90), // far ahead, so it never clashes with the seeded demo bookings
  time: "10:00 AM",
  address: "12 Model Town, Ludhiana",
  phone: "9876543210",
  notes: "",
  paymentMethod: "UPI",
  ...overrides,
});

describe("booking creation", () => {
  it("creates a pending booking with a new id and the provider's details", async () => {
    const before = await bookingService.list();
    const booking = await bookingService.create(newBooking());

    expect(booking).toMatchObject({ status: "pending", providerId: 1, paymentStatus: "unpaid", service: "Kitchen Cleaning" });
    expect(booking.id).toMatch(/^BK-\d+$/);

    const after = await bookingService.list();
    expect(after.total).toBe(before.total + 1);
  });

  it("rejects a booking with missing required fields (422)", async () => {
    await expect(bookingService.create(newBooking({ address: "" }))).rejects.toMatchObject({ status: 422 });
  });

  it("rejects an unknown provider (404)", async () => {
    await expect(bookingService.create(newBooking({ providerId: 9999 }))).rejects.toMatchObject({ status: 404 });
  });
});

describe("duplicate booking prevention", () => {
  it("blocks the same customer booking the same provider at the same date and time (409)", async () => {
    await bookingService.create(newBooking());
    await expect(bookingService.create(newBooking())).rejects.toMatchObject({
      status: 409,
      message: expect.stringMatching(/already have an active booking/i),
    });
  });

  it("allows a different time slot with the same provider", async () => {
    await bookingService.create(newBooking());
    await expect(bookingService.create(newBooking({ time: "02:00 PM" }))).resolves.toMatchObject({ status: "pending" });
  });

  it("allows the slot again after the first booking was cancelled", async () => {
    const first = await bookingService.create(newBooking());
    await bookingService.updateStatus(first.id, "cancelled");
    await expect(bookingService.create(newBooking())).resolves.toMatchObject({ status: "pending" });
  });
});

describe("booking status updates", () => {
  it("follows pending → confirmed → completed and marks payment as paid on completion", async () => {
    const booking = await bookingService.create(newBooking());

    const confirmed = await bookingService.updateStatus(booking.id, "confirmed");
    expect(confirmed.status).toBe("confirmed");

    const completed = await bookingService.updateStatus(booking.id, "completed");
    expect(completed).toMatchObject({ status: "completed", paymentStatus: "paid" });
  });

  it("refuses an illegal jump such as pending → completed (409)", async () => {
    const booking = await bookingService.create(newBooking());
    await expect(bookingService.updateStatus(booking.id, "completed")).rejects.toMatchObject({ status: 409 });
  });

  it("refuses to change a booking that is already finished", async () => {
    const booking = await bookingService.create(newBooking());
    await bookingService.updateStatus(booking.id, "rejected");
    await expect(bookingService.updateStatus(booking.id, "confirmed")).rejects.toMatchObject({ status: 409 });
  });

  it("returns 404 for a booking that does not exist", async () => {
    await expect(bookingService.updateStatus("BK-0", "confirmed")).rejects.toMatchObject({ status: 404 });
  });
});
