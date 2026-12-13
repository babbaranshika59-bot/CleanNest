// Protected route access: logged-out → login, wrong role → 403 page, right role → content.
import { beforeEach, describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import ProtectedRoute from "./ProtectedRoute.jsx";
import { useRouter } from "./Router.jsx";
import { renderWithProviders, signInAs } from "../test/renderWithProviders.jsx";

// Mimics App.jsx: the protected page is only mounted while the URL is /admin
// (after the redirect to /login the real app unmounts it, so we do the same here).
function Routes() {
  const { pathname } = useRouter();
  if (!pathname.startsWith("/admin")) return <p>Login page</p>;
  return (
    <ProtectedRoute roles={["admin"]}>
      <p>Secret admin content</p>
    </ProtectedRoute>
  );
}
const adminArea = <Routes />;

describe("ProtectedRoute", () => {
  beforeEach(() => {
    window.location.hash = "#/admin"; // every test starts by visiting /admin
  });

  it("redirects a logged-out visitor to /login and remembers where they wanted to go", async () => {
    renderWithProviders(adminArea);

    expect(await screen.findByText("Login page")).toBeInTheDocument();
    expect(window.location.hash).toBe("#/login?next=%2Fadmin");
    expect(screen.queryByText("Secret admin content")).not.toBeInTheDocument();
  });

  it("shows the 403 page to a signed-in user with the wrong role", async () => {
    signInAs("u_customer1");
    renderWithProviders(adminArea);

    expect(await screen.findByText("403")).toBeInTheDocument();
    expect(screen.getByText(/with a customer account/i)).toBeInTheDocument();
    expect(screen.queryByText("Secret admin content")).not.toBeInTheDocument();
  });

  it("shows the page to a user with the correct role", async () => {
    signInAs("u_admin");
    renderWithProviders(adminArea);

    expect(await screen.findByText("Secret admin content")).toBeInTheDocument();
  });

  it("lets any signed-in user through when no roles are required", async () => {
    signInAs("u_customer1");
    renderWithProviders(
      <ProtectedRoute>
        <p>Any member content</p>
      </ProtectedRoute>,
    );
    expect(await screen.findByText("Any member content")).toBeInTheDocument();
  });
});
