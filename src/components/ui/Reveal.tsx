"use client";

// ============================================
// Scroll Reveal Primitives (framer-motion)
// ============================================
// Presentation-only entrance animation wrappers.
// All motion is skipped (final state rendered instantly)
// when the user prefers reduced motion.
//
// Usage:
//   <Reveal><h2>...</h2></Reveal>
//   <RevealStagger className="grid ...">
//     <RevealItem key={p.id}><ProductCard ... /></RevealItem>
//   </RevealStagger>
// ============================================

import { motion, useReducedMotion } from "framer-motion";
import type { ReactNode } from "react";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

interface RevealProps {
  children: ReactNode;
  className?: string;
  /** seconds */
  delay?: number;
  /** px offset the element rises from */
  y?: number;
}

/** Single-block fade-and-rise entrance on scroll into view. */
export function Reveal({ children, className, delay = 0, y = 24 }: RevealProps) {
  const reduce = useReducedMotion();

  return (
    <motion.div
      className={className}
      initial={reduce ? false : { opacity: 0, y }}
      whileInView={reduce ? undefined : { opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.5, delay, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

interface RevealStaggerProps {
  children: ReactNode;
  className?: string;
  /** seconds between each item */
  gap?: number;
  delay?: number;
}

/**
 * Container that staggers its <RevealItem> children
 * when scrolled into view.
 */
export function RevealStagger({
  children,
  className,
  gap = 0.07,
  delay = 0,
}: RevealStaggerProps) {
  const reduce = useReducedMotion();

  return (
    <motion.div
      className={className}
      initial={reduce ? false : "hidden"}
      whileInView={reduce ? undefined : "show"}
      viewport={{ once: true, margin: "-60px" }}
      variants={{
        hidden: {},
        show: { transition: { staggerChildren: gap, delayChildren: delay } },
      }}
    >
      {children}
    </motion.div>
  );
}

interface RevealItemProps {
  children: ReactNode;
  className?: string;
  y?: number;
}

/** Child of <RevealStagger>. Must be a direct child for stagger timing. */
export function RevealItem({ children, className, y = 20 }: RevealItemProps) {
  return (
    <motion.div
      className={className}
      variants={{
        hidden: { opacity: 0, y },
        show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE } },
      }}
    >
      {children}
    </motion.div>
  );
}
