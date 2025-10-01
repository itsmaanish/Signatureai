import React, { createContext, useContext, useState, useEffect } from "react";
import { API_BASE_URL } from "../services/api";

const AuthContext = createContext();

// Keycloak configuration (env-driven with dynamic redirect URI)
const ENV = import.meta.env || {};
const IS_DEV = !!import.meta.env?.DEV;
const DEFAULT_REDIRECT =
  typeof window !== "undefined"
    ? window.location.origin
    : "http://localhost:5174";

const KEYCLOAK_CONFIG = {
  clientId: ENV.VITE_KEYCLOAK_CLIENT_ID || "mvsign-client",
  clientSecret:
    ENV.VITE_KEYCLOAK_CLIENT_SECRET || "brUnYGC1q9sOG4NzaXucwYPSYUUict1s",
  realm: ENV.VITE_KEYCLOAK_REALM || "MomentumRealm",
  baseUrl: ENV.VITE_KEYCLOAK_BASE_URL || "https://momentum.accure.ai:9449",
  redirectUri: ENV.VITE_REDIRECT_URI || DEFAULT_REDIRECT,
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  // Check authentication status on app load
  useEffect(() => {
    checkAuthStatus();
    handleAuthCallback();
  }, []);

  const checkAuthStatus = async () => {
    try {
      // Check if we have a token in localStorage
      const token = localStorage.getItem("keycloak_token");
      if (token) {
        // Verify token with backend
        const response = await fetch(`${API_BASE_URL}/auth/status`, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
          },
          credentials: "include",
        });

        const data = await response.json();

        if (data.status === "success" && data.authenticated) {
          setUser(data.user);
          setIsAuthenticated(true);
        } else {
          localStorage.removeItem("keycloak_token");
          setUser(null);
          setIsAuthenticated(false);
        }
      } else {
        setIsAuthenticated(false);
        setUser(null);
      }
    } catch (error) {
      // Be resilient: network/temporary errors should not tear down the UI
      console.error("Auth check failed (non-fatal):", error);
      // Do NOT flip the UI to logged-out state on transient failures
      // Keep current auth state and just stop the loading spinner
    } finally {
      setIsLoading(false);
    }
  };

  const verifyToken = async (token) => {
    try {
      const response = await fetch(
        `${KEYCLOAK_CONFIG.baseUrl}/realms/${KEYCLOAK_CONFIG.realm}/protocol/openid-connect/userinfo`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );
      return response.ok;
    } catch (error) {
      console.error("Token verification failed:", error);
      return false;
    }
  };

  const handleAuthCallback = async () => {
    const urlParams = new URLSearchParams(window.location.search);

    // Guard: avoid double-processing the same code (React StrictMode, refreshes)
    const code = urlParams.get("code");
    const alreadyHandledCode = sessionStorage.getItem("auth_code_handled");
    if (code && alreadyHandledCode === code) {
      // Clean URL and bail
      window.history.replaceState({}, document.title, window.location.pathname);
      return;
    }

    if (code) {
      sessionStorage.setItem("auth_code_handled", code);
      await exchangeCodeForToken(code);
      // Clean URL after attempt (success or failure)
      window.history.replaceState({}, document.title, window.location.pathname);
      return;
    }
  };

  const exchangeCodeForToken = async (code) => {
    try {
      // Move token exchange to backend to avoid CORS/PKCE/redirect_uri mismatches
      const response = await fetch(`${API_BASE_URL}/auth/exchange`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          code,
          redirect_uri: KEYCLOAK_CONFIG.redirectUri,
        }),
      });

      const data = await response.json();
      if (response.ok && data.status === "success" && data.access_token) {
        localStorage.setItem("keycloak_token", data.access_token);
        setUser({ token: data.access_token });
        setIsAuthenticated(true);

        // Clean up URL
        window.history.replaceState(
          {},
          document.title,
          window.location.pathname
        );
      } else {
        console.error("Token exchange failed", data);
      }
    } catch (error) {
      console.error("Token exchange error:", error);
    }
  };

  const loginWithKeycloak = () => {
    // Use existing Keycloak redirect URI from .env
    const authUrl = `${KEYCLOAK_CONFIG.baseUrl}/realms/${KEYCLOAK_CONFIG.realm}/protocol/openid-connect/auth`;
    const params = new URLSearchParams({
      client_id: KEYCLOAK_CONFIG.clientId,
      redirect_uri: KEYCLOAK_CONFIG.redirectUri,
      response_type: "code",
      scope: "openid profile email",
    });
    window.location.href = `${authUrl}?${params.toString()}`;
  };

  const logout = async () => {
    try {
      // Clear local storage
      localStorage.removeItem("keycloak_token");

      // Optionally redirect to Keycloak logout
      const logoutUrl = `${KEYCLOAK_CONFIG.baseUrl}/realms/${KEYCLOAK_CONFIG.realm}/protocol/openid-connect/logout`;
      const params = new URLSearchParams({
        client_id: KEYCLOAK_CONFIG.clientId,
        post_logout_redirect_uri: window.location.origin,
      });

      setUser(null);
      setIsAuthenticated(false);

      // Redirect to Keycloak logout
      window.location.href = `${logoutUrl}?${params.toString()}`;
    } catch (error) {
      console.error("Logout error:", error);
      setUser(null);
      setIsAuthenticated(false);
    }
  };

  const value = {
    user,
    isAuthenticated,
    isLoading,
    loginWithKeycloak,
    logout,
    checkAuthStatus,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export default AuthContext;
