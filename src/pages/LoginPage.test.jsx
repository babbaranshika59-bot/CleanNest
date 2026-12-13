// Login form: validation messages, wrong-password error from the API, successful login + redirect.
import { describe, expect, it } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import LoginPage from "./LoginPage.jsx";
import { renderWithProviders } from "../test/renderWithProviders.jsx";

const fillAndSubmit = async (user, email, password) => {
  if (email) await user.type(screen.getByLabelText(/email address/i), email);
  if (password) await user.type(screen.getByLabelText(/^password/i), password);
  await user.click(screen.getByRole("button", { name: /^log in$/i }));
};

describe("LoginPage", () => {
  it("shows 'required' errors when submitted empty", async () => {
    const user = userEvent.setup();
    renderWithProviders(<LoginPage />);

    await fillAndSubmit(user);

    expect(screen.getByText("Email is required.")).toBeInTheDocument();
    expect(screen.getByText("Password is required.")).toBeInTheDocument();
  });

  it("shows an error for an invalid email and marks the field invalid for screen readers", async () => {
    const user = userEvent.setup();
    renderWithProviders(<LoginPage />);

    await fillAndSubmit(user, "not-an-email", "secret1");

    expect(screen.getByText("Enter a valid email.")).toBeInTheDocument();
    expect(screen.getByLabelText(/email address/i)).toHaveAttribute("aria-invalid", "true");
  });

  it("clears a field's error as soon as the user edits that field", async () => {
    const user = userEvent.setup();
    renderWithProviders(<LoginPage />);
    await fillAndSubmit(user);

    await user.type(screen.getByLabelText(/email address/i), "a");

    expect(screen.queryByText("Email is required.")).not.toBeInTheDocument();
    expect(screen.getByText("Password is required.")).toBeInTheDocument();
  });

  it("shows the API's error message for a wrong password", async () => {
    const user = userEvent.setup();
    renderWithProviders(<LoginPage />);

    await fillAndSubmit(user, "customer@cleannest.com", "wrong-password");

    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid email or password.");
    expect(window.location.hash).not.toBe("#/customer");
  });

  it("logs in with correct credentials and goes to the role's dashboard", async () => {
    const user = userEvent.setup();
    renderWithProviders(<LoginPage />);

    await fillAndSubmit(user, "customer@cleannest.com", "customer123");

    await waitFor(() => expect(window.location.hash).toBe("#/customer"));
    expect(JSON.parse(window.localStorage.getItem("cleannest.session"))).toEqual({ userId: "u_customer1" });
  });
});
