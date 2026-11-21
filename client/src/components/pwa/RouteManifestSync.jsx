import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const PUBLIC_TITLE = 'মনি লজ — ফ্ল্যাট ভাড়া ও টু-লেট, নোয়াখালী';
const ADMIN_TITLE = 'মনি লজ — অ্যাডমিন (ভাড়ার খাতা)';

/**
 * Keeps `<link rel="manifest">`, Apple PWA title, and `<title>` synced with the active route
 * during client-side SPA navigation between public pages (`/`, `/floor/*`, `/flat/*`) and `/admin`.
 */
export default function RouteManifestSync() {
  const { pathname } = useLocation();

  useEffect(() => {
    const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/');

    const manifestHref = isAdminRoute ? '/admin.webmanifest' : '/site.webmanifest';
    let manifestLink = document.querySelector('link[rel="manifest"]');
    if (!manifestLink) {
      manifestLink = document.createElement('link');
      manifestLink.setAttribute('rel', 'manifest');
      document.head.appendChild(manifestLink);
    }
    if (manifestLink.getAttribute('href') !== manifestHref) {
      manifestLink.setAttribute('href', manifestHref);
    }

    const appleTitle = isAdminRoute ? 'মনি লজ অ্যাডমিন' : 'মনি লজ';
    const appleTitleMeta = document.querySelector('meta[name="apple-mobile-web-app-title"]');
    if (appleTitleMeta && appleTitleMeta.getAttribute('content') !== appleTitle) {
      appleTitleMeta.setAttribute('content', appleTitle);
    }

    document.title = isAdminRoute ? ADMIN_TITLE : PUBLIC_TITLE;
  }, [pathname]);

  return null;
}
