import { useEffect, useState } from "react";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Link, useSearchParams } from "react-router";
import { useVerifyEmailMutation } from "@/hooks/use-auth";

const VerifyEmail = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const { mutate, isPending, isSuccess, isError, error } = useVerifyEmailMutation();
  const [hasAttempted, setHasAttempted] = useState(false);

  useEffect(() => {
    if (token && !hasAttempted) {
      setHasAttempted(true);
      mutate(token);
    }
  }, [token, hasAttempted, mutate]);

  const errorMessage =
    (error as any)?.response?.data?.message || "Verification failed. The link may be invalid or expired.";

  if (!token) {
    return (
        <Card className="w-full gap-5 border-0 bg-transparent shadow-none">
          <CardHeader className="px-0">
            <CardTitle className="text-3xl font-bold tracking-tight">Invalid link</CardTitle>
            <CardDescription className="leading-6">
              No verification token found. Please use the link from your email.
            </CardDescription>
          </CardHeader>
          <CardContent className="px-0">
            <Button asChild className="h-11 w-full bg-blue-600 hover:bg-blue-700">
              <Link to="/sign-in">Go to sign in</Link>
            </Button>
          </CardContent>
        </Card>
    );
  }

  return (
      <Card className="w-full gap-5 border-0 bg-transparent shadow-none">
        <CardHeader className="px-0">
          <CardTitle className="text-3xl font-bold tracking-tight">
            {isPending ? "Verifying..." : isSuccess ? "Email Verified!" : isError ? "Verification Failed" : "Verifying..."}
          </CardTitle>
          <CardDescription className="leading-6">
            {isPending && "Please wait while we verify your email address."}
            {isSuccess && "Your email has been verified successfully. You can now sign in."}
            {isError && errorMessage}
          </CardDescription>
        </CardHeader>
        <CardContent className="px-0">
          {isSuccess && (
            <Button asChild className="h-11 w-full bg-blue-600 hover:bg-blue-700">
              <Link to="/sign-in">Sign in</Link>
            </Button>
          )}
          {isError && (
            <Button asChild className="h-11 w-full" variant="outline">
              <Link to="/sign-up">
                Sign Up Again
              </Link>
            </Button>
          )}
        </CardContent>
      </Card>
  );
};

export default VerifyEmail;
