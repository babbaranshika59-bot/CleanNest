import { lazy, Suspense, useRef } from "react";
import { RouterProvider, useRouter } from "./router/Router.jsx";
import { ParamsContext } from "./router/ParamsContext.js";
import { matchPath } from "./router/matchPath.js";
import { LoadingState } from "./components/ui/States.jsx";
import ProtectedRoute from "./router/ProtectedRoute.jsx";
import { AuthProvider } from "./context/AuthContext.jsx";
import { FavoritesProvider } from "./context/FavoritesContext.jsx";
import { NotificationProvider } from "./context/NotificationContext.jsx";
import { BookingProvider } from "./context/BookingContext.jsx";
import Navbar from "./components/Navbar.jsx";
import Footer from "./components/Footer.jsx";
import ToastContainer from "./components/ui/ToastContainer.jsx";
import HomePage from "./pages/HomePage.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";
import UnauthorizedPage from "./pages/UnauthorizedPage.jsx";

// Code splitting: every page except Home / 404 / 403 is downloaded only when first visited.
const ServicesPage = lazy(() => import("./pages/ServicesPage.jsx"));
const ProvidersPage = lazy(() => import("./pages/ProvidersPage.jsx"));
const ProviderDetailPage = lazy(() => import("./pages/ProviderDetailPage.jsx"));
const HowItWorksPage = lazy(() => import("./pages/HowItWorksPage.jsx"));
const AboutPage = lazy(() => import("./pages/AboutPage.jsx"));
const LoginPage = lazy(() => import("./pages/LoginPage.jsx"));
const SignupPage = lazy(() => import("./pages/SignupPage.jsx"));
const BookingDetailsPage = lazy(() => import("./pages/BookingDetailsPage.jsx"));
const CustomerDashboardPage = lazy(() => import("./pages/customer/CustomerDashboardPage.jsx"));
const MyBookingsPage = lazy(() => import("./pages/customer/MyBookingsPage.jsx"));
const CustomerProfilePage = lazy(() => import("./pages/customer/CustomerProfilePage.jsx"));
const ProviderDashboardPage = lazy(() => import("./pages/provider/ProviderDashboardPage.jsx"));
const ProviderBookingsPage = lazy(() => import("./pages/provider/ProviderBookingsPage.jsx"));
const ProviderProfilePage = lazy(() => import("./pages/provider/ProviderProfilePage.jsx"));
const AdminDashboardPage = lazy(() => import("./pages/admin/AdminDashboardPage.jsx"));
const AdminUsersPage = lazy(() => import("./pages/admin/AdminUsersPage.jsx"));
const AdminProvidersPage = lazy(() => import("./pages/admin/AdminProvidersPage.jsx"));
const AdminServicesPage = lazy(() => import("./pages/admin/AdminServicesPage.jsx"));
const AdminBookingsPage = lazy(() => import("./pages/admin/AdminBookingsPage.jsx"));
const CUSTOMER = ["customer"];
const PROVIDER = ["provider"];
const ADMIN = ["admin"];

// Route table. `roles` makes a route protected (and role-restricted); `dashboard` hides the footer.
// Patterns support :params (read them with useParams()).
const routes = [
  // Public
  { path: "/", component: HomePage },
  { path: "/services", component: ServicesPage },
  { path: "/providers", component: ProvidersPage },
  { path: "/providers/:id", component: ProviderDetailPage },
  { path: "/how-it-works", component: HowItWorksPage },
  { path: "/about", component: AboutPage },
  { path: "/login", component: LoginPage },
  { path: "/signup", component: SignupPage },
  { path: "/unauthorized", component: UnauthorizedPage },
  // Customer
  { path: "/customer", component: CustomerDashboardPage, roles: CUSTOMER, dashboard: true },
  { path: "/customer/bookings", component: MyBookingsPage, roles: CUSTOMER, dashboard: true },
  { path: "/customer/bookings/:id", component: BookingDetailsPage, roles: CUSTOMER, dashboard: true },
  { path: "/customer/profile", component: CustomerProfilePage, roles: CUSTOMER, dashboard: true },
  // Provider
  { path: "/provider", component: ProviderDashboardPage, roles: PROVIDER, dashboard: true },
  { path: "/provider/bookings", component: ProviderBookingsPage, roles: PROVIDER, dashboard: true },
  { path: "/provider/bookings/:id", component: BookingDetailsPage, roles: PROVIDER, dashboard: true },
  { path: "/provider/profile", component: ProviderProfilePage, roles: PROVIDER, dashboard: true },
  // Admin
  { path: "/admin", component: AdminDashboardPage, roles: ADMIN, dashboard: true },
  { path: "/admin/users", component: AdminUsersPage, roles: ADMIN, dashboard: true },
  { path: "/admin/providers", component: AdminProvidersPage, roles: ADMIN, dashboard: true },
  { path: "/admin/services", component: AdminServicesPage, roles: ADMIN, dashboard: true },
  { path: "/admin/bookings", component: AdminBookingsPage, roles: ADMIN, dashboard: true },
  { path: "/admin/bookings/:id", component: BookingDetailsPage, roles: ADMIN, dashboard: true },
];

function useMatch() {
  const { pathname } = useRouter();
  for (const route of routes) {
    const params = matchPath(route.path, pathname);
    if (params) return { route, params };
  }
  return null;
}

function Routes() {
  const match = useMatch();
  if (!match) return <NotFoundPage />;
  const { route, params } = match;
  const Page = route.component;
  // Suspense shows a fallback while a lazy page's JavaScript is being downloaded.
  const page = (
    <ParamsContext.Provider value={params}>
      <Suspense fallback={<LoadingState label="Loading page…" fullPage />}>
        <Page />
      </Suspense>
    </ParamsContext.Provider>
  );
  return route.roles ? <ProtectedRoute roles={route.roles}>{page}</ProtectedRoute> : page;
}

function Shell() {
  const match = useMatch();
  const mainRef = useRef(null);
  return (
    <>
      {/* Keyboard users can jump past the navbar. A button (not #anchor) because #… is our router. */}
      <button type="button" className="skip-link" onClick={() => mainRef.current?.focus()}>
        Skip to main content
      </button>
      <Navbar />
      <main id="main-content" ref={mainRef} tabIndex={-1}>
        <Routes />
      </main>
      {!match?.route.dashboard && <Footer />}
      <ToastContainer />
    </>
  );
}

export default function App() {
  return (
    <RouterProvider>
      <AuthProvider>
        <FavoritesProvider>
          <NotificationProvider>
            <BookingProvider>
              <Shell />
            </BookingProvider>
          </NotificationProvider>
        </FavoritesProvider>
      </AuthProvider>
    </RouterProvider>
  );
}
