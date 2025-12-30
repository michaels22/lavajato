import { useState, useMemo } from 'react';
import { Plus, Package, Trash2, Edit2, DollarSign, Download, FileSpreadsheet, FileText } from 'lucide-react';
import { StatCard } from '@/components/dashboard/StatCard';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Checkbox } from '@/components/ui/checkbox';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useCarWashData } from '@/hooks/useCarWashData';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { PeriodFilter, PeriodType } from '@/components/dashboard/PeriodFilter';
import { subDays, subMonths, subYears, isAfter, parseISO } from 'date-fns';
import { exportToExcel, exportToPDF } from '@/utils/exportData';

export default function Products() {
  const { products, addProduct, updateProduct, deleteProduct } = useCarWashData();
  const [open, setOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [period, setPeriod] = useState<PeriodType>('all');
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [saveConfirmOpen, setSaveConfirmOpen] = useState(false);
  const [productToDelete, setProductToDelete] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    cost: '',
    quantity: '',
    isFixed: false,
  });

  const filteredProducts = useMemo(() => {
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
        return products;
    }

    return products.filter(product => {
      if (!product.createdAt) return true;
      return isAfter(parseISO(product.createdAt), startDate);
    });
  }, [products, period]);

  const totalValue = filteredProducts.reduce((sum, p) => sum + p.cost * p.quantity, 0);

  const handleSubmitClick = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.cost || !formData.quantity) {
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
    const productData = {
      name: formData.name,
      cost: parseFloat(formData.cost),
      quantity: parseFloat(formData.quantity),
      unit: '',
      isFixed: formData.isFixed,
    };

    if (editingId) {
      updateProduct(editingId, productData);
      toast.success('Produto atualizado!');
    } else {
      addProduct(productData);
      toast.success('Produto adicionado!');
    }

    setFormData({ name: '', cost: '', quantity: '', isFixed: false });
    setEditingId(null);
    setOpen(false);
    setSaveConfirmOpen(false);
  };

  const handleEdit = (id: string) => {
    const product = products.find(p => p.id === id);
    if (product) {
      setFormData({
        name: product.name,
        cost: product.cost.toString(),
        quantity: product.quantity.toString(),
        isFixed: product.isFixed || false,
      });
      setEditingId(id);
      setOpen(true);
    }
  };

  const handleDeleteClick = (id: string) => {
    setProductToDelete(id);
    setDeleteConfirmOpen(true);
  };

  const confirmDelete = () => {
    if (productToDelete) {
      deleteProduct(productToDelete);
      toast.success('Produto removido!');
      setProductToDelete(null);
    }
    setDeleteConfirmOpen(false);
  };

  const productColumns = [
    { header: 'Produto', key: 'name' },
    { header: 'Quantidade', key: 'quantity' },
    { header: 'Custo Unitário', key: 'cost' },
    { header: 'Valor Total', key: 'totalValue' },
  ];

  const exportData = filteredProducts.map(p => ({
    ...p,
    totalValue: p.cost * p.quantity,
  }));

  const handleExportExcel = () => {
    exportToExcel(exportData, productColumns, 'produtos');
    toast.success('Arquivo Excel exportado!');
  };

  const handleExportPDF = () => {
    exportToPDF(exportData, productColumns, 'produtos', 'Relatório de Produtos');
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
              Tem certeza que deseja excluir este produto? Esta ação não pode ser desfeita.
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
              Tem certeza que deseja salvar as alterações deste produto?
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
          <h1 className="text-2xl sm:text-3xl font-bold">Produtos</h1>
          <p className="text-sm sm:text-base text-muted-foreground">Controle seu estoque e custos</p>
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
              setFormData({ name: '', cost: '', quantity: '', isFixed: false });
            }
          }}>
          <DialogTrigger asChild>
            <Button className="gradient-primary" size="sm">
              <Plus className="h-4 w-4 sm:mr-2" />
              <span className="hidden sm:inline">Novo Produto</span>
              <span className="sm:hidden">Novo</span>
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {editingId ? 'Editar Produto' : 'Adicionar Produto'}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmitClick} className="space-y-4">
              <div className="space-y-2">
                <Label>Nome do Produto</Label>
                <Input
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Ex: Shampoo Automotivo"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Custo Unitário (R$)</Label>
                  <Input
                    type="number"
                    step="0.01"
                    value={formData.cost}
                    onChange={(e) => setFormData({ ...formData, cost: e.target.value })}
                    placeholder="0.00"
                  />
                </div>
                <div className="space-y-2">
                  <Label>Quantidade</Label>
                  <Input
                    type="number"
                    value={formData.quantity}
                    onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                    placeholder="0"
                  />
                </div>
              </div>

              <Button type="submit" className="w-full gradient-primary">
                {editingId ? 'Salvar Alterações' : 'Adicionar Produto'}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
        </div>
      </div>

      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-2">
        <StatCard
          title="Total de Produtos"
          value={filteredProducts.length.toString()}
          icon={Package}
          variant="primary"
          delay={0}
        />
        <StatCard
          title="Custo Total dos Produtos"
          value={`R$ ${totalValue.toFixed(2)}`}
          icon={DollarSign}
          variant="danger"
          delay={50}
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
            <Package className="h-5 w-5 text-primary" />
            Lista de Produtos
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0 sm:p-6">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Produto</TableHead>
                  <TableHead className="text-center">Qtd</TableHead>
                  <TableHead className="text-right hidden sm:table-cell">Custo</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredProducts.map((product) => (
                  <TableRow key={product.id}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2">
                        <span className="truncate max-w-[120px] sm:max-w-none">{product.name}</span>
                        {product.isFixed && (
                          <Badge variant="secondary" className="text-xs">
                            Fixo
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-center">{product.quantity}</TableCell>
                    <TableCell className="text-right hidden sm:table-cell">
                      R$ {product.cost.toFixed(2)}
                    </TableCell>
                    <TableCell className="text-right font-semibold text-warning whitespace-nowrap">
                      R$ {(product.cost * product.quantity).toFixed(2)}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleEdit(product.id)}
                          className="h-8 w-8"
                        >
                          <Edit2 className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleDeleteClick(product.id)}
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
