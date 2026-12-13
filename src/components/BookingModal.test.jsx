// The existing booking form: validation, booking creation and duplicate prevention (through the UI).
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import BookingModal from "./BookingModal.jsx";
import { providerService } from "../services/providerService.js";
import { bookingService } from "../services/bookingService.js";
import { renderWithProviders, signInAs } from "../test/renderWithProviders.jsx";
import { futureDate } from "../test/dates.js";

const DATE = futureDate(120); // far ahead → never clashes with seeded demo bookings
let provider;

beforeEach(async () => {
  provider = await providerService.get(1); // "Bright & Fresh Cleaning" from the seed data
});

// Waits until the signed-in customer's booking form is on screen.
async function openForm() {
  signInAs("u_customer1");
  const onClose = vi.fn();
  renderWithProviders(<BookingModal provider={provider} open onClose={onClose} />);
  await screen.findByRole("button", { name: /confirm booking/i });
  return onClose;
}

const pickSlot = async (user, time = "10:00 AM") => {
  fireEvent.change(screen.getByLabelText(/preferred date/i), { target: { value: DATE } }); // <input type="date">
  await user.selectOptions(screen.getByLabelText(/preferred time/i), time);
};

describe("BookingModal – access", () => {
  it("asks a logged-out visitor to log in instead of showing the form", () => {
    renderWithProviders(<BookingModal provider={provider} open onClose={() => {}} />);
    expect(screen.getByText(/log in to book/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /confirm booking/i })).not.toBeInTheDocument();
  });

  it("is a labelled dialog and pre-fills the customer's saved details", async () => {
    await openForm();
    expect(screen.getByRole("dialog", { name: /book your service/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/customer name/i)).toHaveValue("Priya Singh");
    expect(screen.getByLabelText(/phone number/i)).toHaveValue("9876543210");
  });
});

describe("BookingModal – validation", () => {
  it("requires a date and a time", async () => {
    const user = userEvent.setup();
    await openForm();

    await user.click(screen.getByRole("button", { name: /confirm booking/i }));

    expect(screen.getByText("Choose a preferred date.")).toBeInTheDocument();
    expect(screen.getByText("Choose a preferred time.")).toBeInTheDocument();
  });

  it("rejects an invalid phone number and does not create a booking", async () => {
    const user = userEvent.setup();
    await openForm();
    const before = (await bookingService.list()).total;

    await user.clear(screen.getByLabelText(/phone number/i));
    await user.type(screen.getByLabelText(/phone number/i), "12345");
    await pickSlot(user);
    await user.click(screen.getByRole("button", { name: /confirm booking/i }));

    expect(screen.getByText(/valid 10-digit phone/i)).toBeInTheDocument();
    expect((await bookingService.list()).total).toBe(before);
  });
});

describe("BookingModal – creating a booking", () => {
  it("creates the booking and shows the confirmation summary", async () => {
    const user = userEvent.setup();
    await openForm();
    const before = (await bookingService.list()).total;

    await pickSlot(user);
    await user.click(screen.getByRole("button", { name: /confirm booking/i }));

    expect(await screen.findByText("Booking request submitted!")).toBeInTheDocument();
    expect(screen.getByText(/BK-\d+/)).toBeInTheDocument();
    expect((await bookingService.list()).total).toBe(before + 1);
  });

  it("refuses a duplicate booking for the same provider, date and time", async () => {
    const user = userEvent.setup();
    await openForm();
    // Someone (e.g. an earlier session) already holds this exact slot:
    await bookingService.create({
      customerId: "u_customer1", customerName: "Priya Singh", providerId: 1, service: provider.services[0],
      date: DATE, time: "10:00 AM", address: "12 Model Town, Ludhiana", phone: "9876543210", paymentMethod: "UPI",
    });
    const before = (await bookingService.list()).total;

    await pickSlot(user, "10:00 AM");
    await user.click(screen.getByRole("button", { name: /confirm booking/i }));

    expect(await screen.findByText(/already have an active booking/i)).toBeInTheDocument();
    expect(screen.queryByText("Booking request submitted!")).not.toBeInTheDocument();
    expect((await bookingService.list()).total).toBe(before);
  });
});
