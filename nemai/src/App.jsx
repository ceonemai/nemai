import { lazy, Suspense } from "react";
import { Routes, Route, useLocation } from "react-router-dom";
import { AnimatePresence, MotionConfig } from "framer-motion";
import Navbar from "./components/Navbar/Navbar";
import Footer from "./components/Footer/Footer";
import HomePage from "./components/Home/HomePage";
import HealthNotice from "./components/HealthNotice/HealthNotice";
import NumiPFP from "./components/NumiPFP/NumiPFP";
import PrivacyPolicies from "./components/Footer/PrivacyPolicies";
import TermsOfService from "./components/Footer/TermsOfService";
import BlogListPage from "./components/Blog/BlogListPage";
import BlogDetailPage from "./components/Blog/BlogDetailPage";
import PageTransition from "./components/motion/PageTransition";

// The admin portal (and its Privy sign-in) is a separate chunk, loaded only on /admin-portal.
const AdminPortal = lazy(() => import("./admin/AdminPortal"));

function App() {
  const location = useLocation();

  if (location.pathname === "/admin-portal" || location.pathname.startsWith("/admin-portal/")) {
    return (
      <Suspense fallback={null}>
        <Routes>
          <Route path="/admin-portal/*" element={<AdminPortal />} />
        </Routes>
      </Suspense>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <AnimatePresence
        mode="wait"
        initial={false}
        onExitComplete={() => {
          if (!location.hash) window.scrollTo({ top: 0, left: 0, behavior: "instant" });
        }}
      >
        <PageTransition key={location.pathname}>
          <Routes location={location}>
            <Route path="/" element={<><Navbar /><HomePage lang="en" /><Footer /></>} />
            <Route path="/th" element={<><Navbar /><HomePage lang="th" /><Footer /></>} />
            <Route path="/health-notice" element={<><Navbar /><HealthNotice lang="en" /><Footer /></>} />
            <Route path="/th/health-notice" element={<><Navbar /><HealthNotice lang="th" /><Footer /></>} />
            <Route path="/numipfp" element={<NumiPFP />} />
            <Route
              path="/privacy-policies"
              element={
                <>
                  <Navbar />
                  <PrivacyPolicies />
                  <Footer />
                </>
              }
            />
            <Route
              path="/terms-of-service"
              element={
                <>
                  <Navbar />
                  <TermsOfService />
                  <Footer />
                </>
              }
            />
            <Route
              path="/blog"
              element={
                <>
                  <Navbar />
                  <BlogListPage />
                  <Footer />
                </>
              }
            />
            <Route
              path="/blog/:id"
              element={
                <>
                  <Navbar />
                  <BlogDetailPage />
                  <Footer />
                </>
              }
            />
          </Routes>
        </PageTransition>
      </AnimatePresence>
    </MotionConfig>
  );
}

export default App;
