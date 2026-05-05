import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";

export default function ProjectDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  
  const [project, setProject] = useState(null);
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  
  // Edit mode
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const fetchProjectDetails = async () => {
      try {
        setLoading(true);
        const [projRes, actRes] = await Promise.all([
          api.get(`/projects/${id}`),
          api.get(`/projects/${id}/activities`)
        ]);
        
        setProject(projRes.data);
        setEditName(projRes.data.name);
        setActivities(actRes.data);
      } catch (err) {
        console.error("Fetch error:", err);
        setError("Failed to load project details.");
      } finally {
        setLoading(false);
      }
    };
    
    if (id) {
      fetchProjectDetails();
    }
  }, [id]);

  const handleUpdate = async () => {
    if (!editName.trim()) return;
    
    try {
      setSaving(true);
      const res = await api.put(`/projects/${id}`, { name: editName.trim() });
      setProject(res.data);
      setIsEditing(false);
      
      // Refresh activities
      const actRes = await api.get(`/projects/${id}/activities`);
      setActivities(actRes.data);
      
    } catch (err) {
      alert("Failed to update project");
      console.error(err);
    } finally {
      setSaving(false);
    }
  };
  
  // Format data for chart
  // Group activities by date
  const chartDataMap = activities.reduce((acc, curr) => {
    const date = new Date(curr.timestamp).toLocaleDateString();
    if (!acc[date]) {
      acc[date] = { date, count: 0 };
    }
    acc[date].count += 1;
    return acc;
  }, {});
  
  // Sort by date correctly and keep only last 10 days
  const chartData = Object.values(chartDataMap)
    .sort((a, b) => new Date(a.date) - new Date(b.date))
    .slice(-10);

  if (loading) return <div style={{ padding: "50px" }}>Loading...</div>;
  if (error) return <div style={{ padding: "50px", color: "red" }}>{error}</div>;
  if (!project) return <div style={{ padding: "50px" }}>Project not found.</div>;

  return (
    <div style={{ padding: "50px", background: "#f9f9f9", minHeight: "100vh", fontFamily: "sans-serif" }}>
      <button 
        onClick={() => navigate("/app/projects")} 
        style={{ marginBottom: "20px", padding: "8px 16px", cursor: "pointer", background: "white", border: "1px solid #ddd", borderRadius: "4px" }}
      >
        ← Back to Projects
      </button>

      <div style={{ background: "white", padding: "30px", borderRadius: "8px", border: "1px solid #ddd", marginBottom: "30px" }}>
        {isEditing ? (
          <div style={{ display: "flex", gap: "10px", alignItems: "center" }}>
            <input 
              value={editName} 
              onChange={(e) => setEditName(e.target.value)}
              style={{ fontSize: "24px", padding: "8px", borderRadius: "4px", border: "1px solid #ccc" }}
            />
            <button 
              onClick={handleUpdate} 
              disabled={saving}
              style={{ background: "#52c41a", color: "white", border: "none", padding: "10px 20px", borderRadius: "4px", cursor: "pointer" }}
            >
              {saving ? "Saving..." : "Save"}
            </button>
            <button 
              onClick={() => { setIsEditing(false); setEditName(project.name); }}
              style={{ background: "#ff4d4f", color: "white", border: "none", padding: "10px 20px", borderRadius: "4px", cursor: "pointer" }}
            >
              Cancel
            </button>
          </div>
        ) : (
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h1 style={{ margin: 0 }}>{project.name}</h1>
            <button 
              onClick={() => setIsEditing(true)}
              style={{ background: "#1890ff", color: "white", border: "none", padding: "8px 16px", borderRadius: "4px", cursor: "pointer" }}
            >
              Edit Project
            </button>
          </div>
        )}
        
        <p style={{ color: "#666", marginTop: "10px" }}>
          Created: {new Date(project.created_at).toLocaleDateString()}
        </p>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px" }}>
        
        {/* Activity Timeline */}
        <div style={{ background: "white", padding: "20px", borderRadius: "8px", border: "1px solid #ddd" }}>
          <h2 style={{ marginTop: 0, marginBottom: "20px", borderBottom: "1px solid #eee", paddingBottom: "10px" }}>Activity Timeline</h2>
          {activities.length === 0 ? (
            <p style={{ color: "gray" }}>No activities found.</p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "15px", maxHeight: "400px", overflowY: "auto" }}>
              {activities.map(act => (
                <div key={act.id} style={{ display: "flex", gap: "15px", alignItems: "flex-start" }}>
                  <div style={{ 
                    width: "12px", height: "12px", borderRadius: "50%", 
                    background: act.action === "created" ? "#52c41a" : act.action === "updated" ? "#1890ff" : "#ff4d4f",
                    marginTop: "5px", flexShrink: 0
                  }} />
                  <div>
                    <strong style={{ textTransform: "capitalize" }}>{act.action}</strong>
                    <div style={{ fontSize: "12px", color: "#888", marginTop: "4px" }}>
                      {new Date(act.timestamp).toLocaleString()} by User {act.user_id}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Activity Chart */}
        <div style={{ background: "white", padding: "20px", borderRadius: "8px", border: "1px solid #ddd" }}>
          <h2 style={{ marginTop: 0, marginBottom: "20px", borderBottom: "1px solid #eee", paddingBottom: "10px" }}>Activity Overview</h2>
          {chartData.length > 0 ? (
            <div style={{ height: 300, width: "100%" }}>
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                  <CartesianGrid stroke="#eee" strokeDasharray="5 5" />
                  <XAxis dataKey="date" />
                  <YAxis allowDecimals={false} />
                  <Tooltip />
                  <Line type="monotone" dataKey="count" stroke="#1890ff" strokeWidth={3} activeDot={{ r: 8 }} name="Activities" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          ) : (
             <p style={{ color: "gray" }}>Not enough data for chart.</p>
          )}
        </div>
      </div>
    </div>
  );
}
