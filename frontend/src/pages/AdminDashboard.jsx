import { useEffect, useState } from "react";
import api from "../api/client";
import { Bar, BarChart, CartesianGrid, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Cell } from "recharts";

export default function AdminDashboard() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [stats, setStats] = useState(null);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      setError("");

      const res = await api.get("/admin/users");
      setUsers(res.data);
      
      const analyticsRes = await api.get("/analytics/admin");
      setStats(analyticsRes.data);
    } catch (err) {
      console.error("❌ Admin fetch error:", err.response?.data || err);
      if (err.response?.status === 403) {
        setError("Access denied (Admin only)");
      } else {
        setError("Failed to load users");
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const deleteUser = async (id) => {
    const confirmDelete = window.confirm("Delete this user?");
    if (!confirmDelete) return;

    try {
      await api.delete(`/admin/users/${id}`);
      alert("User deleted ✅");
      setUsers((prev) => prev.filter((u) => u.id !== id));
    } catch (err) {
      console.error("❌ Delete error:", err.response?.data || err);
      alert("Delete failed ❌");
    }
  };

  return (
    <div style={{ padding: "40px", fontFamily: "'Inter', sans-serif", background: "#f4f7fe", minHeight: "100vh" }}>
      <div style={{ marginBottom: "40px" }}>
        <h1 style={{ margin: 0, color: "#1b2559", fontSize: "32px", fontWeight: "700" }}>Admin Dashboard</h1>
        <p style={{ margin: "8px 0 0", color: "#a3aed0", fontSize: "16px" }}>Platform analytics and user management.</p>
      </div>

      {stats && (
        <>
          {/* KPI Cards */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "24px", marginBottom: "40px" }}>
            <Card title="Total Users" value={stats.total_users} icon="👥" color="#4318FF" />
            <Card title="Active Subscriptions" value={stats.active_subscriptions} icon="💎" color="#01B574" />
            <Card title="Free Plan Users" value={stats.free_users} icon="🆓" color="#f59e0b" />
            <Card title="Pro Plan Users" value={stats.pro_users} icon="🚀" color="#16a34a" />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "24px", marginBottom: "40px" }}>
            {/* Plan Distribution Chart */}
            <div style={{ background: "white", padding: "24px", borderRadius: "16px", boxShadow: "0 4px 20px rgba(0,0,0,0.03)" }}>
              <h3 style={{ margin: "0 0 24px", color: "#1b2559" }}>Plan Distribution</h3>
              <ResponsiveContainer width="100%" height={240}>
                <PieChart>
                  <Pie data={[
                      { name: "Free", value: stats.free_users }, 
                      { name: "Pro", value: stats.pro_users }
                    ]} 
                    dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={60} outerRadius={80} label
                  >
                    <Cell fill="#f59e0b" />
                    <Cell fill="#16a34a" />
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: "12px", border: "none", boxShadow: "0 4px 20px rgba(0,0,0,0.08)" }} />
                </PieChart>
              </ResponsiveContainer>
            </div>

            {/* Monthly Registrations Chart */}
            <div style={{ background: "white", padding: "24px", borderRadius: "16px", boxShadow: "0 4px 20px rgba(0,0,0,0.03)" }}>
              <h3 style={{ margin: "0 0 24px", color: "#1b2559" }}>Monthly Registrations</h3>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={stats.monthly_registrations}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e0e5f2" />
                  <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: "#a3aed0" }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fill: "#a3aed0" }} allowDecimals={false} />
                  <Tooltip cursor={{ fill: "#f4f7fe" }} contentStyle={{ borderRadius: "12px", border: "none", boxShadow: "0 4px 20px rgba(0,0,0,0.08)" }} />
                  <Bar dataKey="count" fill="#4318FF" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </>
      )}

      {/* ERROR */}
      {error && <div style={{ background: "#fee2e2", color: "#ef4444", padding: "16px", borderRadius: "8px", marginBottom: "20px" }}>{error}</div>}

      {/* USER MANAGEMENT SECTION */}
      <div style={{ background: "white", padding: "24px", borderRadius: "16px", boxShadow: "0 4px 20px rgba(0,0,0,0.03)" }}>
        <h3 style={{ margin: "0 0 24px", color: "#1b2559" }}>User Management</h3>
        
        {loading && <p style={{ color: "#a3aed0" }}>Loading users...</p>}
        {!loading && users.length === 0 && !error && <p style={{ color: "#a3aed0" }}>No users found</p>}

        {!loading && users.length > 0 && (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", textAlign: "left" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid #e0e5f2" }}>
                  <th style={{ padding: "16px", color: "#a3aed0", fontWeight: "500" }}>ID</th>
                  <th style={{ padding: "16px", color: "#a3aed0", fontWeight: "500" }}>Email</th>
                  <th style={{ padding: "16px", color: "#a3aed0", fontWeight: "500" }}>Plan</th>
                  <th style={{ padding: "16px", color: "#a3aed0", fontWeight: "500" }}>Status</th>
                  <th style={{ padding: "16px", color: "#a3aed0", fontWeight: "500" }}>Stripe Customer ID</th>
                  <th style={{ padding: "16px", color: "#a3aed0", fontWeight: "500" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} style={{ borderBottom: "1px solid #e0e5f2" }}>
                    <td style={{ padding: "16px", color: "#1b2559" }}>{u.id}</td>
                    <td style={{ padding: "16px", color: "#1b2559", fontWeight: "500" }}>{u.email}</td>
                    <td style={{ padding: "16px", color: u.plan === "pro" ? "#16a34a" : "#f59e0b", fontWeight: "bold", textTransform: "uppercase" }}>
                      {u.plan || "free"}
                    </td>
                    <td style={{ padding: "16px", color: "#1b2559" }}>{u.subscription_status}</td>
                    <td style={{ padding: "16px", color: "#a3aed0", fontSize: "14px" }}>{u.stripe_customer_id || "N/A"}</td>
                    <td style={{ padding: "16px" }}>
                      <button
                        onClick={() => deleteUser(u.id)}
                        style={{
                          background: "#fee2e2",
                          color: "#ef4444",
                          border: "none",
                          padding: "8px 16px",
                          borderRadius: "8px",
                          cursor: "pointer",
                          fontWeight: "500"
                        }}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// Reusable KPI Card Component
function Card({ title, value, icon, color }) {
  return (
    <div style={{ 
      background: "white", 
      padding: "24px", 
      borderRadius: "16px", 
      display: "flex", 
      alignItems: "center", 
      gap: "20px",
      boxShadow: "0 4px 20px rgba(0,0,0,0.03)"
    }}>
      <div style={{ 
        width: "56px", height: "56px", borderRadius: "50%", 
        background: `${color}15`, color: color,
        display: "flex", alignItems: "center", justifyContent: "center", fontSize: "24px"
      }}>
        {icon}
      </div>
      <div>
        <div style={{ color: "#a3aed0", fontSize: "14px", fontWeight: "500", marginBottom: "4px" }}>{title}</div>
        <div style={{ color: "#1b2559", fontSize: "28px", fontWeight: "700" }}>{value}</div>
      </div>
    </div>
  );
}