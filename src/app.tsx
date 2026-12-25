import React from "react";

import { BrowserRouter, Link, Navigate, Route, Routes, Outlet } from "react-router-dom";

import { appPath, features } from "./brojs";
import Navbar from "./features/navbar";
import AboutDream from "./pages/aboutDream/aboutDream";
import Dashboard from "./pages/dashboard";
import FormDreams from "./pages/dreamform";
import Habits from "./pages/habits";
import Landing from "./pages/landing/LandingPage";
import LoginPage from "./pages/login/LoginPage";
import { NotFound } from "./pages/NotFound.styles";
import ProfilePage from "./pages/profile/ProfilePage";
import RegisterPage from "./pages/registration/RegisterPage";
import { getAccessToken } from "./services/tokenStorage";

const PrivateRoutes = () => (getAccessToken() ? <Outlet /> : <Navigate to="/login" replace />);

const MainLayout = () => (
  <>
    <Navbar />
    <Outlet />
  </>
);

const BlankLayout = () => (
  <>
    <Outlet />
  </>
);

export const App = () => {
  return (
    <BrowserRouter basename={appPath}>
      <Routes>
        <Route element={<MainLayout />}>
          <Route path="/" element={<Landing />} />
          <Route element={<PrivateRoutes />}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route
              path="/habits"
              element={features.habits ? <Habits /> : <Navigate to="/dashboard" replace />}
            />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/dreamform" element={<FormDreams />} />
            <Route path="/aboutDream/:id" element={<AboutDream />} />
          </Route>
        </Route>

        <Route element={<BlankLayout />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/registration" element={<RegisterPage />} />
          <Route
            path="*"
            element={
              <NotFound>
                <h1>404 — Страница не найдена</h1>
                <Link to="/" replace>
                  На главную
                </Link>
              </NotFound>
            }
          />
        </Route>
      </Routes>
    </BrowserRouter>
  );
};

export default App;
