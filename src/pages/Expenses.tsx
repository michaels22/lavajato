import { useState, useMemo } from 'react';
import { Plus, Receipt, Trash2, Edit2, Home, Droplets, Zap, MoreHorizontal, RefreshCw, DollarSign, Download, FileSpreadsheet, FileText } from 'lucide-react';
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
import { Checkbox } from '@/components/ui/checkbox';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useCarWashData } from '@/hooks/useCarWashData';
import { expenseTypeLabels, Expense } from '@/types/carwash';
import { toast } from 'sonner';
import { PeriodFilter, PeriodType } from '@/components/dashboard/PeriodFilter';
import { subDays, subMonths, subYears, isAfter, parseISO, format } from 'date-fns';
import { exportToExcel, exportToPDF } from '@/utils/exportData';

const expenseIcons = {
  rent: Home,
  water: Droplets,
  energy: Zap,
  other: MoreHorizontal,
};

const expenseColors = {
  rent: 'gradient-primary',
  water: 'bg-blue-500',
  energy: 'gradient-warning',
  other: 'bg-muted',
};

export default function Expenses() {
  const { expenses, addExpense, updateExpense, deleteExpense } = useCarWashData();
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [period, setPeriod] = useState<PeriodType>('month');
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [saveConfirmOpen, setSaveConfirmOpen] = useState(false);
  const [expenseToDelete, setExpenseToDelete] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    type: 'rent' as Expense['type'],
    description: '',
    amount: '',
    date: new Date().toISOString().split('T')[0],
    isRecurring: false,
  });

  const filteredExpenses = useMemo(() => {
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
        return expenses;
    }

    return expenses.filter(expense => isAfter(parseISO(expense.date), startDate));
  }, [expenses, period]);

  const totalByType = filteredExpenses.reduce((acc, exp) => {
    acc[exp.type] = (acc[exp.type] || 0) + exp.amount;
    return acc;
  }, {} as Record<string, number>);

  const totalExpenses = filteredExpenses.reduce((sum, exp) => sum + exp.amount, 0);

  const handleSubmitClick = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.amount) {
      toast.error('Preencha o valor');
      return;
    }

    const amountValue = parseFloat(formData.amount);
    if (amountValue < 0) {
      toast.error('O valor não pode ser negativo');
      return;
    }

    if (editingId) {
      setSaveConfirmOpen(true);
    } else {
      confirmSave();
    }
  };

  const confirmSave = () => {
    const expenseData = {
      type: formData.type,
      description: formData.description,
      amount: parseFloat(formData.amount),
      date: formData.date,
      isRecurring: formData.isRecurring,
    };

    if (editingId) {
      updateExpense(editingId, expenseData);
      toast.success('Despesa atualizada!');
    } else {
      addExpense(expenseData);
      toast.success('Despesa adicionada!');
    }

    setFormData({ type: 'rent', description: '', amount: '', date: new Date().toISOString().split('T')[0], isRecurring: false });
    setEditingId(null);
    setOpen(false);
    setSaveConfirmOpen(false);
  };

  const handleEdit = (id: string) => {
    const expense = expenses.find(e => e.id === id);
    if (expense) {
      setFormData({
        type: expense.type,
        description: expense.description,
        amount: expense.amount.toString(),
        date: expense.date,
        isRecurring: expense.isRecurring || false,
      });
      setEditingId(id);
      setOpen(true);
    }
  };

  const handleDeleteClick = (id: string) => {
    setExpenseToDelete(id);
    setDeleteConfirmOpen(true);
  };

  const confirmDelete = () => {
    if (expenseToDelete) {
      deleteExpense(expenseToDelete);
      toast.success('Despesa removida!');
      setExpenseToDelete(null);
    }
    setDeleteConfirmOpen(false);
  };

  const expenseColumns = [
    { header: 'Data', key: 'formattedDate' },
    { header: 'Tipo', key: 'typeLabel' },
    { header: 'Descrição', key: 'description' },
    { header: 'Valor', key: 'amount' },
  ];

  const exportData = filteredExpenses.map(e => ({
    ...e,
    formattedDate: format(parseISO(e.date), 'dd/MM/yyyy'),
    typeLabel: expenseTypeLabels[e.type],
  }));

  const handleExportExcel = () => {
    exportToExcel(exportData, expenseColumns, 'despesas');
    toast.success('Arquivo Excel exportado!');
  };

  const handleExportPDF = () => {
    exportToPDF(exportData, expenseColumns, 'despesas', 'Relatório de Despesas');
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
              Tem certeza que deseja excluir esta despesa? Esta ação não pode ser desfeita.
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
              Tem certeza que deseja salvar as alterações desta despesa?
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
          <h1 className="text-2xl sm:text-3xl font-bold">Despesas</h1>
          <p className="text-sm sm:text-base text-muted-foreground">Controle seus gastos mensais</p>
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
              setFormData({ type: 'rent', description: '', amount: '', date: new Date().toISOString().split('T')[0], isRecurring: false });
            }
          }}>
            <DialogTrigger asChild>
              <Button className="gradient-primary" size="sm">
                <Plus className="h-4 w-4 sm:mr-2" />
                <span className="hidden sm:inline">Nova Despesa</span>
                <span className="sm:hidden">Nova</span>
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>
                  {editingId ? 'Editar Despesa' : 'Adicionar Despesa'}
                </DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmitClick} className="space-y-4">
                <div className="space-y-2">
                  <Label>Tipo de Despesa</Label>
                  <Select
                    value={formData.type}
                    onValueChange={(value) => setFormData({ ...formData, type: value as Expense['type'] })}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(expenseTypeLabels).map(([value, label]) => (
                        <SelectItem key={value} value={value}>
                          {label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Descrição</Label>
                  <Input
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    placeholder="Ex: Conta de água - Janeiro"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Valor (R$)</Label>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      value={formData.amount}
                      onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                      placeholder="0.00"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Data</Label>
                    <Input
                      type="date"
                      value={formData.date}
                      onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                    />
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="isRecurring"
                    checked={formData.isRecurring}
                    onCheckedChange={(checked) => setFormData({ ...formData, isRecurring: checked === true })}
                  />
                  <Label htmlFor="isRecurring" className="text-sm font-normal cursor-pointer">
                    Despesa fixa (conta todo mês)
                  </Label>
                </div>

                <Button type="submit" className="w-full gradient-primary">
                  {editingId ? 'Salvar Alterações' : 'Adicionar Despesa'}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Stats by Type */}
      <div className="grid gap-4 md:grid-cols-5">
        <StatCard
          title="Total Geral"
          value={`R$ ${totalExpenses.toFixed(2)}`}
          icon={DollarSign}
          variant="danger"
          delay={0}
        />
        <StatCard
          title={expenseTypeLabels.rent}
          value={`R$ ${(totalByType.rent || 0).toFixed(2)}`}
          icon={Home}
          variant="primary"
          delay={50}
        />
        <StatCard
          title={expenseTypeLabels.water}
          value={`R$ ${(totalByType.water || 0).toFixed(2)}`}
          icon={Droplets}
          variant="primary"
          delay={100}
        />
        <StatCard
          title={expenseTypeLabels.energy}
          value={`R$ ${(totalByType.energy || 0).toFixed(2)}`}
          icon={Zap}
          variant="warning"
          delay={150}
        />
        <StatCard
          title={expenseTypeLabels.other}
          value={`R$ ${(totalByType.other || 0).toFixed(2)}`}
          icon={MoreHorizontal}
          variant="default"
          delay={200}
        />
      </div>

      {/* Period Filter */}
      <div className="flex justify-center animate-fade-in">
        <PeriodFilter selected={period} onChange={setPeriod} />
      </div>

      {/* Table */}
      <Card className="animate-slide-up" style={{ animationDelay: '200ms' }}>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Receipt className="h-5 w-5 text-primary" />
            Histórico de Despesas
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0 sm:p-6">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead className="hidden sm:table-cell">Descrição</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredExpenses.map((expense) => {
                  const Icon = expenseIcons[expense.type];
                  return (
                    <TableRow key={expense.id}>
                      <TableCell className="text-xs sm:text-sm whitespace-nowrap">{expense.date.split('-').reverse().join('/')}</TableCell>
                      <TableCell>
                        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-1 sm:gap-2">
                          <Badge variant="secondary" className="flex w-fit items-center gap-1 text-xs">
                            <Icon className="h-3 w-3" />
                            <span className="hidden sm:inline">{expenseTypeLabels[expense.type]}</span>
                          </Badge>
                          {expense.isRecurring && (
                            <Badge variant="outline" className="flex w-fit items-center gap-1 text-primary border-primary text-xs">
                              <RefreshCw className="h-3 w-3" />
                              <span className="hidden sm:inline">Fixa</span>
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">{expense.description}</TableCell>
                      <TableCell className="text-right font-semibold text-destructive whitespace-nowrap">
                        R$ {expense.amount.toFixed(2)}
                      </TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleEdit(expense.id)}
                            className="h-8 w-8"
                          >
                            <Edit2 className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleDeleteClick(expense.id)}
                            className="text-destructive hover:text-destructive h-8 w-8"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
