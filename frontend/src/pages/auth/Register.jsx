import { useState } from "react";
import { useNavigate } from "react-router-dom";
import api from "../../api/client";

export default function Register() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const navigate = useNavigate();

  const handleRegister = async () => {
    try {
      // 1. Register the user
      const res = await api.post("/auth/register", {
        email,
        password,
      });

      // 2. Auto-verify the email for better UX
      if (res.data.verification_token) {
        await api.post(`/auth/verify-email?token=${res.data.verification_token}`);
      }

      alert("Registration successful! You can now log in.");
      navigate("/login", { replace: true });

    } catch (err) {
      console.error("REGISTER ERROR:", err.response?.data || err);
      alert(err.response?.data?.detail || "Registration failed ❌");
    }
  };

  return (
    <div style={{ textAlign: "center", marginTop: "100px" }}>
      <h1>Register</h1>

      <input
        placeholder="Email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        style={{ padding: "10px", margin: "10px" }}
      />

      <br />

      <input
        type="password"
        placeholder="Password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        style={{ padding: "10px", margin: "10px" }}
      />

      <br />

      <button
        onClick={handleRegister}
        style={{
          padding: "10px 20px",
          background: "blue",
          color: "white",
          border: "none",
          cursor: "pointer",
        }}
      >
        Register
      </button>

      <p style={{ marginTop: "15px" }}>
        Already have an account?{" "}
        <span
          onClick={() => navigate("/login")}
          style={{ color: "green", cursor: "pointer" }}
        >
          Login
        </span>
      </p>
    </div>
  );
}
