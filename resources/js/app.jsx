import "@fontsource/poppins/400.css";
import "@fontsource/poppins/500.css";
import "@fontsource/poppins/600.css";
import "@fontsource/kantumruy-pro/400.css";
import "@fontsource/kantumruy-pro/500.css";
import "@fontsource/kantumruy-pro/600.css";
import "../css/app.css";

import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ShieldAlert } from "lucide-react";

import { AuthProvider, useAuth } from "./auth/AuthContext";
import { MENU } from "./menu";
import Layout from "./components/Layout";
import { Card, Spinner } from "./components/ui";
import LoginPage from "./pages/LoginPage";
import DashboardPage from "./pages/DashboardPage";
import PlaceholderPage from "./pages/PlaceholderPage";
import { ToastProvider } from "./components/Toast";
import OrganizationPage from "./pages/OrganizationPage";
import EmployeesPage from "./pages/EmployeesPage";
import EmployeeDetailPage from "./pages/EmployeeDetailPage";
import AttendancePage from "./pages/AttendancePage";
import LeavePage from "./pages/LeavePage";
import ErrorBoundary from "./components/ErrorBoundary";
import ReportsPage from "./pages/ReportsPage";
import UsersPage from "./pages/UsersPage";

const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
});

const Splash = () => (
    <div className="grid min-h-full place-items-center">
        <Spinner />
    </div>
);

function RequireAuth() {
    const { user, loading } = useAuth();
    if (loading) return <Splash />;
    return user ? <Outlet /> : <Navigate to="/login" replace />;
}

function PublicOnly() {
    const { user, loading } = useAuth();
    if (loading) return <Splash />;
    return user ? <Navigate to="/" replace /> : <Outlet />;
}

function RequirePermission({ perms, children }) {
    const { can } = useAuth();
    if (perms && !can(...perms)) {
        return (
            <Card>
                <div className="flex items-center gap-3">
                    <ShieldAlert className="size-6 text-danger" />
                    <div>
                        <h2 className="font-semibold">គ្មានសិទ្ធិ</h2>
                        <p className="text-sm text-app-muted">
                            អ្នកមិនមានសិទ្ធិចូលទំព័រនេះទេ។
                        </p>
                    </div>
                </div>
            </Card>
        );
    }
    return children;
}

const PAGES = {
    "/organization": <OrganizationPage />,
    "/employees": <EmployeesPage />,
    "/attendance": <AttendancePage />,
    "/leave": <LeavePage />,
    "/reports": <ReportsPage />,
    "/users": <UsersPage />,
};

function App() {
    return (
        <Routes>
            <Route element={<PublicOnly />}>
                <Route path="/login" element={<LoginPage />} />
            </Route>

            <Route element={<RequireAuth />}>
                <Route element={<Layout />}>
                    <Route index element={<DashboardPage />} />
                    {MENU.filter((m) => m.path !== "/").map((m) => (
                        <Route
                            key={m.path}
                            path={m.path.slice(1)}
                            element={
                                <RequirePermission perms={m.perms}>
                                    {PAGES[m.path] ?? (
                                        <PlaceholderPage title={m.label} />
                                    )}
                                </RequirePermission>
                            }
                        />
                    ))}
                    <Route
                        path="employees/:id"
                        element={
                            <RequirePermission
                                perms={[
                                    "employees.view_all",
                                    "employees.view_team",
                                ]}
                            >
                                <EmployeeDetailPage />
                            </RequirePermission>
                        }
                    />
                    <Route
                        path="*"
                        element={
                            <Card>
                                <h2 className="font-semibold">រកមិនឃើញទំព័រ</h2>
                            </Card>
                        }
                    />
                </Route>
            </Route>
        </Routes>
    );
}

createRoot(document.getElementById("root")).render(
    <QueryClientProvider client={queryClient}>
        <BrowserRouter>
            <ToastProvider>
                <AuthProvider>
                    <ErrorBoundary>
                        <App />
                    </ErrorBoundary>
                </AuthProvider>
            </ToastProvider>
        </BrowserRouter>
    </QueryClientProvider>,
);
