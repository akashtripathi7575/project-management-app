import { ResetPasswordSchema } from "@/lib/schema";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Link, useNavigate, useSearchParams } from "react-router";
import { useResetPasswordMutation } from "@/hooks/use-auth";
import { toast } from "sonner";
import { PasswordInput } from "@/components/auth/password-input";

type ResetPasswordFormData = z.infer<typeof ResetPasswordSchema>;

const ResetPassword = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");

  const form = useForm<ResetPasswordFormData>({
    resolver: zodResolver(ResetPasswordSchema),
    defaultValues: {
      newPassword: "",
      confirmPassword: "",
    },
  });

  const { mutate, isPending } = useResetPasswordMutation();

  const handleOnSubmit = (values: ResetPasswordFormData) => {
    if (!token) {
      toast.error("Missing reset token. Please use the link from your email.");
      return;
    }

    mutate(
      { token, newPassword: values.newPassword },
      {
        onSuccess: () => {
          toast.success("Password reset successfully! Please sign in.");
          navigate("/sign-in");
        },
        onError: (error: any) => {
          const errorMessage =
            error?.response?.data?.message || "An error occurred. Please try again.";
          toast.error(errorMessage);
        },
      },
    );
  };

  if (!token) {
    return (
        <Card className="w-full gap-5 border-0 bg-transparent shadow-none sm:border sm:bg-card sm:shadow-lg">
          <CardHeader>
            <CardTitle className="text-3xl font-bold tracking-tight">Invalid link</CardTitle>
            <CardDescription className="leading-6">
              This password reset link is invalid or has expired.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link to="/forgot-password">
              <Button className="h-11 w-full bg-blue-600 hover:bg-blue-700">Request a new reset link</Button>
            </Link>
          </CardContent>
        </Card>
    );
  }

  return (
      <Card className="w-full gap-5 border-0 bg-transparent shadow-none sm:border sm:bg-card sm:shadow-lg">
        <CardHeader>
          <CardTitle className="text-3xl font-bold tracking-tight">Reset your password</CardTitle>
          <CardDescription className="leading-6">
            Enter your new password below
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleOnSubmit)} className="space-y-5">
              <FormField
                control={form.control}
                name="newPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>New Password</FormLabel>
                    <FormControl>
                      <PasswordInput autoComplete="new-password" placeholder="At least 8 characters" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              <FormField
                control={form.control}
                name="confirmPassword"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Confirm Password</FormLabel>
                    <FormControl>
                      <PasswordInput autoComplete="new-password" placeholder="Repeat your password" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )} />
              <Button type="submit" className="h-11 w-full bg-blue-600 hover:bg-blue-700" disabled={isPending}>
                {isPending ? "Resetting..." : "Reset Password"}
              </Button>
            </form>
          </Form>

          <CardFooter className="flex items-center justify-center mt-5">
            <p className="text-sm text-muted-foreground">
              <Link className="font-medium text-blue-600 hover:underline" to="/sign-in">Back to sign in</Link>
            </p>
          </CardFooter>
        </CardContent>
      </Card>
  );
};

export default ResetPassword;
