import { Navigate, Outlet, useSearchParams } from "react-router";
import { useAuth } from "@/provider/auth-context";
import { getSafeRedirectPath } from "@/lib/navigation";

const AuthLayout = () => {
  const { isAuthenticated, isLoading } = useAuth();
  const [searchParams] = useSearchParams();
  const requestedRedirect = searchParams.get("redirect");
  const redirectTo = getSafeRedirectPath(requestedRedirect);

  if (isLoading) {
    return <div>Loading...</div>;
  }

  if(isAuthenticated) {
    return <Navigate to={redirectTo} replace />;
  }


  return <Outlet />;
};

export default AuthLayout;
