import { FC, HTMLAttributes } from 'react';
import { cn } from '../../lib/utils';

interface CardProps extends HTMLAttributes<HTMLDivElement> {}

export const Card: FC<CardProps> = ({ className, children, ...props }) => (
  <div className={cn("bg-white rounded-xl border border-slate-200 shadow-sm", className)} {...props}>
    {children}
  </div>
);

export const CardHeader: FC<CardProps> = ({ className, children, ...props }) => (
  <div className={cn("px-6 py-4 border-b border-slate-100 flex flex-col space-y-1.5", className)} {...props}>
    {children}
  </div>
);

export const CardTitle: FC<HTMLAttributes<HTMLHeadingElement>> = ({ className, children, ...props }) => (
  <h3 className={cn("font-semibold text-slate-800 tracking-tight", className)} {...props}>
    {children}
  </h3>
);

export const CardContent: FC<CardProps> = ({ className, children, ...props }) => (
  <div className={cn("p-6", className)} {...props}>
    {children}
  </div>
);
