// Signup form: field validation, provider-only fields, duplicate email from the API, success.
import { describe, expect, it } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SignupPage from "./SignupPage.jsx";
import { renderWithProviders } from "../test/renderWithProviders.jsx";

const submit = (user) => user.click(screen.getByRole("button", { name: /^create account$/i }));

describe("SignupPage", () => {
  it("shows required-field errors on an empty submit", async () => {
    const user = userEvent.setup();
    renderWithProviders(<SignupPage />);

    await submit(user);

    expect(screen.getByText("Name is required.")).toBeInTheDocument();
    expect(screen.getByText("Email is required.")).toBeInTheDocument();
    expect(screen.getByText("Password is required.")).toBeInTheDocument();
  });

  it("checks password length and that both passwords match", async () => {
    const user = userEvent.setup();
    renderWithProviders(<SignupPage />);

    await user.type(screen.getByLabelText(/full name/i), "Asha Rao");
    await user.type(screen.getByLabelText(/email address/i), "asha@example.com");
    await user.type(screen.getByLabelText(/^password/i), "abc");
    await user.type(screen.getByLabelText(/confirm password/i), "abd");
    await submit(user);

    expect(screen.getByText("Use at least 6 characters.")).toBeInTheDocument();
    expect(screen.getByText("Passwords do not match.")).toBeInTheDocument();
  });

  it("shows business fields only after choosing the provider role", async () => {
    const user = userEvent.setup();
    renderWithProviders(<SignupPage />);
    expect(screen.queryByLabelText(/business name/i)).not.toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText(/i want to/i), "provider");

    expect(screen.getByLabelText(/business name/i)).toBeInTheDocument();
    await submit(user);
    expect(screen.getByText("Business name is required.")).toBeInTheDocument();
    expect(screen.getByText("Enter your service location.")).toBeInTheDocument();
  });

  it("shows the API's 'email already exists' error next to the email field", async () => {
    const user = userEvent.setup();
    renderWithProviders(<SignupPage />);

    await user.type(screen.getByLabelText(/full name/i), "Someone Else");
    await user.type(screen.getByLabelText(/email address/i), "customer@cleannest.com"); // a seeded demo user
    await user.type(screen.getByLabelText(/^password/i), "abc123");
    await user.type(screen.getByLabelText(/confirm password/i), "abc123");
    await submit(user);

    expect(await screen.findByText("An account with this email already exists.")).toBeInTheDocument();
  });

  it("creates a customer account, signs in and opens the customer dashboard", async () => {
    const user = userEvent.setup();
    renderWithProviders(<SignupPage />);

    await user.type(screen.getByLabelText(/full name/i), "Asha Rao");
    await user.type(screen.getByLabelText(/email address/i), "asha@example.com");
    await user.type(screen.getByLabelText(/^password/i), "abc123");
    await user.type(screen.getByLabelText(/confirm password/i), "abc123");
    await submit(user);

    await waitFor(() => expect(window.location.hash).toBe("#/customer"));
  });
});
