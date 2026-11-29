"use client";

import { useEffect } from "react";

declare global {
  interface Window {
    adsbygoogle: unknown[];
  }
}

interface AdSenseProps {
  slot: string;
  format?: "auto" | "rectangle" | "horizontal" | "vertical";
  responsive?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

export function AdSense({
  slot,
  format = "auto",
  responsive = true,
  className = "",
  style,
}: AdSenseProps) {
  const client = "ca-pub-5334818925117168";

  useEffect(() => {
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch (e) {
      console.warn("AdSense push failed:", e);
    }
  }, [slot]);

  return (
    <ins
      className={`adsbygoogle ${className}`}
      style={{
        display: "block",
        ...(responsive && { width: "100%" }),
        ...style,
      }}
      data-ad-client={client}
      data-ad-slot={slot}
      data-ad-format={format}
      data-full-width-responsive={responsive ? "true" : "false"}
    />
  );
}

export function AdSenseAuto({
  slot = "2429749332",
  className = "",
  style,
}: AdSenseProps) {
  return (
    <AdSense slot={slot} format="auto" className={className} style={style} />
  );
}
