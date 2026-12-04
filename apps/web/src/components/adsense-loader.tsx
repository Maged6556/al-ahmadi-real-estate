"use client";

import { useEffect } from "react";
import { readConsentCookie } from "./cookie-consent";

export function AdSenseLoader() {
  useEffect(() => {
    const loadAdSense = () => {
      const consent = readConsentCookie();
      if (!consent?.marketing) return;

      // Check if already loaded
      if (window.adsbygoogle || document.querySelector('script[src*="adsbygoogle.js"]')) {
        return;
      }

      const script = document.createElement("script");
      script.async = true;
      script.src = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-5334818925117168";
      script.crossOrigin = "anonymous";
      document.head.appendChild(script);

      window.adsbygoogle = window.adsbygoogle || [];
      window.adsbygoogle.push({});
    };

    // Check on mount
    loadAdSense();

    // Listen for consent updates
    const handleConsentUpdate = () => {
      loadAdSense();
    };

    window.addEventListener("cookie-consent:updated", handleConsentUpdate);
    return () => {
      window.removeEventListener("cookie-consent:updated", handleConsentUpdate);
    };
  }, []);

  return null;
}