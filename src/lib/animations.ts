// Shared animation variants for framer-motion
export const itemVariants = {
  hidden: { opacity: 0, y: 10, filter: "blur(4px)" } as const,
  visible: {
    opacity: 1, y: 0, filter: "blur(0px)",
    transition: { type: "spring" as const, damping: 20, stiffness: 100 },
  },
};

export const containerVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.05 } },
};

export const staggerContainer = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.1 } },
};
