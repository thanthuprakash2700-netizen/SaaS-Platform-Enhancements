import { useAuth } from "../auth/AuthContext";
import { useEffect, useState } from "react";
import api from "../api/client";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

export default function Dashboard() {
  const { plan } = useAuth();
  const [analytics, setAnalytics] = useState(null);

  const userPlan = plan || "free";

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        const res = await api.get("/analytics/user");
        setAnalytics(res.data);
      } catch (err) {
        setAnalytics(null);
      }
    };
    fetchAnalytics();
  }, []);

  // Format data for Recharts (grouping recent activity by date)
  let chartData = [];
  if (analytics?.recent_activity?.length > 0) {
    const dataMap = analytics.recent_activity.reduce((acc, curr) => {
      const date = new Date(curr.timestamp).toLocaleDateString();
      acc[date] = (acc[date] || 0) + 1;
      return acc;
    }, {});
    chartData = Object.entries(dataMap)
      .map(([date, count]) => ({ date, count }))
      .sort((a, b) => new Date(a.date) - new Date(b.date));
  }

  return (
    <div style={{ padding: "40px", fontFamily: "'Inter', sans-serif", background: "#f4f7fe", minHeight: "100vh" }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "40px" }}>
        <div>
          <h1 style={{ margin: 0, color: "#1b2559", fontSize: "32px", fontWeight: "700" }}>Dashboard</h1>
          <p style={{ margin: "8px 0 0", color: "#a3aed0", fontSize: "16px" }}>Welcome back! Here's your overview.</p>
        </div>
        <div style={{ 
          background: userPlan === "pro" ? "linear-gradient(135deg, #10b981 0%, #059669 100%)" : "linear-gradient(135deg, #f59e0b 0%, #d97706 100%)", 
          padding: "10px 24px", 
          borderRadius: "30px", 
          color: "white", 
          fontWeight: "bold",
          boxShadow: "0 4px 12px rgba(0,0,0,0.1)"
        }}>
          {userPlan.toUpperCase()} PLAN
        </div>
      </div>

      {analytics && (
        <>
          {/* KPI Cards */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: "24px", marginBottom: "40px" }}>
            <Card title="Total Projects" value={analytics.total_projects} icon="📂" color="#4318FF" />
            <Card title="Team Memberships" value={analytics.team_memberships} icon="👥" color="#01B574" />
            <Card title="Subscription Status" value={analytics.subscription_status} icon="⭐" color="#FFB547" isStatus />
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "24px" }}>
            {/* Chart Section */}
            <div style={{ background: "white", padding: "24px", borderRadius: "16px", boxShadow: "0 4px 20px rgba(0,0,0,0.03)" }}>
              <h3 style={{ margin: "0 0 24px", color: "#1b2559" }}>Activity Overview</h3>
              {chartData.length > 0 ? (
                <div style={{ height: "300px", width: "100%" }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={chartData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#4318FF" stopOpacity={0.8}/>
                          <stop offset="95%" stopColor="#4318FF" stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e0e5f2" />
                      <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fill: "#a3aed0" }} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fill: "#a3aed0" }} allowDecimals={false} />
                      <Tooltip 
                        contentStyle={{ borderRadius: "12px", border: "none", boxShadow: "0 4px 20px rgba(0,0,0,0.08)" }}
                      />
                      <Area type="monotone" dataKey="count" stroke="#4318FF" strokeWidth={3} fillOpacity={1} fill="url(#colorCount)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div style={{ height: "300px", display: "flex", alignItems: "center", justifyContent: "center", color: "#a3aed0" }}>
                  Not enough data to display chart.
                </div>
              )}
            </div>

            {/* Recent Activity Timeline */}
            <div style={{ background: "white", padding: "24px", borderRadius: "16px", boxShadow: "0 4px 20px rgba(0,0,0,0.03)" }}>
              <h3 style={{ margin: "0 0 24px", color: "#1b2559" }}>Recent Actions</h3>
              <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
                {analytics.recent_activity?.length > 0 ? (
                  analytics.recent_activity.slice(0, 5).map((a, idx) => (
                    <div key={idx} style={{ display: "flex", alignItems: "center", gap: "16px" }}>
                      <div style={{ 
                        width: "10px", height: "10px", borderRadius: "50%", 
                        background: a.action === "created" ? "#01B574" : a.action === "updated" ? "#4318FF" : "#EE5D50"
                      }} />
                      <div>
                        <div style={{ fontWeight: "600", color: "#1b2559", textTransform: "capitalize" }}>Project {a.action}</div>
                        <div style={{ fontSize: "12px", color: "#a3aed0" }}>Project ID: {a.project_id} • {new Date(a.timestamp).toLocaleDateString()}</div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div style={{ color: "#a3aed0" }}>No recent activity.</div>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// Reusable KPI Card Component
function Card({ title, value, icon, color, isStatus }) {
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
        <div style={{ 
          color: "#1b2559", fontSize: "24px", fontWeight: "700",
          textTransform: isStatus ? "capitalize" : "none"
        }}>
          {value}
        </div>
      </div>
    </div>
  );
}