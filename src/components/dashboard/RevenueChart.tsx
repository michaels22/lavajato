import { useMemo } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useCarWashData } from '@/hooks/useCarWashData';
import { format, parseISO, startOfMonth, eachMonthOfInterval, subMonths } from 'date-fns';
import { ptBR } from 'date-fns/locale';

export function RevenueChart() {
  const { washes, expenses } = useCarWashData();

  const data = useMemo(() => {
    const now = new Date();
    const sixMonthsAgo = subMonths(startOfMonth(now), 5);
    
    // Gerar os últimos 6 meses
    const months = eachMonthOfInterval({
      start: sixMonthsAgo,
      end: now,
    });

    return months.map(month => {
      const monthStart = startOfMonth(month);
      const monthEnd = new Date(month.getFullYear(), month.getMonth() + 1, 0);

      // Calcular receita do mês (soma dos preços das lavagens)
      const monthRevenue = washes
        .filter(wash => {
          const washDate = parseISO(wash.date);
          return washDate >= monthStart && washDate <= monthEnd;
        })
        .reduce((sum, wash) => sum + wash.price, 0);

      // Calcular despesas do mês
      const monthExpenses = expenses
        .filter(exp => {
          const expDate = parseISO(exp.date);
          return expDate >= monthStart && expDate <= monthEnd;
        })
        .reduce((sum, exp) => sum + exp.amount, 0);

      // Calcular comissões do mês
      const monthCommissions = washes
        .filter(wash => {
          const washDate = parseISO(wash.date);
          return washDate >= monthStart && washDate <= monthEnd;
        })
        .reduce((sum, wash) => sum + (wash.commission || 0), 0);

      return {
        name: format(month, 'MMM', { locale: ptBR }).charAt(0).toUpperCase() + format(month, 'MMM', { locale: ptBR }).slice(1),
        receita: monthRevenue,
        despesas: monthExpenses + monthCommissions,
      };
    });
  }, [washes, expenses]);

  return (
    <Card className="animate-slide-up" style={{ animationDelay: '200ms' }}>
      <CardHeader>
        <CardTitle className="text-lg font-semibold">Receita vs Despesas</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data}>
              <defs>
                <linearGradient id="colorReceita" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(199, 89%, 48%)" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="hsl(199, 89%, 48%)" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="colorDespesas" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(0, 72%, 55%)" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="hsl(0, 72%, 55%)" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="name" stroke="hsl(var(--muted-foreground))" fontSize={12} />
              <YAxis stroke="hsl(var(--muted-foreground))" fontSize={12} />
              <Tooltip
                contentStyle={{
                  backgroundColor: 'hsl(var(--card))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '8px',
                }}
                labelStyle={{ color: 'hsl(var(--foreground))' }}
                formatter={(value: number) => `R$ ${value.toFixed(2)}`}
              />
              <Area
                type="monotone"
                dataKey="receita"
                stroke="hsl(199, 89%, 48%)"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#colorReceita)"
                name="Receita"
              />
              <Area
                type="monotone"
                dataKey="despesas"
                stroke="hsl(0, 72%, 55%)"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#colorDespesas)"
                name="Despesas"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
