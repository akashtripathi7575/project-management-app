import { useState } from "react";
import { getApiErrorMessage, postData } from "@/lib/fetch-util";
import { SignInSchema } from "@/lib/schema";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { CardHeader, Card, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Link, useNavigate, useSearchParams } from "react-router";
import { useSignInMutation } from "@/hooks/use-auth";
import { useAuth } from "@/provider/auth-context";
import { toast } from "sonner";
import { getSafeRedirectPath } from "@/lib/navigation";
import { PasswordInput } from "@/components/auth/password-input";

type SignInFormData = z.infer<typeof SignInSchema>;

const SignIn = () => {
  const [resending, setResending] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { login } = useAuth();
  const requestedRedirect = searchParams.get("redirect");
  const redirectTo = getSafeRedirectPath(requestedRedirect);
  const form = useForm<SignInFormData>({
    resolver: zodResolver(SignInSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const { mutate, isPending } = useSignInMutation();

  const handleOnSubmit = (values: SignInFormData) => {
    mutate(values, {
      onSuccess: (data) => {
        login(data.token, data.user);
        toast.success("Signed in successfully!");
        navigate(redirectTo, { replace: true });
      },
      onError: (error: any) => {
        const errorMessage = getApiErrorMessage(error, "An error occurred during sign in.");
        toast.error(errorMessage);
      },
    });
  };

  return (
      <Card className="w-full gap-5 border-0 bg-transparent shadow-none">
        <CardHeader className="px-0">
          <CardTitle className="text-3xl font-bold tracking-tight">
            Welcome back
          </CardTitle>
          <CardDescription className="leading-6">Sign in to continue to your workspace.</CardDescription>
        </CardHeader>
        <CardContent className="px-0">

          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleOnSubmit)} className="space-y-5">
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email Address</FormLabel>
                    <FormControl>
                      <Input className="h-11" type="email" autoComplete="email" placeholder="you@example.com" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              <FormField
                control={form.control}
                name="password"
                render={({ field }) => (
                  <FormItem>
                    <div className="flex items-center justify-between">
                      <FormLabel>Password</FormLabel>
                      <Link to="/forgot-password" className="text-sm font-medium text-blue-600 hover:underline">
                        Forgot password?
                      </Link>
                    </div>
                    <FormControl>
                      <PasswordInput autoComplete="current-password" placeholder="Enter your password" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              <Button type="submit" className="h-11 w-full bg-blue-600 hover:bg-blue-700" disabled={isPending}>
                {isPending ? "Signing in..." : "Sign In"}
              </Button>
            </form>
          </Form>
          {isPending && <p role="status" className="mt-3 text-sm text-muted-foreground">The free server may take up to two minutes to wake up.</p>}

          <Button className="mt-3 w-full" variant="ghost" disabled={resending} onClick={async () => {
            if (!await form.trigger("email")) return;
            setResending(true);
            try {
              const result = await postData<{ message: string }>("/auth/resend-verification", { email: form.getValues("email") });
              toast.success(result.message);
            } catch (error) { toast.error(getApiErrorMessage(error)); }
            finally { setResending(false); }
          }}>{resending ? "Sending..." : "Resend verification email"}</Button>
          <CardFooter className="mt-5 flex items-center justify-center px-0">
            <div className="flex items-center justify-center">
              <p className="text-sm text-muted-foreground">Don&apos;t have an account? <Link className="font-medium text-blue-600 hover:underline" to={`/sign-up?redirect=${encodeURIComponent(redirectTo)}`}>Sign up</Link></p>
            </div>
          </CardFooter>
        </CardContent>
      </Card>
  );
};

export default SignIn;
