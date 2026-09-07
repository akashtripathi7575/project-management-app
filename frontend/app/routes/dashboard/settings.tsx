import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/auth/password-input";
import { fetchData, updateData, postData, getApiErrorMessage } from "@/lib/fetch-util";
import { useAuth } from "@/provider/auth-context";
import type { User } from "@/types";

export default function SettingsPage() {
  const query = useQuery({ queryKey: ["account-profile"], queryFn: () => fetchData<{ user: User }>("/user/profile") });
  if (query.isPending) return <p role="status">Loading account settings...</p>;
  if (query.isError) return <div role="alert">Could not load your account. <Button variant="outline" onClick={() => query.refetch()}>Try again</Button></div>;
  return <AccountForms key={query.data.user.id} user={query.data.user} />;
}

function AccountForms({ user }: { user: User }) {
  const { updateUser, logout } = useAuth();
  const [name, setName] = useState(user.name);
  const [savedName, setSavedName] = useState(user.name);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const profile = useMutation({
    mutationFn: () => updateData<{ user: User }>("/user/profile", { name: name.trim() }),
    onSuccess: ({ user: next }) => { updateUser(next); setName(next.name); setSavedName(next.name); toast.success("Profile updated."); },
    onError: (error) => toast.error(getApiErrorMessage(error, "Could not update profile.")),
  });
  const password = useMutation({
    mutationFn: () => postData("/user/change-password", { currentPassword, newPassword }),
    onSuccess: () => { toast.success("Password changed. Please sign in again."); logout(); },
    onError: (error) => toast.error(getApiErrorMessage(error, "Could not change password.")),
  });
  return <div className="mx-auto max-w-3xl space-y-6">
    <div><h1 className="text-2xl font-bold">Account settings</h1><p className="mt-1 text-muted-foreground">Manage your profile and password.</p></div>
    <Card><CardHeader><CardTitle>Profile</CardTitle><CardDescription>Your information across FlowDesk workspaces.</CardDescription></CardHeader><CardContent>
      <form className="space-y-5" onSubmit={(event) => { event.preventDefault(); if (name.trim().length < 2) return toast.error("Name must be at least 2 characters."); profile.mutate(); }}>
        <div className="space-y-2"><Label htmlFor="profile-name">Name</Label><Input id="profile-name" autoComplete="name" required minLength={2} maxLength={50} value={name} onChange={(event) => setName(event.target.value)} /></div>
        <div className="space-y-2"><Label htmlFor="profile-email">Email</Label><Input id="profile-email" type="email" value={user.email} readOnly aria-describedby="email-note" /><p id="email-note" className="text-sm text-muted-foreground">Email changes are unavailable until a secure verification flow is supported. {user.isEmailVerified ? "Your email is verified." : "Your email is not yet verified. Request a verification email from the sign-in page."}</p></div>
        <Button disabled={profile.isPending || password.isPending || name.trim() === savedName} type="submit">{profile.isPending ? "Saving..." : "Save profile"}</Button>
      </form>
    </CardContent></Card>
    <Card><CardHeader><CardTitle>Change password</CardTitle><CardDescription>Changing your password signs you out on all devices.</CardDescription></CardHeader><CardContent>
      <form className="space-y-5" onSubmit={(event) => {
        event.preventDefault();
        if (newPassword !== confirmPassword) return toast.error("Passwords do not match.");
        if (newPassword === currentPassword) return toast.error("Choose a different password.");
        if (new TextEncoder().encode(newPassword).length > 72) return toast.error("Password must be at most 72 UTF-8 bytes.");
        password.mutate();
      }}>
        <div className="space-y-2"><Label htmlFor="current-password">Current password</Label><PasswordInput id="current-password" required autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} /></div>
        <div className="space-y-2"><Label htmlFor="new-password">New password</Label><PasswordInput id="new-password" required minLength={8} maxLength={64} autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} /><p className="text-sm text-muted-foreground">Use 8–64 characters.</p></div>
        <div className="space-y-2"><Label htmlFor="confirm-password">Confirm new password</Label><PasswordInput id="confirm-password" required minLength={8} maxLength={64} autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} /></div>
        <Button type="submit" disabled={password.isPending || profile.isPending}>{password.isPending ? "Changing..." : "Change password"}</Button>
      </form>
    </CardContent></Card>
  </div>;
}
