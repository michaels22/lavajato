import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Employee } from '@/types/carwash';
import { User } from 'lucide-react';

interface EmployeePerformanceProps {
  employees: Employee[];
}

export function EmployeePerformance({ employees }: EmployeePerformanceProps) {
  const maxWashes = Math.max(...employees.map(e => e.washesCount), 1);

  return (
    <Card className="animate-slide-up" style={{ animationDelay: '500ms' }}>
      <CardHeader>
        <CardTitle className="text-lg font-semibold">Desempenho dos Funcionários</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-6">
          {employees.map((employee) => (
            <div key={employee.id} className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="rounded-full bg-primary/10 p-2">
                    <User className="h-4 w-4 text-primary" />
                  </div>
                  <div>
                    <p className="font-medium">{employee.name}</p>
                    <p className="text-sm text-muted-foreground">
                      {employee.washesCount} lavagens
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-success">
                    R$ {employee.totalCommission.toFixed(2)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {employee.commissionRate}% comissão
                  </p>
                </div>
              </div>
              <Progress
                value={(employee.washesCount / maxWashes) * 100}
                className="h-2"
              />
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
