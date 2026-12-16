import { useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { useAdmin } from "./AdminContext";
import { IconBlog, IconDashboard, IconDoc, IconLogout, IconMegaphone, IconMenu, IconShield } from "./components/Icons";
import logo from "../assets/images/LogogramFullColor.png";

const NAV = [
  { group: "Overview", items: [{ to: "/admin-portal", end: true, label: "Dashboard", icon: <IconDashboard /> }] },
  {
    group: "Content",
    items: [
      { to: "/admin-portal/legal/terms-of-service", label: "Terms of Service", icon: <IconDoc /> },
      { to: "/admin-portal/legal/privacy-policy", label: "Privacy Policy", icon: <IconShield /> },
      { to: "/admin-portal/blog", label: "Blog", icon: <IconBlog /> },
    ],
  },
  {
    group: "Engagement",
    items: [{ to: "/admin-portal/announcements", label: "Announcements", icon: <IconMegaphone />, soon: true }],
  },
];

export default function AdminLayout() {
  const { admin, signOut } = useAdmin();
  const [open, setOpen] = useState(false);

  return (
    <div className={`ap-shell ${open ? "nav-open" : ""}`}>
      <aside className="ap-sidebar" aria-label="Admin navigation">
        <div className="ap-brand">
          <img src={logo} alt="" width="28" height="28" />
          <span>NEM AI</span>
          <em>Admin</em>
        </div>
        <nav>
          {NAV.map((section) => (
            <div className="ap-nav-group" key={section.group}>
              <p>{section.group}</p>
              {section.items.map((item) => (
                <NavLink key={item.to} to={item.to} end={item.end} className="ap-nav-link" onClick={() => setOpen(false)}>
                  {item.icon}
                  <span>{item.label}</span>
                  {item.soon && <small className="ap-soon">Soon</small>}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
        <div className="ap-account">
          <div className="ap-avatar" aria-hidden="true">{(admin?.email || "?").slice(0, 1).toUpperCase()}</div>
          <div className="ap-account-text">
            <strong title={admin?.email}>{admin?.email}</strong>
            <span>Administrator</span>
          </div>
          <button type="button" className="ap-icon-btn" onClick={signOut} aria-label="Sign out" title="Sign out">
            <IconLogout />
          </button>
        </div>
      </aside>
      <button type="button" className="ap-scrim" aria-label="Close navigation" onClick={() => setOpen(false)} tabIndex={open ? 0 : -1} />

      <div className="ap-main">
        <div className="ap-topbar">
          <button type="button" className="ap-icon-btn ap-menu-btn" aria-label="Open navigation" aria-expanded={open} onClick={() => setOpen(true)}>
            <IconMenu />
          </button>
          <span className="ap-topbar-title">NEM AI Admin</span>
          <a className="ap-topbar-link" href="/" target="_blank" rel="noopener noreferrer">View website</a>
        </div>
        <main className="ap-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
