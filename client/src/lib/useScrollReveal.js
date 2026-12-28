import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

/**
 * Global scroll-choreography observer:
 * Watches all `[data-reveal]` elements on the active route and smoothly adds
 * `.is-revealed` as they enter the viewport (with automatic MutationObserver
 * coverage for asynchronously hydrated sections).
 */
export function useScrollReveal() {
  const { pathname } = useLocation();

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const prefersReduced =
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const revealAllImmediately = () => {
      document.querySelectorAll('[data-reveal]').forEach((el) => {
        el.classList.add('is-revealed');
      });
    };

    if (prefersReduced || typeof IntersectionObserver === 'undefined') {
      revealAllImmediately();
      return undefined;
    }

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            io.unobserve(entry.target);
          }
        });
      },
      {
        threshold: 0.1,
        rootMargin: '0px 0px -42px 0px',
      }
    );

    const observePending = () => {
      document.querySelectorAll('[data-reveal]:not(.is-revealed)').forEach((el) => {
        io.observe(el);
      });
    };

    observePending();

    const mo = new MutationObserver(() => {
      observePending();
    });
    mo.observe(document.body, { childList: true, subtree: true });

    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, [pathname]);
}
