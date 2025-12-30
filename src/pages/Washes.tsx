import { useState, useMemo } from 'react';
import { Plus, Car, Trash2, Download, FileSpreadsheet, FileText, DollarSign, Percent } from 'lucide-react';
import { StatCard } from '@/components/dashboard/StatCard';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useCarWashData } from '@/hooks/useCarWashData';
import { vehicleTypeLabels } from '@/types/carwash';
import { exportToExcel, exportToPDF } from '@/utils/exportData';
import { PeriodFilter, PeriodType } from '@/components/dashboard/PeriodFilter';
import { subDays, subMonths, subYears, isAfter, parseISO } from 'date-fns';
import { toast } from 'sonner';

const serviceTypes = [
  'Lavagem Simples',
  'Lavagem Completa',
  'Lavagem + Cera',
  'Lavagem + Polimento',
  'Lavagem Completa + Higienização',
];

export default function Washes() {
  const { washes, employees, addWash, deleteWash } = useCarWashData();
  const [open, setOpen] = useState(false);
  const [period, setPeriod] = useState<PeriodType>('all');
  const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [washToDelete, setWashToDelete] = useState<string | null>(null);
  const [selectedEmployee, setSelectedEmployee] = useState<string>('all');
  const [formData, setFormData] = useState({
    vehicleType: 'car' as const,
    licensePlate: '',
    serviceType: '',
    price: '',
    employeeId: '',
    commission: '',
    date: new Date().toISOString().split('T')[0],
  });

  const calculateCommission = (price: string, employeeId: string) => {
    const employee = employees.find(emp => emp.id === employeeId);
    if (!employee || !price) return '';
    return ((parseFloat(price) * employee.commissionRate) / 100).toFixed(2);
  };

  const handleEmployeeChange = (employeeId: string) => {
    setFormData({
      ...formData,
      employeeId,
      commission: calculateCommission(formData.price, employeeId),
    });
  };

  const handlePriceChange = (price: string) => {
    setFormData({
      ...formData,
      price,
      commission: formData.employeeId ? calculateCommission(price, formData.employeeId) : '',
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.serviceType || !formData.price || !formData.employeeId) {
      toast.error('Preencha todos os campos');
      return;
    }

    const priceValue = parseFloat(formData.price);
    if (priceValue < 0) {
      toast.error('O valor não pode ser negativo');
      return;
    }

    const commissionValue = formData.commission ? parseFloat(formData.commission) : 0;
    if (commissionValue < 0) {
      toast.error('A comissão não pode ser negativa');
      return;
    }

    addWash({
      vehicleType: formData.vehicleType,
      licensePlate: formData.licensePlate.toUpperCase(),
      serviceType: formData.serviceType,
      price: parseFloat(formData.price),
      employeeId: formData.employeeId,
      commission: formData.commission ? parseFloat(formData.commission) : undefined,
      date: formData.date,
      productsUsed: [],
    });

    setFormData({
      vehicleType: 'car',
      licensePlate: '',
      serviceType: '',
      price: '',
      employeeId: '',
      commission: '',
      date: new Date().toISOString().split('T')[0],
    });
    setOpen(false);
    toast.success('Lavagem registrada com sucesso!');
  };

  const handleDeleteClick = (id: string) => {
    setWashToDelete(id);
    setDeleteConfirmOpen(true);
  };

  const confirmDelete = () => {
    if (washToDelete) {
      deleteWash(washToDelete);
      toast.success('Lavagem removida!');
      setWashToDelete(null);
    }
    setDeleteConfirmOpen(false);
  };

  const filteredWashes = useMemo(() => {
    const now = new Date();
    let result = washes;

    // Filter by employee first
    if (selectedEmployee !== 'all') {
      result = result.filter(wash => wash.employeeId === selectedEmployee);
    }

    // Then filter by period
    let startDate: Date;

    switch (period) {
      case 'day':
        // Filter by exact selected date
        return result.filter(wash => wash.date === selectedDate);
      case 'week':
        startDate = subDays(now, 7);
        break;
      case 'month':
        startDate = subMonths(now, 1);
        break;
      case 'year':
        startDate = subYears(now, 1);
        break;
      case 'all':
      default:
        return result;
    }

    return result.filter(wash => isAfter(parseISO(wash.date), startDate));
  }, [washes, period, selectedDate, selectedEmployee]);

  const stats = useMemo(() => {
    const totalWashes = filteredWashes.length;
    const totalRevenue = filteredWashes.reduce((acc, wash) => acc + wash.price, 0);
    const totalCommissions = filteredWashes.reduce((acc, wash) => acc + (wash.commission || 0), 0);
    return { totalWashes, totalRevenue, totalCommissions };
  }, [filteredWashes]);

  const washColumns = [
    { header: 'Data', key: 'date' },
    { header: 'Placa', key: 'licensePlate' },
    { header: 'Veículo', key: 'vehicleType' },
    { header: 'Serviço', key: 'serviceType' },
    { header: 'Funcionário', key: 'employeeName' },
    { header: 'Valor', key: 'price' },
    { header: 'Comissão', key: 'commission' },
  ];

  const handleExportExcel = () => {
    const exportData = filteredWashes.map((wash) => ({
      date: wash.date.split('-').reverse().join('/'),
      licensePlate: wash.licensePlate || '-',
      vehicleType: vehicleTypeLabels[wash.vehicleType],
      serviceType: wash.serviceType,
      employeeName: wash.employeeName,
      price: wash.price,
      commission: wash.commission,
    }));
    exportToExcel(exportData, washColumns, 'lavagens');
    toast.success('Arquivo Excel exportado!');
  };

  const handleExportPDF = () => {
    const exportData = filteredWashes.map((wash) => ({
      date: wash.date.split('-').reverse().join('/'),
      licensePlate: wash.licensePlate || '-',
      vehicleType: vehicleTypeLabels[wash.vehicleType],
      serviceType: wash.serviceType,
      employeeName: wash.employeeName,
      price: wash.price,
      commission: wash.commission,
    }));
    exportToPDF(exportData, washColumns, 'lavagens', 'Histórico de Lavagens');
    toast.success('Arquivo PDF exportado!');
  };

  return (
    <div className="space-y-6">
      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteConfirmOpen} onOpenChange={setDeleteConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar exclusão</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja excluir esta lavagem? Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between animate-fade-in">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">Lavagens</h1>
          <p className="text-sm sm:text-base text-muted-foreground">Gerencie os serviços realizados</p>
        </div>
        <div className="flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="sm:size-default">
                <Download className="h-4 w-4 sm:mr-2" />
                <span className="hidden sm:inline">Exportar</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onClick={handleExportExcel}>
                <FileSpreadsheet className="mr-2 h-4 w-4" />
                Excel (.xlsx)
              </DropdownMenuItem>
              <DropdownMenuItem onClick={handleExportPDF}>
                <FileText className="mr-2 h-4 w-4" />
                PDF
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="gradient-primary" size="sm">
                <Plus className="h-4 w-4 sm:mr-2" />
                <span className="hidden sm:inline">Nova Lavagem</span>
                <span className="sm:hidden">Nova</span>
              </Button>
            </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Registrar Nova Lavagem</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Tipo de Veículo</Label>
                  <Select
                    value={formData.vehicleType}
                    onValueChange={(value) => setFormData({ ...formData, vehicleType: value as any })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(vehicleTypeLabels).map(([value, label]) => (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>Placa <span className="text-muted-foreground text-xs">(opcional)</span></Label>
                  <Input
                    value={formData.licensePlate}
                    onChange={(e) => setFormData({ ...formData, licensePlate: e.target.value })}
                    placeholder="ABC-1234"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Tipo de Serviço</Label>
                <Select
                  value={formData.serviceType}
                  onValueChange={(value) => setFormData({ ...formData, serviceType: value })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione o serviço" />
                  </SelectTrigger>
                  <SelectContent>
                    {serviceTypes.map((type) => (
                      <SelectItem key={type} value={type}>
                        {type}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Valor (R$)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.price}
                    onChange={(e) => handlePriceChange(e.target.value)}
                    placeholder="0.00"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Funcionário</Label>
                  <Select
                    value={formData.employeeId}
                    onValueChange={handleEmployeeChange}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Selecione" />
                    </SelectTrigger>
                    <SelectContent>
                      {employees.map((emp) => (
                        <SelectItem key={emp.id} value={emp.id}>
                          {emp.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <div className="pt-1">
                    <Label className="text-xs text-muted-foreground">Comissão (R$)</Label>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      value={formData.commission}
                      onChange={(e) => setFormData({ ...formData, commission: e.target.value })}
                      placeholder="0.00"
                      className="mt-1"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <Label>Data</Label>
                <Input
                  type="date"
                  value={formData.date}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                />
              </div>

              <Button type="submit" className="w-full gradient-primary">
                Registrar Lavagem
              </Button>
            </form>
          </DialogContent>
        </Dialog>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 animate-fade-in">
        <StatCard
          title="Total de Lavagens"
          value={stats.totalWashes.toString()}
          icon={Car}
          variant="primary"
          delay={0}
        />
        <StatCard
          title="Receita Total"
          value={`R$ ${stats.totalRevenue.toFixed(2)}`}
          icon={DollarSign}
          variant="success"
          delay={100}
        />
        <StatCard
          title="Total de Comissões"
          value={`R$ ${stats.totalCommissions.toFixed(2)}`}
          icon={Percent}
          variant="warning"
          delay={200}
        />
      </div>

      {/* Period Filter & Employee Filter */}
      <div className="flex flex-col sm:flex-row flex-wrap items-center justify-center gap-3 sm:gap-4 animate-fade-in">
        <PeriodFilter selected={period} onChange={setPeriod} showDay />
        <div className="flex flex-wrap items-center justify-center gap-2">
          {period === 'day' && (
            <Input
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="w-auto"
            />
          )}
          <Select value={selectedEmployee} onValueChange={setSelectedEmployee}>
            <SelectTrigger className="w-[160px] sm:w-[180px]">
              <SelectValue placeholder="Funcionário" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos funcionários</SelectItem>
              {employees.map((emp) => (
                <SelectItem key={emp.id} value={emp.id}>
                  {emp.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Table */}
      <Card className="animate-slide-up">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Car className="h-5 w-5 text-primary" />
            Histórico de Lavagens
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0 sm:p-6">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="whitespace-nowrap">Data</TableHead>
                  <TableHead className="hidden sm:table-cell">Placa</TableHead>
                  <TableHead>Veículo</TableHead>
                  <TableHead className="hidden md:table-cell">Serviço</TableHead>
                  <TableHead className="hidden lg:table-cell">Funcionário</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  <TableHead className="text-right hidden sm:table-cell">Comissão</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredWashes.map((wash) => (
                  <TableRow key={wash.id}>
                    <TableCell className="whitespace-nowrap text-xs sm:text-sm">
                      {(() => {
                        const [year, month, day] = wash.date.split('-').map(Number);
                        const date = new Date(year, month - 1, day);
                        const dias = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
                        return (
                          <div>
                            <span className="font-medium">{dias[date.getDay()]}</span>
                            <span className="text-muted-foreground ml-1">{wash.date.split('-').reverse().join('/')}</span>
                          </div>
                        );
                      })()}
                    </TableCell>
                    <TableCell className="font-mono hidden sm:table-cell">{wash.licensePlate || '-'}</TableCell>
                    <TableCell>
                      <Badge variant="secondary" className="text-xs">
                        {vehicleTypeLabels[wash.vehicleType]}
                      </Badge>
                    </TableCell>
                    <TableCell className="hidden md:table-cell">{wash.serviceType}</TableCell>
                    <TableCell className="hidden lg:table-cell">{wash.employeeName}</TableCell>
                    <TableCell className="text-right font-semibold text-success whitespace-nowrap">
                      R$ {wash.price.toFixed(2)}
                    </TableCell>
                    <TableCell className="text-right text-muted-foreground hidden sm:table-cell">
                      R$ {wash.commission.toFixed(2)}
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => handleDeleteClick(wash.id)}
                        className="text-destructive hover:text-destructive h-8 w-8"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
