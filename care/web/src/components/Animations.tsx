import { motion, HTMLMotionProps, Transition } from 'framer-motion';
import { ReactNode, useState, useEffect } from 'react';

// Page transition variants
export const pageVariants = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -20 },
};

export const pageTransition: Transition = {
  type: 'tween',
  ease: 'anticipate',
  duration: 0.3,
};

// Staggered list animation variants
export const staggerContainer = {
  initial: {},
  animate: {
    transition: {
      staggerChildren: 0.05,
      delayChildren: 0.1,
    },
  },
};

export const staggerItem = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -10 },
  transition: { duration: 0.3, ease: 'easeOut' },
};

// Card hover/lift animation
export const cardHover = {
  initial: { scale: 1, y: 0, boxShadow: '0 1px 3px rgba(0,0,0,0.1)' },
  hover: {
    scale: 1.02,
    y: -4,
    boxShadow: '0 12px 24px rgba(0,0,0,0.15)',
    transition: { duration: 0.2, ease: 'easeOut' },
  },
  tap: { scale: 0.98 },
};

// Button press animation
export const buttonPress = {
  initial: { scale: 1 },
  hover: { scale: 1.02 },
  tap: { scale: 0.97 },
};

// Fade in/out for modals
export const modalVariants = {
  initial: { opacity: 0, scale: 0.95 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.95 },
  transition: { duration: 0.2, ease: 'easeOut' },
};

export const modalOverlayVariants = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
  transition: { duration: 0.2 },
};

// Slide up for panels
export const slideUpVariants = {
  initial: { opacity: 0, y: '100%' },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: '100%' },
  transition: { type: 'spring', stiffness: 300, damping: 30 },
};

// Scale in for new items
export const scaleInVariants = {
  initial: { opacity: 0, scale: 0.8 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.8 },
  transition: { type: 'spring', stiffness: 300, damping: 20 },
};

// Pulse animation for notifications
export const pulseVariants = {
  animate: {
    scale: [1, 1.05, 1],
    transition: { duration: 1.5, repeat: Infinity, ease: 'easeInOut' },
  },
};

// Shake animation for errors
export const shakeVariants = {
  animate: {
    x: [0, -10, 10, -10, 10, 0],
    transition: { duration: 0.5 },
  },
};

// Progress bar animation
export const progressVariants = (progress: number) => ({
  animate: { width: `${progress}%` },
  transition: { type: 'spring', stiffness: 100, damping: 15, duration: 0.8 },
});

// Drag animation for dnd-kit integration
export const dragVariants = {
  initial: { opacity: 1 },
  drag: {
    opacity: 0.5,
    scale: 1.02,
    zIndex: 9999,
    transition: { duration: 0.1 },
  },
  dragEnd: {
    opacity: 1,
    scale: 1,
    transition: { type: 'spring', stiffness: 300, damping: 20 },
  },
};

// Floating animation for decorative elements
export const floatVariants = {
  animate: {
    y: [0, -10, 0],
    transition: { duration: 3, repeat: Infinity, ease: 'easeInOut' },
  },
};

// Rotate animation for loading spinners
export const rotateVariants = {
  animate: {
    rotate: 360,
    transition: { duration: 1, repeat: Infinity, ease: 'linear' },
  },
};

// Bounce in for success states
export const bounceInVariants = {
  initial: { opacity: 0, scale: 0.3 },
  animate: {
    opacity: 1,
    scale: 1,
    transition: { type: 'spring', stiffness: 200, damping: 10 },
  },
  exit: {
    opacity: 0,
    scale: 0.3,
    transition: { duration: 0.2 },
  },
};

// Motion component wrappers for common patterns
export function MotionDiv(props: HTMLMotionProps<'div'>) {
  return <motion.div {...props} />;
}

export function MotionButton(props: HTMLMotionProps<'button'>) {
  return (
    <motion.button
      {...props}
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.97 }}
      transition={{ duration: 0.15 }}
    />
  );
}

export function MotionCard(props: HTMLMotionProps<'div'>) {
  return (
    <motion.div
      {...props}
      whileHover={{
        y: -4,
        boxShadow: '0 12px 24px rgba(0,0,0,0.15)',
        transition: { duration: 0.2 },
      }}
      whileTap={{ scale: 0.98 }}
    />
  );
}

export function MotionListItem(props: HTMLMotionProps<'li'>) {
  return <motion.li {...props} variants={staggerItem} />;
}

// AnimatePresence wrapper for lists
export function AnimateList({ children, ...props }: { children: ReactNode; className?: string }) {
  return (
    <motion.ul
      variants={staggerContainer}
      initial="initial"
      animate="animate"
      {...props}
    >
      {children}
    </motion.ul>
  );
}

// Page wrapper with enter/exit animations
export function AnimatedPage({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      transition={pageTransition}
      className={className}
    >
      {children}
    </motion.div>
  );
}

