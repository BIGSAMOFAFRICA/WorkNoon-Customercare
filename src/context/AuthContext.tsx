import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { authApi } from '../services/authApi';
import type { AuthUser, LoginInput, RegisterInput } from '../types/auth';

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  loginCustomer: (input: LoginInput) => Promise<AuthUser>;
  registerCustomer: (input: RegisterInput) => Promise<AuthUser>;
  loginAdmin: (input: LoginInput) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshSession = useCallback(async () => {
    try {
      const { user: sessionUser } = await authApi.getSession();
      setUser(sessionUser);
    } catch {
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  const loginCustomer = async (input: LoginInput): Promise<AuthUser> => {
    const { user: loggedIn } = await authApi.loginCustomer(input);
    setUser(loggedIn);
    return loggedIn;
  };

  const registerCustomer = async (input: RegisterInput): Promise<AuthUser> => {
    const { user: registered } = await authApi.registerCustomer(input);
    setUser(registered);
    return registered;
  };

  const loginAdmin = async (input: LoginInput): Promise<AuthUser> => {
    const { user: adminUser } = await authApi.loginAdmin(input);
    if (typeof window !== 'undefined' && !window.location.pathname.startsWith('/admin')) {
      window.history.replaceState({}, '', '/admin');
    }
    setUser(adminUser);
    return adminUser;
  };

  const logout = async (): Promise<void> => {
    try {
      await authApi.logout();
    } finally {
      setUser(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        loginCustomer,
        registerCustomer,
        loginAdmin,
        logout,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
