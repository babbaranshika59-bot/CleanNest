// API loading, error, retry and empty states on the real Providers page.
// providerService.list is replaced with a fake (vi.spyOn) so each test controls what the "server" returns.
import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ProvidersPage from "./ProvidersPage.jsx";
import { providerService } from "../services/providerService.js";
import { ApiError } from "../services/apiError.js";
import { renderWithProviders } from "../test/renderWithProviders.jsx";

const page = (items) => ({ items, total: items.length, page: 1, pageSize: 6, totalPages: 1 });
const sampleProvider = { id: 1, name: "Bright & Fresh Cleaning", category: "Home Cleaning", location: "Ludhiana", rating: 4.8, reviews: 10, experience: "5 years", price: 499, availability: "Available Today", description: "Great.", services: ["Kitchen Cleaning"] };

describe("ProvidersPage – async states", () => {
  it("shows a loading message first, then the providers", async () => {
    renderWithProviders(<ProvidersPage />);

    expect(screen.getByText("Finding providers…")).toBeInTheDocument();
    expect((await screen.findAllByRole("article")).length).toBeGreaterThan(0); // each provider is an <article> card
    expect(screen.queryByText("Finding providers…")).not.toBeInTheDocument();
  });

  it("shows an error with a working 'Try again' button when the request fails", async () => {
    const spy = vi.spyOn(providerService, "list").mockRejectedValueOnce(new ApiError("Server unavailable.", 503));
    const user = userEvent.setup();
    renderWithProviders(<ProvidersPage />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Server unavailable.");
    spy.mockResolvedValue(page([sampleProvider])); // the server "recovers"

    await user.click(screen.getByRole("button", { name: /try again/i }));

    expect(await screen.findByText("Bright & Fresh Cleaning")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("shows an empty state when nothing matches", async () => {
    vi.spyOn(providerService, "list").mockResolvedValue(page([]));
    renderWithProviders(<ProvidersPage />);

    expect(await screen.findByText(/no providers/i)).toBeInTheDocument();
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
  });
});
