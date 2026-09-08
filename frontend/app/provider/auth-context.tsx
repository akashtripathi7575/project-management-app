import { useQueryClient } from "@tanstack/react-query";
import type { User } from "@/types";
import type { FC, ReactNode } from "react";
import { createContext, useContext, useCallback, useEffect, useState } from "react";
import { fetchData, postData, getApiErrorMessage } from "@/lib/fetch-util";
import { toast } from "sonner";

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (token: string, user: User) => void;
  logout: () => void;
  updateUser: (user: User) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: FC<{ children: ReactNode }> = ({ children }) => {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sessionError, setSessionError] = useState<string | null>(null);

  // Restore session from localStorage on mount
  useEffect(() => {
    const restoreSession = async () => {
      const token = localStorage.getItem("token");
      if (!token) {
        setIsLoading(false);
        return;
      }

      try {
        const data = await fetchData<{ user: User }>("/user/profile");
        setUser(data.user);
      } catch (error) {
        if ((error as { response?: { status?: number } }).response?.status === 401) {
          localStorage.removeItem("token");
        } else {
          // A cold start/network failure does not invalidate the saved session.
          setSessionError(getApiErrorMessage(error, "The server is temporarily unavailable. Please try again."));
        }
      } finally {
        setIsLoading(false);
      }
    };

    restoreSession();
  }, []);

  // Listen for forced logout (401 from API interceptor)
  useEffect(() => {
    const handleForceLogout = () => {
      localStorage.removeItem("token");
      setUser(null);
      queryClient.clear();
    };

    window.addEventListener("Force-logout", handleForceLogout);
    const handleStorage = (event: StorageEvent) => {
      if (event.key === "token") { queryClient.clear(); window.location.reload(); }
    };
    window.addEventListener("storage", handleStorage);
    return () => { window.removeEventListener("Force-logout", handleForceLogout); window.removeEventListener("storage", handleStorage); };
  }, [queryClient]);

  const login = useCallback((token: string, userData: User) => {
    localStorage.setItem("token", token);
    setUser(userData);
  }, []);

  const logout = useCallback(async () => {
    try { await postData("/user/logout", {}); }
    catch (error) {
      if ((error as { response?: { status?: number } }).response?.status !== 401) toast.error("Signed out locally. Server session revocation failed; retry when connected or change your password.");
    }
    localStorage.removeItem("token");
    setUser(null);
    queryClient.clear();
  }, [queryClient]);

  const values: AuthContextType = {
    user,
    isAuthenticated: !!user,
    isLoading,
    login,
    logout,
    updateUser: setUser,
  };

  if (sessionError) return <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
    <p role="alert">{sessionError}</p>
    <button className="rounded-md border px-4 py-2" onClick={() => window.location.reload()}>Retry connection</button>
  </main>;

  return (
    <AuthContext.Provider value={values}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
