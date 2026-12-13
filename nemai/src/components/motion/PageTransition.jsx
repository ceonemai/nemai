import { motion } from "framer-motion";

const EASE = [0.76, 0, 0.24, 1];
const MotionDiv = motion.div;

/*
 * Wraps one route. On leave, a brand teal→mint curtain wipes up over the page;
 * on enter, it continues upward and uncovers the new page.
 * The very first page load skips the curtain (AnimatePresence initial={false}),
 * so the hero keeps its own entrance. MotionConfig reducedMotion="user" turns it off.
 */
export default function PageTransition({ children }) {
  return (
    <>
      {children}
      <MotionDiv
        className="route-curtain"
        aria-hidden="true"
        initial={{ y: "0%" }}
        animate={{ y: "-100%", transition: { duration: 0.65, ease: EASE, delay: 0.05 } }}
        exit={{ y: ["100%", "0%"], transition: { duration: 0.5, ease: EASE } }}
      />
    </>
  );
}
