import { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StatCardProps {
  title: string;
  value: string;
  icon: LucideIcon;
  trend?: {
    value: number;
    isPositive: boolean;
    label?: string;
  };
  variant?: 'default' | 'primary' | 'success' | 'warning' | 'danger';
  delay?: number;
}

const variantStyles = {
  default: 'bg-gradient-to-r from-slate-400 to-slate-500',
  primary: 'bg-gradient-to-r from-cyan-400 to-teal-400',
  success: 'bg-gradient-to-r from-emerald-400 to-green-500',
  warning: 'bg-gradient-to-r from-amber-400 to-yellow-500',
  danger: 'bg-gradient-to-r from-rose-400 to-red-500',
};

export function StatCard({ title, value, icon: Icon, trend, variant = 'default', delay = 0 }: StatCardProps) {
  return (
    <div
      className={cn(
        'rounded-2xl p-5 shadow-lg transition-all duration-300 hover:shadow-xl hover:scale-[1.02] animate-slide-up',
        variantStyles[variant]
      )}
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <p className="text-sm font-medium text-white/90">
            {title}
          </p>
          <p className="text-3xl font-bold text-white">
            {value}
          </p>
          {trend && (
            <div className="flex items-center gap-1 pt-1">
              <span className={cn(
                "text-sm font-medium",
                trend.isPositive ? "text-white/90" : "text-white/90"
              )}>
                {trend.isPositive ? '↑' : '↓'} {trend.value}%
              </span>
              {trend.label && (
                <span className="text-xs text-white/70">
                  {trend.label}
                </span>
              )}
            </div>
          )}
        </div>
        <div className="rounded-xl bg-white/20 p-3">
          <Icon className="h-6 w-6 text-white" />
        </div>
      </div>
    </div>
  );
}
