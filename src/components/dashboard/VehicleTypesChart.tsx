import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { VehicleWash, vehicleTypeLabels } from '@/types/carwash';

interface VehicleTypesChartProps {
  washes: VehicleWash[];
}

const COLORS = [
  'hsl(199, 89%, 48%)',
  'hsl(185, 80%, 45%)',
  'hsl(142, 70%, 45%)',
  'hsl(38, 92%, 50%)',
  'hsl(280, 70%, 50%)',
];

export function VehicleTypesChart({ washes }: VehicleTypesChartProps) {
  const vehicleCounts = washes.reduce((acc, wash) => {
    acc[wash.vehicleType] = (acc[wash.vehicleType] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const data = Object.entries(vehicleCounts).map(([type, count]) => ({
    name: vehicleTypeLabels[type as keyof typeof vehicleTypeLabels],
    value: count,
  }));

  return (
    <Card className="animate-slide-up" style={{ animationDelay: '300ms' }}>
      <CardHeader>
        <CardTitle className="text-lg font-semibold">Tipos de Veículos</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                cx="50%"
                cy="50%"
                innerRadius={60}
                outerRadius={100}
                paddingAngle={5}
                dataKey="value"
              >
                {data.map((_, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{
                  backgroundColor: 'hsl(var(--card))',
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '8px',
                }}
              />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
