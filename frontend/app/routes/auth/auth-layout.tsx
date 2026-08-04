import { Navigate, Outlet, useSearchParams } from "react-router";
import { useAuth } from "@/provider/auth-context";
import { getSafeRedirectPath } from "@/lib/navigation";
import { AuthShell } from "@/components/auth/auth-shell";

const AuthLayout = () => {
  const { isAuthenticated, isLoading } = useAuth();
  const [searchParams] = useSearchParams();
  const requestedRedirect = searchParams.get("redirect");
  const redirectTo = getSafeRedirectPath(requestedRedirect);

  if (isLoading) {
    return <AuthShell><p className="text-center text-sm text-muted-foreground">Restoring your session...</p></AuthShell>;
  }

  if(isAuthenticated) {
    return <Navigate to={redirectTo} replace />;
  }


  return <AuthShell><Outlet /></AuthShell>;
};

export default AuthLayout;
