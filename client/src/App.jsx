import { Routes, Route } from 'react-router-dom';
import HomePage from './pages/public/HomePage.jsx';
import FloorMapPage from './pages/public/FloorMapPage.jsx';
import FlatDetailsPage from './pages/public/FlatDetailsPage.jsx';
import AdminDashboardPage from './pages/admin/AdminDashboardPage.jsx';
import RouteManifestSync from './components/pwa/RouteManifestSync.jsx';
import AdminReturnBar from './components/admin/AdminReturnBar.jsx';
import { useScrollReveal } from './lib/useScrollReveal.js';

export default function App() {
  useScrollReveal();

  return (
    <>
      <RouteManifestSync />
      <AdminReturnBar />
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/floor/:floorNumber" element={<FloorMapPage />} />
        <Route path="/flat/:flatId" element={<FlatDetailsPage />} />
        <Route path="/admin/*" element={<AdminDashboardPage />} />
      </Routes>
    </>
  );
}
