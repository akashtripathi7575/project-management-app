import { Navigate, Outlet, useLocation, useSearchParams } from "react-router";
import { useAuth } from "@/provider/auth-context";
import { getSafeRedirectPath } from "@/lib/navigation";
import { AuthShell } from "@/components/auth/auth-shell";

const AuthLayout = () => {
  const { isAuthenticated, isLoading } = useAuth();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const requestedRedirect = searchParams.get("redirect");
  const redirectTo = getSafeRedirectPath(requestedRedirect);

  if (isLoading) {
    return <AuthShell compact={location.pathname === "/sign-up"}><p role="status" className="text-center text-sm text-muted-foreground">Restoring your session. The free server may take up to two minutes to wake up.</p></AuthShell>;
  }

  if(isAuthenticated) {
    return <Navigate to={redirectTo} replace />;
  }


  return <AuthShell compact={location.pathname === "/sign-up"}><Outlet /></AuthShell>;
};

export default AuthLayout;
