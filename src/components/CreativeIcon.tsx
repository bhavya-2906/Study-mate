import React from 'react';
import { motion } from 'motion/react';
import { LucideIcon } from 'lucide-react';

interface CreativeIconProps {
  icon: LucideIcon;
  active?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

const CreativeIcon: React.FC<CreativeIconProps> = ({ 
  icon: Icon, 
  active = false, 
  size = 'md',
  className = ''
}) => {
  const containerSizes = {
    sm: 'w-8 h-8',
    md: 'w-10 h-10',
    lg: 'w-12 h-12'
  };

  const iconSizes = {
    sm: 'w-4 h-4',
    md: 'w-5 h-5',
    lg: 'w-6 h-6'
  };

  return (
    <div className={`relative flex items-center justify-center ${containerSizes[size]} ${className}`}>
      {/* Background shape */}
      <motion.div 
        initial={false}
        animate={{ 
          rotate: active ? 135 : 45,
          scale: active ? 1.05 : 1,
          borderRadius: active ? '35%' : '30%',
        }}
        className={`absolute inset-0 transition-colors duration-500 ${
          active 
            ? 'bg-gradient-to-br from-brand-accent to-indigo-600 shadow-xl shadow-brand-accent/30' 
            : 'bg-white/5 border border-white/10 group-hover:bg-white/10 group-hover:border-white/20'
        }`}
      />

      {/* Internal Glow for active */}
      {active && (
        <motion.div 
          layoutId="icon-glow"
          className="absolute inset-1 bg-white/20 blur-md rounded-full"
        />
      )}

      {/* The Actual Icon */}
      <motion.div
        animate={{ 
          scale: active ? 1.1 : 1,
          y: active ? -1 : 0
        }}
        className={`relative z-10 ${active ? 'text-white' : 'text-neutral-500 group-hover:text-neutral-300'}`}
      >
        <Icon className={iconSizes[size]} />
      </motion.div>

      {/* Decorative dots for active */}
      {active && [0, 120, 240].map((angle, i) => (
        <motion.div
          key={i}
          initial={{ opacity: 0, scale: 0 }}
          animate={{ opacity: 1, scale: 1 }}
          className="absolute w-1 h-1 bg-brand-accent rounded-full"
          style={{
            transform: `rotate(${angle}deg) translateY(-50%) translateX(14px)`
          }}
        />
      ))}
    </div>
  );
};

export default CreativeIcon;
