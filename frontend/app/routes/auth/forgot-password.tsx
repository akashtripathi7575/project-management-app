import { ForgotPasswordSchema } from "@/lib/schema";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Link } from "react-router";
import { useForgotPasswordMutation } from "@/hooks/use-auth";
import { toast } from "sonner";
import { useState } from "react";

type ForgotPasswordFormData = z.infer<typeof ForgotPasswordSchema>;

const ForgotPassword = () => {
  const [isSubmitted, setIsSubmitted] = useState(false);

  const form = useForm<ForgotPasswordFormData>({
    resolver: zodResolver(ForgotPasswordSchema),
    defaultValues: {
      email: "",
    },
  });

  const { mutate, isPending } = useForgotPasswordMutation();

  const handleOnSubmit = (values: ForgotPasswordFormData) => {
    mutate(values.email, {
      onSuccess: () => {
        setIsSubmitted(true);
      },
      onError: (error: any) => {
        const errorMessage = error?.response?.data?.message || "An error occurred. Please try again.";
        toast.error(errorMessage);
      },
    });
  };

  if (isSubmitted) {
    return (
        <Card className="w-full gap-5 border-0 bg-transparent shadow-none">
          <CardHeader className="px-0">
            <CardTitle className="text-3xl font-bold tracking-tight">Check your email</CardTitle>
            <CardDescription className="leading-6">
              If an account with that email exists, we've sent a password reset link. Please check your inbox and spam folder.
            </CardDescription>
          </CardHeader>
          <CardContent className="px-0">
            <Button className="h-11 w-full" variant="outline" onClick={() => setIsSubmitted(false)}>
              Try another email
            </Button>
            <CardFooter className="flex items-center justify-center mt-5">
              <p className="text-sm text-muted-foreground">
                <Link className="font-medium text-blue-600 hover:underline" to="/sign-in">Back to sign in</Link>
              </p>
            </CardFooter>
          </CardContent>
        </Card>
    );
  }

  return (
      <Card className="w-full gap-5 border-0 bg-transparent shadow-none">
        <CardHeader className="px-0">
          <CardTitle className="text-3xl font-bold tracking-tight">Forgot password?</CardTitle>
          <CardDescription className="leading-6">
            Enter your email and we'll send you a reset link
          </CardDescription>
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
              <Button type="submit" className="h-11 w-full bg-blue-600 hover:bg-blue-700" disabled={isPending}>
                {isPending ? "Sending..." : "Send Reset Link"}
              </Button>
            </form>
          </Form>

          <CardFooter className="flex items-center justify-center mt-5">
            <p className="text-sm text-muted-foreground">
              Remember your password? <Link className="font-medium text-blue-600 hover:underline" to="/sign-in">Sign in</Link>
            </p>
          </CardFooter>
        </CardContent>
      </Card>
  );
};

export default ForgotPassword;
