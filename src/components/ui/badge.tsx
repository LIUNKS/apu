import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold transition-colors',
  {
    variants: {
      variant: {
        default:
          'border-transparent bg-[var(--brand-primary-soft)] text-[var(--brand-primary)]',
        secondary:
          'border-[var(--border-subtle)] bg-[var(--surface-subtle)] text-[var(--text-secondary)]',
        outline:
          'border-[var(--border-strong)] bg-transparent text-[var(--text-primary)]',
        green:
          'border-[var(--risk-green-border)] bg-[var(--risk-green-tint)] text-[var(--risk-green-ink)]',
        amber:
          'border-[var(--risk-amber-border)] bg-[var(--risk-amber-tint)] text-[var(--risk-amber-ink)]',
        red:
          'border-[var(--risk-red-border)] bg-[var(--risk-red-tint)] text-[var(--risk-red-ink)]',
        critical:
          'border-[var(--risk-critical-border)] bg-[var(--risk-critical-tint)] text-[var(--risk-critical-ink)]',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
