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
      <div className="min-h-screen flex flex-col items-center justify-center bg-muted/40 p-4">
        <Card className="max-w-md w-full shadow-xl">
          <CardHeader className="text-center mb-5">
            <CardTitle className="text-2xl font-bold">Invalid Link</CardTitle>
            <CardDescription className="text-sm text-muted-foreground">
              No verification token found. Please use the link from your email.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link to="/sign-in">
              <Button className="w-full">Go to Sign In</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-muted/40 p-4">
      <Card className="max-w-md w-full shadow-xl">
        <CardHeader className="text-center mb-5">
          <CardTitle className="text-2xl font-bold">
            {isPending ? "Verifying..." : isSuccess ? "Email Verified!" : isError ? "Verification Failed" : "Verifying..."}
          </CardTitle>
          <CardDescription className="text-sm text-muted-foreground">
            {isPending && "Please wait while we verify your email address."}
            {isSuccess && "Your email has been verified successfully. You can now sign in."}
            {isError && errorMessage}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isSuccess && (
            <Link to="/sign-in">
              <Button className="w-full">Sign In</Button>
            </Link>
          )}
          {isError && (
            <Link to="/sign-up">
              <Button className="w-full" variant="outline">
                Sign Up Again
              </Button>
            </Link>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default VerifyEmail;