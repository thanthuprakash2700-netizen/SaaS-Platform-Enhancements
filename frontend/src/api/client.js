import axios from "axios";

const api = axios.create({
  baseURL: "http://localhost:8000",
  headers: {
    "Content-Type": "application/json",
  },
});

// 🔥 Attach token automatically
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token");

    if (token && token !== "undefined" && token !== "null") {
      config.headers.Authorization = `Bearer ${token}`;
    }

    // ✅ DEBUG (safe)
    console.log(
      "API REQUEST:",
      config.method?.toUpperCase(),
      config.url,
      "TOKEN:",
      token ? "YES" : "NO"
    );

    return config;
  },
  (error) => Promise.reject(error)
);

// 🔥 Handle errors globally
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      console.warn("❌ Unauthorized - token missing or expired");
    }

    console.error("API ERROR:", error.response?.data || error.message);
    return Promise.reject(error);
  }
);

export default api;