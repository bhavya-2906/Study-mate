import React from 'react';
import { motion } from 'motion/react';

interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

const Logo: React.FC<LogoProps> = ({ className = '', size = 'md' }) => {
  const sizes = {
    sm: 'w-6 h-6',
    md: 'w-8 h-8',
    lg: 'w-12 h-12',
    xl: 'w-20 h-20'
  };

  const circleSize = {
    sm: 1,
    md: 1.5,
    lg: 2,
    xl: 3
  };

  return (
    <div className={`relative flex items-center justify-center ${sizes[size]} ${className}`}>
      {/* Central Core */}
      <motion.div 
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ 
          scale: [1, 1.1, 1],
          opacity: 1
        }}
        transition={{ 
          scale: { duration: 4, repeat: Infinity, ease: "easeInOut" },
          opacity: { duration: 0.5 }
        }}
        className="absolute inset-0 bg-gradient-to-br from-brand-accent to-indigo-600 rounded-[30%] rotate-45 shadow-2xl shadow-brand-accent/30"
      />

      {/* Orbiting Nodes */}
      {[0, 90, 180, 270].map((angle, i) => (
        <motion.div
          key={i}
          animate={{ 
            rotate: [angle, angle + 360],
          }}
          transition={{ 
            duration: 10 + (i * 2), 
            repeat: Infinity, 
            ease: "linear" 
          }}
          className="absolute inset-0 flex items-center justify-center"
        >
          <motion.div 
            animate={{ 
              scale: [1, 1.5, 1],
              opacity: [0.3, 0.8, 0.3]
            }}
            transition={{ 
              duration: 2, 
              repeat: Infinity, 
              delay: i * 0.5 
            }}
            className="w-1 h-1 bg-white rounded-full translate-x-3"
            style={{ 
              transform: `rotate(${angle}deg) translateX(${circleSize[size]}rem)` 
            }}
          />
        </motion.div>
      ))}

      {/* Connection Lines (Stylized) */}
      <svg 
        viewBox="0 0 100 100" 
        className="absolute inset-0 w-full h-full p-1 opacity-40"
      >
        <motion.path
          d="M 50 20 L 50 80 M 20 50 L 80 50 M 30 30 L 70 70 M 70 30 L 30 70"
          stroke="white"
          strokeWidth="2"
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 2, ease: "easeInOut" }}
        />
        <motion.circle 
          cx="50" cy="50" r="10" 
          fill="white"
          initial={{ opacity: 0 }}
          animate={{ opacity: [0.2, 0.5, 0.2] }}
          transition={{ duration: 3, repeat: Infinity }}
        />
      </svg>
    </div>
  );
};

export default Logo;
