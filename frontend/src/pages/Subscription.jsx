import { useEffect, useRef } from "react";
import { useAuth } from "../auth/AuthContext";
import api from "../api/client";

export default function Subscription() {
  const { plan, refreshUser } = useAuth();
  const intervalRef = useRef(null);

  useEffect(() => {
    const checkPlan = async () => {
      await refreshUser();
    };

    // ✅ Run once immediately
    checkPlan();

    // ✅ Start polling ONLY if not pro
    if (plan !== "pro") {
      intervalRef.current = setInterval(async () => {
        await refreshUser();
      }, 2000);
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [plan, refreshUser]);

  const handleUpgrade = async () => {
    try {
      const res = await api.post("/subscriptions/create-checkout");
      window.location.href = res.data.checkout_url;
    } catch (err) {
      console.error("Upgrade error:", err);
    }
  };

  return (
    <div style={{ padding: "20px" }}>
      <h1>Subscription Plans</h1>

      <div style={{ display: "flex", gap: "20px" }}>
        {/* FREE PLAN */}
        <div style={card}>
          <h2>Free</h2>
          <p>✔ 3 Projects</p>
          <p>✔ Basic Features</p>

          {plan === "free" ? (
            <button disabled>Current Plan</button>
          ) : (
            <button>Downgrade</button>
          )}
        </div>

        {/* PRO PLAN */}
        <div style={card}>
          <h2>Pro 🚀</h2>
          <p>✔ above 3 Projects</p>
          <p>✔ Premium Features</p>

          {plan === "pro" ? (
            <button disabled>Active</button>
          ) : (
            <button onClick={handleUpgrade} style={upgradeBtn}>
              Upgrade
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// ✅ styles (correctly placed outside component)
const card = {
  border: "1px solid #ccc",
  padding: "20px",
  borderRadius: "10px",
  width: "200px",
};

const upgradeBtn = {
  background: "green",
  color: "white",
  padding: "8px",
  border: "none",
  cursor: "pointer",
};