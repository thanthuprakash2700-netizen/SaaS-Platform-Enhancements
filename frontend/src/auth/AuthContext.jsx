import { createContext, useContext, useEffect, useState, useMemo, useCallback } from "react";

export const AuthContext = createContext();

export default function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem("token"));
  const [refreshToken, setRefreshToken] = useState(() => localStorage.getItem("refresh_token"));
  const [plan, setPlan] = useState("free");
  const [role, setRole] = useState("user");
  const [loading, setLoading] = useState(true);

  const logout = useCallback(() => {
    localStorage.removeItem("token");
    localStorage.removeItem("refresh_token");
    setToken(null);
    setRefreshToken(null);
    setPlan("free");
    setRole("user");
  }, []);

  const fetchUser = useCallback(async (authToken) => {
    const currentToken = authToken || localStorage.getItem("token");

    if (!currentToken) {
      setPlan("free");
      setLoading(false);
      return;
    }

    try {
      const res = await fetch("http://localhost:8000/auth/me", {
        headers: {
          Authorization: `Bearer ${currentToken}`,
        },
      });

      if (res.status === 401) {
        logout();
        return;
      }

      if (!res.ok) throw new Error("Auth failed");

      const data = await res.json();

      setPlan((prev) => (prev !== data.plan ? data.plan : prev));
      setRole(data.role || "user");

    } catch (err) {
      console.error("User fetch error:", err);
      setPlan("free");
    } finally {
      setLoading(false);
    }
  }, [logout]); // ✅ added logout

  useEffect(() => {
    if (token) {
      fetchUser(token);
    } else {
      setPlan("free");
      setLoading(false);
    }
  }, [token, fetchUser]);

  const login = (newToken, newRefreshToken) => {
    localStorage.setItem("token", newToken);
    if (newRefreshToken) {
      localStorage.setItem("refresh_token", newRefreshToken);
      setRefreshToken(newRefreshToken);
    }
    setToken(newToken);
  };

  const refreshUser = async () => {
    await fetchUser();
    setTimeout(() => {
      fetchUser();
    }, 2000);
  };

  const contextValue = useMemo(() => ({
    token,
    refreshToken,
    login,
    logout,
    plan,
    role,
    setPlan,
    loading,
    refreshUser,
  }), [token, refreshToken, plan, role, loading, login, logout]);

  return (
    <AuthContext.Provider value={contextValue}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);