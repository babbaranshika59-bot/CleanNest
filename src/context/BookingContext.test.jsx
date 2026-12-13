// Booking status updates through the real BookingContext (permission checks + service + state update).
import { describe, expect, it } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useBookings } from "./BookingContext.jsx";
import { bookingService } from "../services/bookingService.js";
import { Providers, signInAs } from "../test/renderWithProviders.jsx";
import { futureDate } from "../test/dates.js";

const form = (time) => ({
  name: "Priya Singh", phone: "9876543210", service: "Kitchen Cleaning", date: futureDate(150),
  time, address: "12 Model Town, Ludhiana", notes: "", paymentMethod: "UPI",
});
const provider1 = { id: 1, name: "Bright & Fresh Cleaning" };

async function renderAs(userId) {
  signInAs(userId);
  const hook = renderHook(() => useBookings(), { wrapper: Providers });
  await waitFor(() => expect(hook.result.current.bookings.length).toBeGreaterThan(0));
  return hook;
}

describe("BookingContext", () => {
  it("lets a customer create a booking, which then appears in their list as pending", async () => {
    const { result } = await renderAs("u_customer1");

    let res;
    await act(async () => {
      res = await result.current.createBooking(form("08:00 AM"), provider1);
    });

    expect(res.ok).toBe(true);
    expect(result.current.getBooking(res.booking.id)).toMatchObject({ status: "pending", providerId: 1 });
  });

  it("lets the customer cancel their own pending booking", async () => {
    const { result } = await renderAs("u_customer1");
    let created;
    await act(async () => {
      created = await result.current.createBooking(form("08:00 AM"), provider1);
    });

    let res;
    await act(async () => {
      res = await result.current.updateStatus(created.booking.id, "cancelled");
    });

    expect(res.ok).toBe(true);
    expect(result.current.getBooking(created.booking.id).status).toBe("cancelled");
  });

  it("stops a customer from confirming a booking (only providers/admins can)", async () => {
    const { result } = await renderAs("u_customer1");
    let created;
    await act(async () => {
      created = await result.current.createBooking(form("08:00 AM"), provider1);
    });

    let res;
    await act(async () => {
      res = await result.current.updateStatus(created.booking.id, "confirmed");
    });

    expect(res).toMatchObject({ ok: false, error: "You are not allowed to make this change." });
    expect(result.current.getBooking(created.booking.id).status).toBe("pending");
  });

  it("lets the owning provider accept a request and then mark it completed", async () => {
    const pending = await bookingService.create({
      customerId: "u_customer1", customerName: "Priya Singh", providerId: 1, service: "Kitchen Cleaning",
      date: futureDate(150), time: "08:00 AM", address: "12 Model Town, Ludhiana", phone: "9876543210", paymentMethod: "UPI",
    });
    const { result } = await renderAs("u_provider1");

    await act(async () => {
      await result.current.updateStatus(pending.id, "confirmed");
    });
    expect(result.current.getBooking(pending.id).status).toBe("confirmed");

    await act(async () => {
      await result.current.updateStatus(pending.id, "completed");
    });
    expect(result.current.getBooking(pending.id)).toMatchObject({ status: "completed", paymentStatus: "paid" });
  });

  it("does not let a provider see or change another provider's bookings", async () => {
    const pending = await bookingService.create({
      customerId: "u_customer1", customerName: "Priya Singh", providerId: 1, service: "Kitchen Cleaning",
      date: futureDate(150), time: "08:00 AM", address: "12 Model Town, Ludhiana", phone: "9876543210", paymentMethod: "UPI",
    });
    const { result } = await renderAs("u_provider2"); // owns provider 4, not provider 1

    expect(result.current.getBooking(pending.id)).toBeNull();
  });
});
