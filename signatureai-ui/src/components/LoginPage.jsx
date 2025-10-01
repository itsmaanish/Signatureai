import React, { useState } from "react";
import { useAuth } from "../contexts/AuthContext";
import "./LoginPage.css";

const LoginPage = () => {
  const { loginWithKeycloak } = useAuth();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSignIn = async () => {
    setIsLoading(true);
    setError("");

    try {
      await loginWithKeycloak();
    } catch (err) {
      setError("Authentication failed. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-card">
        <div className="login-content">
          <div className="login-header">
            <img src="/Accure_logo.webp" alt="Accure" className="login-logo" />
            <div className="version">v2.1.0</div>
            <h1 className="welcome-title">Welcome</h1>
            <p className="welcome-subtitle">
              Sign in with your organization account
            </p>
          </div>

          <div className="login-form">
            {error && <div className="error-message">{error}</div>}

            <button
              onClick={handleSignIn}
              disabled={isLoading}
              className="sso-button"
            >
              {isLoading
                ? "Signing In..."
                : "Sign in with Accure Single Sign-On"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
