"use client";

import { MotionConfig, motion, useReducedMotion } from "motion/react";
import { usePathname } from "next/navigation";

export function SitePageMotion({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const pathname = usePathname();
  const shouldReduceMotion = useReducedMotion();

  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        key={pathname}
        initial={{ opacity: 1, y: shouldReduceMotion ? 0 : 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: shouldReduceMotion ? 0 : 0.32, ease: "easeOut" }}
      >
        {children}
      </motion.div>
    </MotionConfig>
  );
}
