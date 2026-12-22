import { useEffect } from "react";
import { useLocation } from "wouter";

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

/**
 * Send a privacy-safe GA4 event. Never pass email addresses, payment data, or
 * other personally identifiable information in event parameters.
 */
export function trackMarketingEvent(
  name: string,
  parameters: Record<string, string | number | boolean | undefined> = {}
) {
  if (typeof window === "undefined" || !window.gtag) return;
  const sanitized = Object.fromEntries(
    Object.entries(parameters).filter(([, value]) => value !== undefined)
  );
  window.gtag("event", name, sanitized);
}

/**
 * Tracks SPA page views in Google Analytics (GA4).
 * Call this once at the top-level router component.
 */
export function usePageTracking() {
  const [location] = useLocation();

  useEffect(() => {
    if (window.gtag) {
      window.gtag("event", "page_view", {
        page_path: location,
        page_title: document.title,
      });
    }
  }, [location]);
}
