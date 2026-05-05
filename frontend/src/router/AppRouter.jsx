import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";

import Login from "../pages/auth/Login";
import Register from "../pages/auth/Register";
import Dashboard from "../pages/Dashboard";
import Projects from "../pages/Projects";
import Subscription from "../pages/Subscription";
import Success from "../pages/Success";
import AdminDashboard from "../pages/AdminDashboard"; // 🔥 ADD THIS
import Teams from "../pages/Teams";
import Notifications from "../pages/Notifications";

import ProjectDetails from "../pages/ProjectDetails"; // 🔥 ADD THIS

import ProtectedRoute from "../components/ProtectedRoute";
import AppLayout from "../layouts/AppLayout";

export default function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        {/* default */}
        <Route path="/" element={<Navigate to="/login" />} />

        {/* public */}
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />

        {/* success */}
        <Route path="/success" element={<Success />} />

        {/* protected app */}
        <Route
          path="/app"
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="projects" element={<Projects />} />
          <Route path="projects/:id" element={<ProjectDetails />} />
          <Route path="subscription" element={<Subscription />} />
          <Route path="teams" element={<Teams />} />
          <Route path="notifications" element={<Notifications />} />

          {/* 🔥 ADD ADMIN HERE */}
          <Route path="admin" element={<AdminDashboard />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}