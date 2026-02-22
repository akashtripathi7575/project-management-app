import { useMutation } from "@tanstack/react-query";
import type { SignUpFormData } from "@/routes/auth/sign-up";
import type { User } from "@/types";
import { postData } from "@/lib/fetch-util";

export const useSignUpMutation = () => {
  return useMutation({
    mutationFn: (data: SignUpFormData) => {
      const { confirmPassword, ...rest } = data;
      return postData("/auth/register", rest);
    },
  });
};

export const useSignInMutation = () => {
  return useMutation({
    mutationFn: (data: { email: string; password: string }) =>
      postData<{ token: string; user: User }>(
        "/auth/login",
        data,
      ),
  });
};

export const useVerifyEmailMutation = () => {
  return useMutation({
    mutationFn: (token: string) => postData("/auth/verify-email", { token }),
  });
};

export const useForgotPasswordMutation = () => {
  return useMutation({
    mutationFn: (email: string) => postData("/auth/forgot-password", { email }),
  });
};

export const useResetPasswordMutation = () => {
  return useMutation({
    mutationFn: (data: { token: string; newPassword: string }) =>
      postData("/auth/reset-password", data),
  });
};