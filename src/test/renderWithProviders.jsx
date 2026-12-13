// Test helpers (used only by *.test.* files).
// renderWithProviders wraps a component in the SAME provider tree as App.jsx, so it behaves like in the real app.
import { render } from "@testing-library/react";
import { RouterProvider } from "../router/Router.jsx";
import { AuthProvider } from "../context/AuthContext.jsx";
import { FavoritesProvider } from "../context/FavoritesContext.jsx";
import { NotificationProvider } from "../context/NotificationContext.jsx";
import { BookingProvider } from "../context/BookingContext.jsx";
import { STORAGE_KEYS } from "../utils/constants.js";
import { writeStorage } from "../utils/storage.js";

export function Providers({ children }) {
  return (
    <RouterProvider>
      <AuthProvider>
        <FavoritesProvider>
          <NotificationProvider>
            <BookingProvider>{children}</BookingProvider>
          </NotificationProvider>
        </FavoritesProvider>
      </AuthProvider>
    </RouterProvider>
  );
}

export const renderWithProviders = (ui) => render(ui, { wrapper: Providers });

// Pretend a user already logged in (the app restores the session from localStorage on start).
// Seed users: u_customer1, u_provider1 (provider 1), u_admin.
export const signInAs = (userId) => writeStorage(STORAGE_KEYS.session, { userId });
