import React, { createContext, useContext, useState, useEffect } from "react";
import API from "../services/api";

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const stored = localStorage.getItem("trust_user");
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  });

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const checkAuth = async () => {
      const token = localStorage.getItem("trust_access_token");
      if (!token) {
        setLoading(false);
        return;
      }
      try {
        const { data } = await API.get("/auth/me");
        if (data.success && data.user) {
          setUser(data.user);
          localStorage.setItem("trust_user", JSON.stringify(data.user));
        }
      } catch (err) {
        console.error("Auth verify failed:", err);
      } finally {
        setLoading(false);
      }
    };
    checkAuth();
  }, []);

  const login = async ({ username, password, otp }) => {
    const { data } = await API.post("/auth/login", { username, password, otp });

    if (data.require2FA) {
      return { require2FA: true, tempToken: data.tempToken, message: data.message };
    }

    if (data.success) {
      localStorage.setItem("trust_access_token", data.accessToken);
      localStorage.setItem("trust_refresh_token", data.refreshToken);
      localStorage.setItem("trust_user", JSON.stringify(data.user));
      setUser(data.user);
      return { success: true, user: data.user };
    }

    return { success: false, message: data.message };
  };

  const verify2FALogin = async ({ tempToken, otp }) => {
    const { data } = await API.post("/auth/verify-2fa", { tempToken, otp });
    if (data.success) {
      localStorage.setItem("trust_access_token", data.accessToken);
      localStorage.setItem("trust_refresh_token", data.refreshToken);
      localStorage.setItem("trust_user", JSON.stringify(data.user));
      setUser(data.user);
      return { success: true, user: data.user };
    }
    return { success: false, message: data.message };
  };

  const logout = async () => {
    try {
      const refreshToken = localStorage.getItem("trust_refresh_token");
      await API.post("/auth/logout", { refreshToken });
    } catch (err) {
      console.warn("Logout error:", err);
    } finally {
      localStorage.removeItem("trust_access_token");
      localStorage.removeItem("trust_refresh_token");
      localStorage.removeItem("trust_user");
      setUser(null);
      window.location.href = "/login";
    }
  };

  const updateUser = (updated) => {
    setUser((prev) => {
      const next = { ...prev, ...updated };
      localStorage.setItem("trust_user", JSON.stringify(next));
      return next;
    });
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        role: user?.role || "guest",
        isAdmin: user?.role === "admin",
        isAuthenticated: !!user,
        loading,
        login,
        verify2FALogin,
        logout,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);

