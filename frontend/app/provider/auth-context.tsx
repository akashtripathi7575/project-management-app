import type { User } from "@/types";
import type { FC, ReactNode } from "react";
import { createContext, useContext, useCallback, useEffect, useState } from "react";
import { fetchData } from "@/lib/fetch-util";

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (token: string, user: User) => void;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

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
      } catch {
        // Token invalid or expired — clear it
        localStorage.removeItem("token");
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
    };

    window.addEventListener("Force-logout", handleForceLogout);
    return () => window.removeEventListener("Force-logout", handleForceLogout);
  }, []);

  const login = useCallback((token: string, userData: User) => {
    localStorage.setItem("token", token);
    setUser(userData);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem("token");
    setUser(null);
  }, []);

  const values: AuthContextType = {
    user,
    isAuthenticated: !!user,
    isLoading,
    login,
    logout,
  };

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
