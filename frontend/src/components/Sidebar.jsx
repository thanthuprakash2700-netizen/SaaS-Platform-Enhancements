import { Link, useLocation } from "react-router-dom";
import { useAuth } from "../auth/AuthContext"; // 🔥 ADD THIS

export default function Sidebar() {
  const location = useLocation();
  const { role } = useAuth();
  
  // 🔥 OPTIONAL: show admin only for admin users later
  const isAdmin = role === "admin";

  const linkStyle = (path) => ({
    color: location.pathname === path ? "#4CAF50" : "white",
    textDecoration: "none",
    fontWeight: location.pathname === path ? "bold" : "normal",
  });

  return (
    <div
      style={{
        width: "200px",
        height: "100vh",
        backgroundColor: "#111",
        color: "white",
        padding: "20px",
      }}
    >
      <h3>SaaS</h3>

      <ul style={{ listStyle: "none", padding: 0 }}>
        <li style={{ margin: "15px 0" }}>
          <Link to="/app/dashboard" style={linkStyle("/app/dashboard")}>
            Dashboard
          </Link>
        </li>

        <li style={{ margin: "15px 0" }}>
          <Link to="/app/projects" style={linkStyle("/app/projects")}>
            Projects
          </Link>
        </li>

        <li style={{ margin: "15px 0" }}>
          <Link to="/app/subscription" style={linkStyle("/app/subscription")}>
            Subscription
          </Link>
        </li>
        <li style={{ margin: "15px 0" }}>
          <Link to="/app/teams" style={linkStyle("/app/teams")}>
            Teams
          </Link>
        </li>
        <li style={{ margin: "15px 0" }}>
          <Link to="/app/notifications" style={linkStyle("/app/notifications")}>
            Notifications
          </Link>
        </li>

        {/* 🔥 ADMIN MENU (NEW) */}
        {isAdmin && (
          <li style={{ margin: "15px 0" }}>
            <Link to="/app/admin" style={linkStyle("/app/admin")}>
              Admin
            </Link>
          </li>
        )}
      </ul>
    </div>
  );
}