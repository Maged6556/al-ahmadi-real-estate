"use client";

import Image from "next/image";
import { motion } from "motion/react";

export function FloatingHeroArt({ label }: { label: string }) {
  return (
    <motion.div
      className="hero-art"
      aria-hidden="true"
      animate={{ y: [0, -5, 0] }}
      transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
    >
      <Image
        src="/al-ahmadi-logo.jpg"
        alt=""
        fill
        priority
        loading="eager"
        sizes="(max-width: 700px) 100vw, 45vw"
        className="hero-visual-logo"
      />
      <div className="hero-art-label">
        <span className="label-dot" />
        <span>{label}</span>
      </div>
    </motion.div>
  );
}
