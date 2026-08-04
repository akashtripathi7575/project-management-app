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
    <div className="min-h-screen flex flex-col items-center justify-center bg-muted/40 p-4">
      <Card className="max-w-md w-full shadow-xl">
        <CardHeader className="text-center mb-5">
          <CardTitle className="2-xl font-bold">
            Create an account 
          </CardTitle>
          <CardDescription className="text-sm text-muted-foreground">Sign up to create your account</CardDescription>
        </CardHeader>
        <CardContent> 

          <Form {...form}>
            <form onSubmit={form.handleSubmit(handleOnSubmit)} className="space-y-6">
              <FormField
                control={form.control}
                name="name"
                render={({field}) => (
                  <FormItem>
                    <FormLabel>Full Name</FormLabel>
                    <FormControl>
                      <Input type="text" placeholder="John Doe" {...field} />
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
                      <Input type="email" placeholder="you@example.com" {...field} />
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
                      <Input type="password" placeholder="••••••••" {...field} />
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
                      <Input type="password" placeholder="••••••••" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}/>
                <Button type="submit" className="w-full" disabled={isPending}>{isPending ? "Creating account..." : "Sign Up"}</Button>
              </form>
          </Form>

          <CardFooter className="felx items-center justify-center mt-5">
            <div className="flex items-center justify-center">
            <p className="text-sm text-muted-foreground">Already have an account? <Link to={`/sign-in?redirect=${encodeURIComponent(redirectTo)}`}>Sign in</Link></p>
            </div>
          </CardFooter>
        </CardContent>
      </Card>
    </div>
  )
};

export default SignUp;
