import { QueryClientProvider } from "@tanstack/react-query";
import { useState, type CSSProperties } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster } from "sonner";
import { makeQueryClient } from "./api/queries";
import { SessionProvider, useSession } from "./auth/session";
import { SignInScreen } from "./auth/SignInScreen";
import { Layout } from "./components/Layout";
import { ContactPage } from "./pages/contacts/ContactPage";
import { ContactsPage } from "./pages/contacts/ContactsPage";
import { DashboardPage } from "./pages/dashboard/DashboardPage";
import { DealPage } from "./pages/deals/DealPage";
import { DealsPage } from "./pages/deals/DealsPage";
import { NotFoundPage } from "./pages/NotFoundPage";
import { OrganizationPage } from "./pages/organizations/OrganizationPage";
import { OrganizationsPage } from "./pages/organizations/OrganizationsPage";
import { PipelinePage } from "./pages/pipeline/PipelinePage";

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<DashboardPage />} />
        <Route path="pipeline" element={<PipelinePage />} />
        <Route path="deals" element={<DealsPage />} />
        <Route path="deals/:id" element={<DealPage />} />
        <Route path="contacts" element={<ContactsPage />} />
        <Route path="contacts/:id" element={<ContactPage />} />
        <Route path="organizations" element={<OrganizationsPage />} />
        <Route path="organizations/:id" element={<OrganizationPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

/**
 * Nothing until the session is known, then the sign-in screen at any address while signed out
 * (AUTH-1, decision 21), so the page at that address opens once signed in.
 */
function SignedInRoutes() {
  const session = useSession();
  if (session.status === "unknown") return null;
  if (session.status === "signedOut") return <SignInScreen />;
  return <AppRoutes />;
}

// Sonner injects its own colors; its style prop wins over them, so messages follow the
// toast tokens in both modes (decision 18).
const TOAST_COLORS = {
  "--normal-bg": "var(--toast-bg)",
  "--normal-border": "var(--toast-border)",
  "--normal-text": "var(--toast-text)",
} as CSSProperties;

export function App() {
  const [queryClient] = useState(makeQueryClient);
  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <BrowserRouter>
          <SignedInRoutes />
        </BrowserRouter>
      </SessionProvider>
      <Toaster position="bottom-right" closeButton={false} duration={4000} style={TOAST_COLORS} />
    </QueryClientProvider>
  );
}
