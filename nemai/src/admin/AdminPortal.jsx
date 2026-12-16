import { useEffect, useRef, useState } from "react";
import { PrivyProvider, usePrivy } from "@privy-io/react-auth";
import { Navigate, Route, Routes } from "react-router-dom";
import { createAdminApi } from "./api/adminApi";
import { AdminContext } from "./AdminContext";
import AdminLayout from "./AdminLayout";
import { ToastProvider } from "./components/Toasts";
import { Button, Spinner } from "./components/ui";
import DashboardPage from "./pages/DashboardPage";
import LegalPage from "./pages/LegalPage";
import BlogListPage from "./pages/BlogListPage";
import BlogEditorPage from "./pages/BlogEditorPage";
import AnnouncementsPage from "./pages/AnnouncementsPage";
import logo from "../assets/images/LogogramFullColor.png";
import "./admin.css";

const PRIVY_APP_ID = import.meta.env.VITE_PRIVY_APP_ID?.trim();

function useNoIndex() {
  useEffect(() => {
    const meta = document.createElement("meta");
    meta.name = "robots";
    meta.content = "noindex, nofollow";
    document.head.appendChild(meta);
    const previousTitle = document.title;
    document.title = "Admin Portal | NEM AI";
    return () => {
      meta.remove();
      document.title = previousTitle;
    };
  }, []);
}

function AuthScreen({ children }) {
  return (
    <div className="ap-auth">
      <div className="ap-auth-card">
        <div className="ap-auth-brand">
          <img src={logo} alt="" width="40" height="40" />
          <span>NEM AI <em>Admin</em></span>
        </div>
        {children}
      </div>
    </div>
  );
}

