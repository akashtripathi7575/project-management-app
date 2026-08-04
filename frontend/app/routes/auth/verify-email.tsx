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
        <Card className="w-full gap-5 border-0 bg-transparent shadow-none sm:border sm:bg-card sm:shadow-lg">
          <CardHeader>
            <CardTitle className="text-3xl font-bold tracking-tight">Invalid link</CardTitle>
            <CardDescription className="leading-6">
              No verification token found. Please use the link from your email.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link to="/sign-in">
              <Button className="h-11 w-full bg-blue-600 hover:bg-blue-700">Go to sign in</Button>
            </Link>
          </CardContent>
        </Card>
    );
  }

  return (
      <Card className="w-full gap-5 border-0 bg-transparent shadow-none sm:border sm:bg-card sm:shadow-lg">
        <CardHeader>
          <CardTitle className="text-3xl font-bold tracking-tight">
            {isPending ? "Verifying..." : isSuccess ? "Email Verified!" : isError ? "Verification Failed" : "Verifying..."}
          </CardTitle>
          <CardDescription className="leading-6">
            {isPending && "Please wait while we verify your email address."}
            {isSuccess && "Your email has been verified successfully. You can now sign in."}
            {isError && errorMessage}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isSuccess && (
            <Link to="/sign-in">
              <Button className="h-11 w-full bg-blue-600 hover:bg-blue-700">Sign in</Button>
            </Link>
          )}
          {isError && (
            <Link to="/sign-up">
              <Button className="h-11 w-full" variant="outline">
                Sign Up Again
              </Button>
            </Link>
          )}
        </CardContent>
      </Card>
  );
};

export default VerifyEmail;
