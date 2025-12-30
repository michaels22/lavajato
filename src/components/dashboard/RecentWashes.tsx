import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { VehicleWash, vehicleTypeLabels } from '@/types/carwash';
import { Car, Bike, Truck } from 'lucide-react';

interface RecentWashesProps {
  washes: VehicleWash[];
}

const vehicleIcons = {
  car: Car,
  motorcycle: Bike,
  truck: Truck,
  suv: Car,
  van: Truck,
};

export function RecentWashes({ washes }: RecentWashesProps) {
  const recentWashes = [...washes].sort((a, b) => {
    const dateCompare = new Date(b.date).getTime() - new Date(a.date).getTime();
    if (dateCompare !== 0) return dateCompare;
    return parseInt(b.id) - parseInt(a.id);
  }).slice(0, 5);

  return (
    <Card className="animate-slide-up" style={{ animationDelay: '400ms' }}>
      <CardHeader>
        <CardTitle className="text-lg font-semibold">Lavagens Recentes</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {recentWashes.map((wash) => {
            const Icon = vehicleIcons[wash.vehicleType];
            return (
              <div
                key={wash.id}
                className="flex items-center justify-between rounded-lg bg-muted/50 p-4 transition-colors hover:bg-muted"
              >
                <div className="flex items-center gap-4">
                  <div className="rounded-lg bg-primary/10 p-2">
                    <Icon className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <p className="font-medium">{wash.licensePlate}</p>
                    <p className="text-sm text-muted-foreground">
                      {vehicleTypeLabels[wash.vehicleType]} • {wash.serviceType}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-success">
                    R$ {wash.price.toFixed(2)}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {wash.date.split('-').reverse().join('/')}
                  </p>
                  <Badge variant="secondary" className="mt-1">
                    {wash.employeeName}
                  </Badge>
                </div>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}