// Signed in with Privy -> ask customer-service whether this account is an admin.
// The server answers 403 for anyone off the allowlist; nothing here grants access by itself.
function AdminGate() {
  const { ready, authenticated, login, logout, getAccessToken, user } = usePrivy();
  // One API client for the session. A new token getter from Privy is swapped in
  // rather than rebuilding the client, so the access check doesn't run again.
  const [api] = useState(() => createAdminApi(getAccessToken));
  useEffect(() => {
    api.setTokenGetter(getAccessToken);
  }, [api, getAccessToken]);
  const [result, setResult] = useState({ key: null });
  const [attempt, setAttempt] = useState(0);
  const userId = user?.id;
  const checkKey = `${userId}:${attempt}`;

  useEffect(() => {
    if (!ready || !authenticated) return undefined;
    const controller = new AbortController();
    const key = checkKey;
    // Don't leave "Checking access" spinning if the token or the server never answers.
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
      setResult({ key, state: "error", message: "Checking your access took too long. Try again." });
    }, ACCESS_CHECK_TIMEOUT_MS);
    api
      .me(controller.signal)
      .then((admin) => setResult({ key, state: "allowed", admin }))
      .catch((error) => {
        if (error?.name === "AbortError" || timedOut) return;
        if (error.status === 403) setResult({ key, state: "denied" });
        else if (error.status === 401) setResult({ key, state: "expired" });
        else setResult({ key, state: "error", message: error.message });
      })
      .finally(() => clearTimeout(timer));
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [ready, authenticated, api, checkKey]);

  // "Sign in with another account" opens Privy only once the sign-out has
  // fully landed; opening it mid-logout can leave Privy's modal spinning.
  const loginAfterSignOut = useRef(false);
  useEffect(() => {
    if (loginAfterSignOut.current && ready && !authenticated) {
      loginAfterSignOut.current = false;
      login();
    }
  }, [ready, authenticated, login]);

  // A result only counts for the account and attempt it was fetched for.
  const check = result.key === checkKey ? result : { state: "checking" };

  const signOut = async () => {
    try {
      await logout();
    } catch (error) {
      console.error("Admin sign-out failed", error);
    } finally {
      setResult({ key: null });
    }
  };

  // Used from the "no access" and "expired" screens: sign out, then open the
  // Privy sign-in (see the effect above) so something visibly happens.
  const switchAccount = async () => {
    loginAfterSignOut.current = true;
    await signOut();
  };

  const email = user?.email?.address || user?.google?.email || "";

  if (!ready) {
    return <SignInLoading />;
  }

  if (!authenticated) {
    return (
      <AuthScreen>
        <h1>Sign in to the Admin Portal</h1>
        <p>Use the email or Google account that has NEM AI admin access.</p>
        <Button variant="primary" size="lg" onClick={login} className="ap-auth-action">Sign in</Button>
      </AuthScreen>
    );
  }

  if (check.state === "allowed") {
    return (
      <AdminContext.Provider value={{ api, admin: check.admin, signOut }}>
        <ToastProvider>
          <Routes>
            <Route element={<AdminLayout />}>
              <Route index element={<DashboardPage />} />
              <Route path="legal/:slug" element={<LegalPage />} />
              <Route path="blog" element={<BlogListPage />} />
              <Route path="blog/:id" element={<BlogEditorPage />} />
              <Route path="announcements" element={<AnnouncementsPage />} />
              <Route path="*" element={<Navigate to="/admin-portal" replace />} />
            </Route>
          </Routes>
        </ToastProvider>
      </AdminContext.Provider>
    );
  }

  if (check.state === "denied") {
    return (
      <AuthScreen>
        <h1>No admin access</h1>
        <p>
          {email ? <><strong>{email}</strong> isn&apos;t</> : "This account isn't"} on the NEM AI admin list. Sign in with an
          admin account, or ask an existing admin to add you.
        </p>
        <Button variant="primary" onClick={switchAccount} className="ap-auth-action">Sign in with another account</Button>
        <a className="ap-auth-link" href="/">Back to nemai.io</a>
      </AuthScreen>
    );
  }

  if (check.state === "expired") {
    return (
      <AuthScreen>
        <h1>Your session has expired</h1>
        <p>Sign in again to continue.</p>
        <Button variant="primary" onClick={switchAccount} className="ap-auth-action">Sign in again</Button>
      </AuthScreen>
    );
  }

  if (check.state === "error") {
    return (
      <AuthScreen>
        <h1>Can&apos;t check your access</h1>
        <p>{check.message}</p>
        <div className="ap-auth-row">
          <Button variant="primary" onClick={() => setAttempt((n) => n + 1)}>Try again</Button>
          <Button onClick={signOut}>Sign out</Button>
        </div>
      </AuthScreen>
    );
  }

  return <AuthScreen><Spinner label="Checking access" /></AuthScreen>;
}

// Privy sometimes never finishes loading its app config (its request times out),
// which would leave a spinner forever. After a while, offer a reload instead.
const SIGN_IN_TIMEOUT_MS = 10000;
const ACCESS_CHECK_TIMEOUT_MS = 20000;

function SignInLoading() {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SIGN_IN_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, []);

  if (!slow) return <AuthScreen><Spinner label="Loading" /></AuthScreen>;
  return (
    <AuthScreen>
      <h1>Sign-in is taking too long</h1>
      <p>We couldn&apos;t reach the sign-in service. Check your connection and reload the page.</p>
      <Button variant="primary" onClick={() => window.location.reload()} className="ap-auth-action">Reload</Button>
    </AuthScreen>
  );
}

export default function AdminPortal() {
  useNoIndex();

  if (!PRIVY_APP_ID) {
    return (
      <AuthScreen>
        <h1>Admin sign-in isn&apos;t configured</h1>
        <p>Set <code>VITE_PRIVY_APP_ID</code> for this deployment (the same Privy app as app.nemai.io).</p>
      </AuthScreen>
    );
  }

  return (
    <PrivyProvider
      appId={PRIVY_APP_ID}
      config={{
        loginMethodsAndOrder: { primary: ["google", "email"] },
        appearance: { theme: "light", accentColor: "#2187AA", logo, showWalletLoginFirst: false },
      }}
    >
      <AdminGate />
    </PrivyProvider>
  );
}
