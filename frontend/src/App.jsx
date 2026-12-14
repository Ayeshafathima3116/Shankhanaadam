import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  ADMIN_IDLE_TIMEOUT_MS,
  adminLogoutApi,
  adminPingSessionApi,
  clearAdminSession,
  getAdminLastActivity,
  getAdminToken,
  isAdminSessionExpired,
  touchAdminActivity,
} from './services/api';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ScrollToTop from './components/ScrollToTop';
import ScrollToTopButton from './components/ScrollToTopButton';
import HomePage from './pages/HomePage';
import AboutPage from './pages/AboutPage';
import EventDetailsPage from './pages/EventDetailsPage';
import CertificatePage from './pages/CertificatePage';
import RegistrationPage from './pages/RegistrationPage';
import GuidelinesPage from './pages/GuidelinesPage';
import GalleryPage from './pages/GalleryPage';
import ContactPage from './pages/ContactPage';
import VerifyCertificatePage from './pages/VerifyCertificatePage';
import ParticipantPortalPage from './pages/ParticipantPortalPage';
import AdminLoginPage from './pages/AdminLoginPage';
import AdminDashboardPage from './pages/AdminDashboardPage';
import AttendancePortalPage from './pages/AttendancePortalPage';

function AdminIdleSessionMonitor() {
  return null;
}

export default function App() {
  const { t, i18n } = useTranslation();

  useEffect(() => {
    const title = t('home.pageTitle');
    if (title) {
      document.title = title;
    }
  }, [i18n.language, t]);

  return (
    <BrowserRouter>
      <AdminIdleSessionMonitor />
      <ScrollToTop />
      <div className="flex min-h-screen flex-col overflow-x-clip bg-ivory-50 text-navy-950">
        <Navbar />
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/event-details" element={<EventDetailsPage />} />
            <Route path="/certificate" element={<CertificatePage />} />
            <Route path="/schedule" element={<Navigate to="/event-details#schedule" replace />} />
            <Route path="/register" element={<RegistrationPage />} />
            <Route path="/guidelines" element={<GuidelinesPage />} />
            <Route path="/gallery" element={<GalleryPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="/verify-certificate" element={<VerifyCertificatePage />} />
            <Route path="/verify-certificate/:code" element={<VerifyCertificatePage />} />
            <Route path="/participant-portal" element={<ParticipantPortalPage />} />
            <Route path="/admin/login" element={<AdminLoginPage />} />
            <Route path="/admin" element={<AdminDashboardPage />} />
            <Route path="/attendance" element={<AttendancePortalPage />} />
            <Route path="*" element={<HomePage />} />
          </Routes>
        </main>
        <Footer />
        <ScrollToTopButton />
      </div>
    </BrowserRouter>
  );
}
