import { SignUpSchema } from "@/lib/schema";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { CardHeader, Card,  CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Link, useNavigate, useSearchParams } from "react-router";
import { useSignUpMutation } from "@/hooks/use-auth";
import { toast } from "sonner";
import { getSafeRedirectPath } from "@/lib/navigation";
import { PasswordInput } from "@/components/auth/password-input";

 export type SignUpFormData = z.infer<typeof SignUpSchema>;

const SignUp = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestedRedirect = searchParams.get("redirect");
  const redirectTo = getSafeRedirectPath(requestedRedirect);
  const form = useForm<SignUpFormData>({
    resolver: zodResolver(SignUpSchema),
      defaultValues: {
        name: "",
        email: "",
        password: "",
        confirmPassword: "",
      },
  });

  const { mutate, isPending } = useSignUpMutation();

  const handleOnSubmit = (values: SignUpFormData) => {
    mutate(values, {
      onSuccess: () => {
        toast.success("Account created! Please check your email to verify your account.");

        form.reset();
        navigate(`/sign-in?redirect=${encodeURIComponent(redirectTo)}`, {
          replace: true,
        });
      },
      onError: (error: any) => {
        const errorMessage = error?.response?.data?.message || "An error occurred during sign up.";
        toast.error(errorMessage);
      },
    });
  };

  return (
      <Card className="w-full gap-3 border-0 bg-transparent shadow-none">
        <CardHeader className="px-0">
          <CardTitle className="text-2xl font-bold tracking-tight sm:text-3xl">
            Create an account
          </CardTitle>
          <CardDescription className="leading-6">Create your account and start organizing work.</CardDescription>
        </CardHeader>
        <CardContent className="px-0">

          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleOnSubmit)} className="space-y-3">
              <FormField
                control={form.control}
                name="name"
                render={({field}) => (
                  <FormItem>
                    <FormLabel>Full Name</FormLabel>
                    <FormControl>
                      <Input className="h-10" type="text" autoComplete="name" placeholder="John Doe" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}/>
              <FormField
                control={form.control}
                name="email"
                render={({field}) => (
                  <FormItem>
                    <FormLabel>Email Address</FormLabel>
                    <FormControl>
                      <Input className="h-10" type="email" autoComplete="email" placeholder="you@example.com" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}/>
                <FormField
                control={form.control}
                name="password"
                render={({field}) => (
                  <FormItem>
                    <FormLabel>Password</FormLabel>
                    <FormControl>
                      <PasswordInput className="h-10" autoComplete="new-password" placeholder="At least 8 characters" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}/>
                <FormField
                control={form.control}
                name="confirmPassword"
                render={({field}) => (
                  <FormItem>
                    <FormLabel>Confirm Password</FormLabel>
                    <FormControl>
                      <PasswordInput className="h-10" autoComplete="new-password" placeholder="Repeat your password" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}/>
                <Button type="submit" className="h-10 w-full bg-blue-600 hover:bg-blue-700" disabled={isPending}>{isPending ? "Creating account..." : "Sign Up"}</Button>
              </form>
          </Form>

          <CardFooter className="mt-3 flex items-center justify-center px-0">
            <div className="flex items-center justify-center">
            <p className="text-sm text-muted-foreground">Already have an account? <Link className="font-medium text-blue-600 hover:underline" to={`/sign-in?redirect=${encodeURIComponent(redirectTo)}`}>Sign in</Link></p>
            </div>
          </CardFooter>
        </CardContent>
      </Card>
  )
};

export default SignUp;
