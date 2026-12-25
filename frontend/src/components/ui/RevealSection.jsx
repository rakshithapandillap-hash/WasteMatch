import { motion } from 'motion/react';

/**
 * Scroll-triggered section entrance wrapper.
 * Uses MotionConfig reducedMotion="user" at the app root and amount="some"
 * so tall mobile/desktop sections never remain hidden.
 */
function RevealSection({ children, className = '', delay = 0 }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 'some' }}
      transition={{
        duration: 0.28,
        delay,
        ease: [0.16, 1, 0.3, 1],
      }}
    >
      {children}
    </motion.div>
  );
}

export default RevealSection;
