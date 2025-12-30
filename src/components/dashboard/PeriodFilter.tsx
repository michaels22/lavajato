import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type PeriodType = 'day' | 'week' | 'month' | 'year' | 'all';

interface PeriodFilterProps {
  selected: PeriodType;
  onChange: (period: PeriodType) => void;
  showDay?: boolean;
}

const periods: { value: PeriodType; label: string }[] = [
  { value: 'day', label: 'Dia' },
  { value: 'week', label: 'Semana' },
  { value: 'month', label: 'Mês' },
  { value: 'year', label: 'Ano' },
  { value: 'all', label: 'Todos' },
];

export function PeriodFilter({ selected, onChange, showDay = false }: PeriodFilterProps) {
  const filteredPeriods = showDay ? periods : periods.filter(p => p.value !== 'day');
  
  return (
    <div className="flex flex-wrap gap-1.5 sm:gap-2">
      {filteredPeriods.map((period) => (
        <Button
          key={period.value}
          variant={selected === period.value ? 'default' : 'outline'}
          size="sm"
          onClick={() => onChange(period.value)}
          className={cn(
            'text-xs sm:text-sm px-2.5 sm:px-3',
            selected === period.value && 'gradient-primary'
          )}
        >
          {period.label}
        </Button>
      ))}
    </div>
  );
}
