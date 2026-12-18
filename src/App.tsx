import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import Home from './pages/Home';
import WhoWeAre from './pages/WhoWeAre';
import OurBusiness from './pages/OurBusiness';
import OurContent from './pages/OurContent';
import Contact from './pages/Contact';
import NewsDetail from './pages/NewsDetail';
import NotFound from './pages/NotFound';
import Careers from './pages/Careers';
import JobDetail from './pages/JobDetail';
import { NEWS_BASE, PATHS } from './pageMeta';

// The dashboard is loaded only when someone opens /admin, so visitors never download it.
const AdminApp = lazy(() => import('./admin/AdminApp'));

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/admin/*"
          element={
            <Suspense fallback={null}>
              <AdminApp />
            </Suspense>
          }
        />
        <Route element={<Layout />}>
          <Route path={PATHS.home} element={<Home />} />
          <Route path={PATHS.who} element={<WhoWeAre />} />
          <Route path={PATHS.business} element={<OurBusiness />} />
          <Route path={PATHS.content} element={<OurContent />} />
          <Route path={`${NEWS_BASE}/:ref`} element={<NewsDetail />} />
          <Route path={PATHS.careers} element={<Careers />} />
          <Route path={`${PATHS.careers}/:ref`} element={<JobDetail />} />
          <Route path={PATHS.contact} element={<Contact />} />
          {/* Old static-site URLs */}
          <Route path="/index.html" element={<Navigate to={PATHS.home} replace />} />
          <Route path="/who-we-are.html" element={<Navigate to={PATHS.who} replace />} />
          <Route path="/our-business.html" element={<Navigate to={PATHS.business} replace />} />
          <Route path="/our-content.html" element={<Navigate to={PATHS.content} replace />} />
          <Route path="/contact.html" element={<Navigate to={PATHS.contact} replace />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