// Modal wrapper
export function AnimatedModal({ isOpen, onClose, children, title }: {
  isOpen: boolean;
  onClose: () => void;
  children: ReactNode;
  title?: string;
}) {
  return (
    <motion.div
      initial="initial"
      animate={isOpen ? 'animate' : 'initial'}
      variants={modalOverlayVariants}
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <motion.div
        variants={modalVariants}
        className="bg-white dark:bg-gray-800 rounded-xl p-6 w-full max-w-md max-h-[80vh] overflow-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {title && (
          <motion.h3
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-lg font-medium mb-4"
          >
            {title}
          </motion.h3>
        )}
        {children}
      </motion.div>
    </motion.div>
  );
}

// Toast notification with animation
export function AnimatedToast({
  message,
  type = 'success',
  onClose
}: {
  message: string;
  type?: 'success' | 'error' | 'warning';
  onClose: () => void;
}) {
  const colors = {
    success: 'bg-googleSuccess-50 border-googleSuccess-200 text-googleSuccess-800',
    error: 'bg-googleDanger-50 border-googleDanger-200 text-googleDanger-800',
    warning: 'bg-googleWarning-50 border-googleWarning-200 text-googleWarning-800',
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: 300 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 300 }}
      transition={{ type: 'spring', stiffness: 300, damping: 30 }}
      className={`fixed bottom-4 right-4 p-4 rounded-lg border shadow-lg z-50 ${colors[type]}`}
      onClick={onClose}
    >
      <div className="flex items-center gap-2">
        <span>{type === 'success' ? '✅' : type === 'error' ? '❌' : '⚠️'}</span>
        <span className="font-medium">{message}</span>
        <motion.button
          whileHover={{ scale: 1.2 }}
          whileTap={{ scale: 0.8 }}
          onClick={onClose}
          className="ml-2 text-lg"
        >
          ✕
        </motion.button>
      </div>
    </motion.div>
  );
}

// Confetti animation for celebrations
export function Confetti({ isActive }: { isActive: boolean }) {
  if (!isActive) return null;

  const [width, setWidth] = useState(0);
  const [height, setHeight] = useState(0);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setWidth(window.innerWidth);
      setHeight(window.innerHeight);
    }
  }, []);

  const confettiColors = ['#4285f4', '#4caf50', '#f44336', '#ffab00', '#9c27b0', '#ffffff'];
  const pieces = Array.from({ length: 50 }, (_, i) => (
    <motion.div
      key={i}
      initial={{
        x: Math.random() * (width || 1920),
        y: -20,
        opacity: 1,
        rotate: Math.random() * 360,
      }}
      animate={{
        y: (height || 1080) + 100,
        x: Math.random() * (width || 1920),
        rotate: Math.random() * 720 + 360,
        opacity: 0,
      }}
      transition={{
        duration: Math.random() * 2 + 2,
        ease: 'linear',
        delay: Math.random() * 0.5,
      }}
      style={{
        position: 'fixed',
        width: Math.random() * 10 + 5,
        height: Math.random() * 10 + 5,
        backgroundColor: confettiColors[Math.floor(Math.random() * confettiColors.length)],
        borderRadius: Math.random() > 0.5 ? '50%' : '0',
        pointerEvents: 'none',
        zIndex: 9999,
      }}
    />
  ));

  return <div className="fixed inset-0 pointer-events-none z-50">{pieces}</div>;
}

// Loading skeleton animation
export function Skeleton({ className = '' }: { className?: string }) {
  return (
    <motion.div
      className={`bg-gradient-to-r from-google-200 via-google-100 to-google-200 dark:from-gray-700 dark:via-gray-600 dark:to-gray-700 ${className}`}
      animate={{
        backgroundPosition: ['0%', '200%', '0%'],
      }}
      transition={{
        duration: 1.5,
        repeat: Infinity,
        ease: 'linear',
      }}
      style={{ backgroundSize: '200% 100%' }}
    />
  );
}

// Number counter animation
export function AnimatedNumber({
  value,
  duration = 1,
  className = ''
}: {
  value: number;
  duration?: number;
  className?: string;
}) {
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    let startTime: number;
    const startValue = displayValue;
    const endValue = value;

    const animate = (timestamp: number) => {
      if (!startTime) startTime = timestamp;
      const progress = Math.min((timestamp - startTime) / (duration * 1000), 1);
      const easedProgress = 1 - Math.pow(1 - progress, 3); // easeOut cubic
      const currentValue = Math.round(startValue + (endValue - startValue) * easedProgress);
      setDisplayValue(currentValue);

      if (progress < 1) {
        requestAnimationFrame(animate);
      }
    };

    requestAnimationFrame(animate);
  }, [value, duration]);

  return <span className={className}>{displayValue}</span>;
}