import type { HTMLAttributes, ReactNode } from 'react';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode;
  className?: string;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

const PADDING_CLASSES = {
  none: '',
  sm: 'p-4',
  md: 'p-5 sm:p-6',
  lg: 'p-6 sm:p-8',
};

export function Card({ children, className = '', padding = 'md', ...props }: CardProps) {
  return (
    <div
      {...props}
      className={`rounded-xl border border-slate-200/90 bg-white shadow-xs ${PADDING_CLASSES[padding]} ${className}`}
    >
      {children}
    </div>
  );
}
