import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../api/client";
import { useAuth } from "../auth/AuthContext";

// Configuration for plan limits
const PLAN_LIMITS = {
  free: 3,
  pro: 1000,
};

export default function Projects() {
  const [projects, setProjects] = useState([]);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const navigate = useNavigate();

  // ✅ FIX: destructure properly
  const { plan, refreshUser } = useAuth();

  // 🔥 Refresh user when page loads
  useEffect(() => {
    if (refreshUser) {
      refreshUser();
    }
  }, [refreshUser]);

  // Normalize plan
  const userPlan = (plan || "free").toLowerCase();
  const currentLimit = PLAN_LIMITS[userPlan] || 3;
  const isOverLimit = projects.length >= currentLimit;

  const fetchProjects = async () => {
    try {
      setLoading(true);
      const res = await api.get("/projects/");
      setProjects(Array.isArray(res.data) ? res.data : []);
    } catch (err) {
      console.error("Fetch error:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProjects();
  }, []);

  const createProject = async () => {
    if (isOverLimit) {
      alert(`Limit reached (${currentLimit} projects). Please upgrade to Pro.`);
      return;
    }

    if (!name.trim()) {
      alert("Please enter a project name.");
      return;
    }

    try {
      setCreating(true);
      const res = await api.post("/projects/", { name: name.trim() });

      const newProj = res.data.project || res.data;
      setProjects((prev) => [...prev, newProj]);
      setName("");
    } catch (err) {
      const errorMsg = err.response?.data?.detail || "Error adding project";
      console.error("Post Error:", err.response?.data || err);
      alert(errorMsg);
    } finally {
      setCreating(false);
    }
  };

  const deleteProject = async (projectId) => {
    if (!window.confirm("Are you sure you want to delete this project?")) return;

    try {
      await api.delete(`/projects/${projectId}`);
      setProjects((prev) => prev.filter((p) => p.id !== projectId));
    } catch (err) {
      console.error("Delete Error:", err);
      alert("Could not delete project");
    }
  };

  return (
    <div style={{ padding: "50px", background: "#f9f9f9", minHeight: "100vh", fontFamily: "sans-serif" }}>
      <h1>Projects Page</h1>

      <p>
        Current Plan:{" "}
        <strong style={{ color: userPlan === "pro" ? "green" : "orange" }}>
          {userPlan.toUpperCase()}
        </strong>
      </p>

      <p>
        Usage: <strong>{projects.length}</strong> /{" "}
        {currentLimit === 1000 ? "∞" : currentLimit}
      </p>

      <div
        style={{
          border: isOverLimit ? "2px solid #ff4d4f" : "2px solid #1890ff",
          padding: "20px",
          marginBottom: "20px",
          borderRadius: "8px",
          backgroundColor: "white",
        }}
      >
        <input
          type="text"
          placeholder={isOverLimit ? "Limit reached!" : "New project name..."}
          value={name}
          onChange={(e) => setName(e.target.value)}
          disabled={isOverLimit || creating}
          style={{
            padding: "10px",
            width: "250px",
            borderRadius: "4px",
            border: "1px solid #ccc",
            backgroundColor: isOverLimit ? "#f5f5f5" : "white",
          }}
        />

        <button
          onClick={createProject}
          disabled={creating || isOverLimit}
          style={{
            padding: "10px 20px",
            backgroundColor: isOverLimit ? "#bfbfbf" : "#52c41a",
            color: "white",
            border: "none",
            borderRadius: "4px",
            cursor: isOverLimit ? "not-allowed" : "pointer",
            marginLeft: "10px",
            fontWeight: "bold",
          }}
        >
          {creating ? "Adding..." : "Add Project"}
        </button>

        {isOverLimit && userPlan === "free" && (
          <div style={{ color: "#ff4d4f", fontSize: "14px", marginTop: "12px", fontWeight: "500" }}>
            ⚠️ Free limit reached. Please upgrade to Pro for more projects.
          </div>
        )}
      </div>

      <hr style={{ border: "0", borderTop: "1px solid #ddd", margin: "20px 0" }} />

      {loading ? (
        <p>Loading projects...</p>
      ) : (
        <ul style={{ listStyle: "none", padding: 0 }}>
          {projects.length === 0 && <p>No projects yet. Create your first one!</p>}
          {projects.map((p) => (
            <li
              key={p.id}
              style={{
                padding: "15px",
                borderBottom: "1px solid #eee",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                maxWidth: "450px",
                background: "white",
                marginBottom: "5px",
                borderRadius: "4px",
              }}
            >
              <span style={{ fontWeight: "500" }}>{p.name}</span>
              <div>
                <button
                  onClick={() => navigate(`/app/projects/${p.id}`)}
                  style={{
                    color: "#1890ff",
                    background: "none",
                    border: "1px solid #1890ff",
                    padding: "4px 8px",
                    borderRadius: "4px",
                    cursor: "pointer",
                    fontSize: "12px",
                    marginRight: "8px",
                  }}
                >
                  View
                </button>
                <button
                  onClick={() => deleteProject(p.id)}
                  style={{
                    color: "#ff4d4f",
                    background: "none",
                    border: "1px solid #ff4d4f",
                    padding: "4px 8px",
                    borderRadius: "4px",
                    cursor: "pointer",
                    fontSize: "12px",
                  }}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}