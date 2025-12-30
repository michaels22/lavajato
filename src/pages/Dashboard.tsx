import { useState, useMemo } from 'react';
import { DollarSign, TrendingUp, TrendingDown, Car } from 'lucide-react';
import { startOfMonth, startOfYear, isAfter, subDays, subMonths, subYears, isBefore } from 'date-fns';
import { StatCard } from '@/components/dashboard/StatCard';
import { RevenueChart } from '@/components/dashboard/RevenueChart';
import { VehicleTypesChart } from '@/components/dashboard/VehicleTypesChart';
import { RecentWashes } from '@/components/dashboard/RecentWashes';
import { EmployeePerformance } from '@/components/dashboard/EmployeePerformance';
import { PeriodFilter, PeriodType } from '@/components/dashboard/PeriodFilter';
import { useCarWashData } from '@/hooks/useCarWashData';

export default function Dashboard() {
  const [period, setPeriod] = useState<PeriodType>('month');
  
  const {
    employees,
    washes,
    expenses,
    products,
  } = useCarWashData();

  const { filteredData, previousData, trends } = useMemo(() => {
    const now = new Date();
    let startDate: Date;
    let prevStartDate: Date;
    let prevEndDate: Date;

    switch (period) {
      case 'week':
        // Últimos 7 dias em vez do início da semana
        startDate = subDays(now, 7);
        prevEndDate = startDate;
        prevStartDate = subDays(startDate, 7);
        break;
      case 'month':
        startDate = startOfMonth(now);
        prevEndDate = startDate;
        prevStartDate = subMonths(startDate, 1);
        break;
      case 'year':
        startDate = startOfYear(now);
        prevEndDate = startDate;
        prevStartDate = subYears(startDate, 1);
        break;
      case 'all':
      default:
        startDate = new Date(0);
        prevStartDate = new Date(0);
        prevEndDate = new Date(0);
        break;
    }

    // Dados do período atual
    const filteredWashes = washes.filter(wash => 
      isAfter(new Date(wash.date), startDate) || new Date(wash.date).toDateString() === startDate.toDateString()
    );

    const filteredExpenses = expenses.filter(exp => {
      const expenseDate = new Date(exp.date);
      const isInPeriod = isAfter(expenseDate, startDate) || expenseDate.toDateString() === startDate.toDateString();
      
      if (exp.isRecurring && period === 'week') {
        return isInPeriod;
      }
      
      return isInPeriod;
    });

    // Dados do período anterior
    const prevWashes = washes.filter(wash => {
      const washDate = new Date(wash.date);
      return (isAfter(washDate, prevStartDate) || washDate.toDateString() === prevStartDate.toDateString()) 
        && isBefore(washDate, prevEndDate);
    });

    const prevExpenses = expenses.filter(exp => {
      const expenseDate = new Date(exp.date);
      const isInPeriod = (isAfter(expenseDate, prevStartDate) || expenseDate.toDateString() === prevStartDate.toDateString())
        && isBefore(expenseDate, prevEndDate);
      
      if (exp.isRecurring && period === 'week') {
        return isInPeriod;
      }
      
      return isInPeriod;
    });

    const totalRevenue = filteredWashes.reduce((sum, wash) => sum + wash.price, 0);
    const totalExpenses = filteredExpenses.reduce((sum, exp) => sum + exp.amount, 0);
    const totalProductCosts = products.reduce((sum, prod) => sum + prod.cost * prod.quantity, 0);
    const totalCommissions = filteredWashes.reduce((sum, wash) => sum + wash.commission, 0);
    const totalProfit = totalRevenue - totalExpenses - totalProductCosts - totalCommissions;

    const prevRevenue = prevWashes.reduce((sum, wash) => sum + wash.price, 0);
    const prevExpensesTotal = prevExpenses.reduce((sum, exp) => sum + exp.amount, 0);
    const prevCommissions = prevWashes.reduce((sum, wash) => sum + wash.commission, 0);
    const prevProfit = prevRevenue - prevExpensesTotal - totalProductCosts - prevCommissions;

    // Calcular tendências
    const calculateTrend = (current: number, previous: number) => {
      if (previous === 0) return current > 0 ? 100 : 0;
      return Math.round(((current - previous) / previous) * 100);
    };

    const revenueTrend = calculateTrend(totalRevenue, prevRevenue);
    const expensesTrend = calculateTrend(totalExpenses + totalProductCosts + totalCommissions, prevExpensesTotal + totalProductCosts + prevCommissions);
    const profitTrend = calculateTrend(totalProfit, prevProfit);
    const washesTrend = calculateTrend(filteredWashes.length, prevWashes.length);

    return {
      filteredData: {
        washes: filteredWashes,
        totalRevenue,
        totalExpenses,
        totalProductCosts,
        totalCommissions,
        totalProfit,
      },
      previousData: {
        washes: prevWashes,
        totalRevenue: prevRevenue,
        totalExpenses: prevExpensesTotal,
        totalProfit: prevProfit,
      },
      trends: {
        revenue: { value: Math.abs(revenueTrend), isPositive: revenueTrend >= 0 },
        expenses: { value: Math.abs(expensesTrend), isPositive: expensesTrend <= 0 }, // Para despesas, menor é melhor
        profit: { value: Math.abs(profitTrend), isPositive: profitTrend >= 0 },
        washes: { value: Math.abs(washesTrend), isPositive: washesTrend >= 0 },
      },
    };
  }, [washes, expenses, products, period]);

  const getPeriodLabel = () => {
    switch (period) {
      case 'week': return 'vs semana anterior';
      case 'month': return 'vs mês anterior';
      case 'year': return 'vs ano anterior';
      default: return '';
    }
  };

  const formatCurrency = (value: number) => {
    const formatted = new Intl.NumberFormat('pt-BR', {
      style: 'currency',
      currency: 'BRL',
    }).format(Math.abs(value));
    return value < 0 ? formatted.replace('R$', 'R$ -') : formatted;
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between animate-fade-in">
        <div>
          <h1 className="text-3xl font-bold">Dashboard</h1>
          <p className="text-muted-foreground">Visão geral do seu lavajato</p>
        </div>
        <PeriodFilter selected={period} onChange={setPeriod} />
      </div>

      {/* Stats Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Receita Total"
          value={formatCurrency(filteredData.totalRevenue)}
          icon={TrendingUp}
          variant="primary"
          trend={period !== 'all' ? { ...trends.revenue, label: getPeriodLabel() } : undefined}
          delay={0}
        />
        <StatCard
          title="Despesas"
          value={formatCurrency(filteredData.totalExpenses + filteredData.totalProductCosts + filteredData.totalCommissions)}
          icon={TrendingDown}
          variant="warning"
          trend={period !== 'all' ? { ...trends.expenses, label: getPeriodLabel() } : undefined}
          delay={50}
        />
        <StatCard
          title="Lucro Líquido"
          value={formatCurrency(filteredData.totalProfit)}
          icon={DollarSign}
          variant={filteredData.totalProfit >= 0 ? 'success' : 'danger'}
          trend={period !== 'all' ? { ...trends.profit, label: getPeriodLabel() } : undefined}
          delay={100}
        />
        <StatCard
          title="Lavagens"
          value={filteredData.washes.length.toString()}
          icon={Car}
          trend={period !== 'all' ? { ...trends.washes, label: getPeriodLabel() } : undefined}
          delay={150}
        />
      </div>

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-2">
        <RevenueChart />
        <VehicleTypesChart washes={filteredData.washes} />
      </div>

      {/* Bottom Row */}
      <div className="grid gap-6 lg:grid-cols-2">
        <RecentWashes washes={filteredData.washes} />
        <EmployeePerformance employees={employees} />
      </div>
    </div>
  );
}
