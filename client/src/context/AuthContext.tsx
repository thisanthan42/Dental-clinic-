import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';

interface AuthState {
  isAuthenticated: boolean;
  email: string | null;
  isLoading: boolean;
}

interface AuthContextValue extends AuthState {
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshAuth: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<AuthState>({
    isAuthenticated: false,
    email: null,
    isLoading: true,
  });

  const refreshAuth = useCallback(async () => {
    try {
      const response = await fetch('/api/auth/me', {
        method: 'GET',
        credentials: 'include',
      });

      if (!response.ok) {
        setAuth({ isAuthenticated: false, email: null, isLoading: false });
        return;
      }

      const data = (await response.json()) as {
        authenticated?: boolean;
        email?: string;
      };

      if (data.authenticated && data.email) {
        setAuth({
          isAuthenticated: true,
          email: data.email,
          isLoading: false,
        });
      } else {
        setAuth({ isAuthenticated: false, email: null, isLoading: false });
      }
    } catch {
      setAuth({ isAuthenticated: false, email: null, isLoading: false });
    }
  }, []);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth]);

  const login = useCallback(async (email: string, password: string) => {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email, password }),
    });

    const data = (await response.json().catch(() => ({}))) as {
      authenticated?: boolean;
      email?: string;
      error?: string;
    };

    if (!response.ok || !data.authenticated || !data.email) {
      throw new Error(data.error || 'Invalid email or password.');
    }

    setAuth({
      isAuthenticated: true,
      email: data.email,
      isLoading: false,
    });
  }, []);

  const logout = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
      });
    } finally {
      setAuth({
        isAuthenticated: false,
        email: null,
        isLoading: false,
      });
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        ...auth,
        login,
        logout,
        refreshAuth,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useManagerAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useManagerAuth must be used within an AuthProvider.');
  }
  return ctx;
}
