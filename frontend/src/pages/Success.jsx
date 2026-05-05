import { useEffect } from "react";
import { useAuth } from "../auth/AuthContext";
import { useNavigate } from "react-router-dom";
import api from "../api/client";

export default function Success() {
  const { refreshUser } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const run = async () => {
      // ✅ Force a sync with Stripe to handle missing local webhooks
      try {
        await api.post("/subscriptions/sync");
      } catch (err) {
        console.error("Sync failed", err);
      }

      // ✅ Refresh user (plan update)
      await refreshUser();

      // ✅ Wait a bit for webhook update
      setTimeout(() => {
        navigate("/app/dashboard"); // or /app/projects
      }, 1500);
    };

    run();
  }, []);

  return (
    <div style={{ padding: "20px" }}>
      <h2>Updating your plan...</h2>
    </div>
  );
}