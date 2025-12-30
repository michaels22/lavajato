import { useState, useMemo } from 'react';
import { Plus, Users, Trash2, Edit2, Car, DollarSign, Download, FileSpreadsheet, FileText } from 'lucide-react';
import { StatCard } from '@/components/dashboard/StatCard';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Progress } from '@/components/ui/progress';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useCarWashData } from '@/hooks/useCarWashData';
import { toast } from 'sonner';
import { exportToExcel, exportToPDF } from '@/utils/exportData';
import { PeriodFilter, PeriodType } from '@/components/dashboard/PeriodFilter';
import { subDays, subMonths, subYears, isAfter, parseISO } from 'date-fns';

export default function Employees() {
  const { employees, washes, addEmployee, updateEmployee, deleteEmployee } = useCarWashData();
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [saveConfirmOpen, setSaveConfirmOpen] = useState(false);
  const [employeeToDelete, setEmployeeToDelete] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    commissionRate: '',
  });
  const [period, setPeriod] = useState<PeriodType>('all');

  // Filter washes by period to calculate stats
  const filteredWashes = useMemo(() => {
    const now = new Date();
    let startDate: Date;

    switch (period) {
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
        return washes;
    }

    return washes.filter(wash => isAfter(parseISO(wash.date), startDate));
  }, [washes, period]);

  // Calculate employee stats based on filtered washes
  const employeeStats = useMemo(() => {
    return employees.map(emp => {
      const empWashes = filteredWashes.filter(w => w.employeeId === emp.id);
      const washesCount = empWashes.length;
      const totalCommission = empWashes.reduce((sum, w) => sum + (w.commission || 0), 0);
      return {
        ...emp,
        washesCount,
        totalCommission,
      };
    });
  }, [employees, filteredWashes]);

  const maxWashes = Math.max(...employeeStats.map(e => e.washesCount), 1);

  const handleSubmitClick = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.commissionRate) {
      toast.error('Preencha todos os campos');
      return;
    }

    if (editingId) {
      setSaveConfirmOpen(true);
    } else {
      confirmSave();
    }
  };

  const confirmSave = () => {
    if (editingId) {
      updateEmployee(editingId, {
        name: formData.name,
        commissionRate: parseFloat(formData.commissionRate),
      });
      toast.success('Funcionário atualizado!');
    } else {
      addEmployee({
        name: formData.name,
        commissionRate: parseFloat(formData.commissionRate),
      });
      toast.success('Funcionário adicionado!');
    }

    setFormData({ name: '', commissionRate: '' });
    setEditingId(null);
    setOpen(false);
    setSaveConfirmOpen(false);
  };

  const handleEdit = (id: string) => {
    const employee = employees.find(e => e.id === id);
    if (employee) {
      setFormData({
        name: employee.name,
        commissionRate: employee.commissionRate.toString(),
      });
      setEditingId(id);
      setOpen(true);
    }
  };

  const handleDeleteClick = (id: string) => {
    setEmployeeToDelete(id);
    setDeleteConfirmOpen(true);
  };

  const confirmDelete = () => {
    if (employeeToDelete) {
      deleteEmployee(employeeToDelete);
      toast.success('Funcionário removido!');
      setEmployeeToDelete(null);
    }
    setDeleteConfirmOpen(false);
  };

  const totalCommissions = employeeStats.reduce((sum, e) => sum + e.totalCommission, 0);
  const totalWashes = employeeStats.reduce((sum, e) => sum + e.washesCount, 0);

  const employeeColumns = [
    { header: 'Nome', key: 'name' },
    { header: 'Comissão (%)', key: 'commissionRate' },
    { header: 'Lavagens', key: 'washesCount' },
    { header: 'Total Comissões', key: 'totalCommission' },
  ];

  const exportData = employeeStats.map(e => ({
    name: e.name,
    commissionRate: e.commissionRate,
    washesCount: e.washesCount,
    totalCommission: e.totalCommission,
  }));

  const handleExportExcel = () => {
    exportToExcel(exportData, employeeColumns, 'funcionarios');
    toast.success('Arquivo Excel exportado!');
  };

  const handleExportPDF = () => {
    exportToPDF(exportData, employeeColumns, 'funcionarios', 'Relatório de Funcionários');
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
              Tem certeza que deseja excluir este funcionário? Esta ação não pode ser desfeita.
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

      {/* Save Confirmation Dialog */}
      <AlertDialog open={saveConfirmOpen} onOpenChange={setSaveConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirmar alterações</AlertDialogTitle>
            <AlertDialogDescription>
              Tem certeza que deseja salvar as alterações deste funcionário?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={confirmSave} className="gradient-primary">
              Salvar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between animate-fade-in">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">Funcionários</h1>
          <p className="text-sm sm:text-base text-muted-foreground">Gerencie sua equipe e comissões</p>
        </div>
        <div className="flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm">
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
          <Dialog open={open} onOpenChange={(o) => {
            setOpen(o);
            if (!o) {
              setEditingId(null);
              setFormData({ name: '', commissionRate: '' });
            }
          }}>
            <DialogTrigger asChild>
              <Button className="gradient-primary" size="sm">
                <Plus className="h-4 w-4 sm:mr-2" />
                <span className="hidden sm:inline">Novo Funcionário</span>
                <span className="sm:hidden">Novo</span>
              </Button>
            </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {editingId ? 'Editar Funcionário' : 'Adicionar Funcionário'}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmitClick} className="space-y-4">
              <div className="space-y-2">
                <Label>Nome</Label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Nome do funcionário"
                />
              </div>

              <div className="space-y-2">
                <Label>Taxa de Comissão (%)</Label>
                <Input
                  type="number"
                  step="0.1"
                  value={formData.commissionRate}
                  onChange={(e) => setFormData({ ...formData, commissionRate: e.target.value })}
                  placeholder="20"
                />
              </div>

              <Button type="submit" className="w-full gradient-primary">
                {editingId ? 'Salvar Alterações' : 'Adicionar Funcionário'}
              </Button>
            </form>
          </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-3">
        <StatCard
          title="Total de Funcionários"
          value={employees.length.toString()}
          icon={Users}
          variant="primary"
          delay={0}
        />
        <StatCard
          title="Total em Comissões"
          value={`R$ ${totalCommissions.toFixed(2)}`}
          icon={DollarSign}
          variant="success"
          delay={50}
        />
        <StatCard
          title="Lavagens Totais"
          value={totalWashes.toString()}
          icon={Car}
          variant="warning"
          delay={100}
        />
      </div>

      {/* Period Filter */}
      <div className="flex justify-center animate-fade-in">
        <PeriodFilter selected={period} onChange={setPeriod} />
      </div>

      {/* Table */}
      <Card className="animate-slide-up" style={{ animationDelay: '150ms' }}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" />
            Lista de Funcionários
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0 sm:p-6">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nome</TableHead>
                  <TableHead className="text-center">%</TableHead>
                  <TableHead className="text-center hidden sm:table-cell">Lavagens</TableHead>
                  <TableHead className="hidden md:table-cell">Desempenho</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {employeeStats.map((employee) => (
                  <TableRow key={employee.id}>
                    <TableCell className="font-medium">{employee.name}</TableCell>
                    <TableCell className="text-center">{employee.commissionRate}%</TableCell>
                    <TableCell className="text-center hidden sm:table-cell">{employee.washesCount}</TableCell>
                    <TableCell className="hidden md:table-cell">
                      <div className="flex items-center gap-2">
                        <Progress
                          value={(employee.washesCount / maxWashes) * 100}
                          className="h-2 w-24"
                        />
                        <span className="text-xs text-muted-foreground">
                          {((employee.washesCount / maxWashes) * 100).toFixed(0)}%
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right font-semibold text-success whitespace-nowrap">
                      R$ {employee.totalCommission.toFixed(2)}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleEdit(employee.id)}
                          className="h-8 w-8"
                        >
                          <Edit2 className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDeleteClick(employee.id)}
                          className="text-destructive hover:text-destructive h-8 w-8"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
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
