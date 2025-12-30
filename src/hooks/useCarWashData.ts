import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { toast } from 'sonner';

export interface Product {
  id: string;
  name: string;
  cost: number;
  quantity: number;
  unit: string;
  is_fixed?: boolean;
  created_at?: string;
  // Aliases for UI compatibility
  isFixed?: boolean;
  createdAt?: string;
}

export interface Expense {
  id: string;
  type: 'rent' | 'water' | 'energy' | 'other';
  description: string | null;
  amount: number;
  date: string;
  is_recurring?: boolean;
  // Alias for UI compatibility
  isRecurring?: boolean;
}

export interface Employee {
  id: string;
  name: string;
  commission_rate: number;
}

export interface VehicleWash {
  id: string;
  vehicle_type: 'car' | 'motorcycle' | 'truck' | 'suv' | 'van';
  license_plate: string | null;
  service_type: string;
  price: number;
  employee_id: string;
  commission: number;
  date: string;
}

// Derived types for UI compatibility - includes snake_case from DB and camelCase aliases
export interface EmployeeWithStats extends Employee {
  totalCommission: number;
  washesCount: number;
  // Alias for UI compatibility
  commissionRate: number;
}

export interface WashWithEmployee extends VehicleWash {
  employeeName: string;
  productsUsed: { productId: string; quantity: number }[];
  // Aliases for UI compatibility
  vehicleType: VehicleWash['vehicle_type'];
  licensePlate: string | null;
  serviceType: string;
  employeeId: string;
}

export function useCarWashData() {
  const { user } = useAuth();
  const [products, setProducts] = useState<Product[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [employees, setEmployees] = useState<EmployeeWithStats[]>([]);
  const [washes, setWashes] = useState<WashWithEmployee[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Fetch all data
  const fetchData = useCallback(async () => {
    if (!user) {
      setProducts([]);
      setExpenses([]);
      setEmployees([]);
      setWashes([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    try {
      // Fetch employees
      const { data: employeesData, error: employeesError } = await supabase
        .from('employees')
        .select('*')
        .order('name');

      if (employeesError) throw employeesError;

      // Fetch washes
      const { data: washesData, error: washesError } = await supabase
        .from('washes')
        .select('*')
        .order('date', { ascending: false });

      if (washesError) throw washesError;

      // Calculate employee stats from washes
      const employeeStats = new Map<string, { totalCommission: number; washesCount: number }>();
      (washesData || []).forEach(wash => {
        const current = employeeStats.get(wash.employee_id) || { totalCommission: 0, washesCount: 0 };
        employeeStats.set(wash.employee_id, {
          totalCommission: current.totalCommission + Number(wash.commission),
          washesCount: current.washesCount + 1,
        });
      });

      // Map employees with stats
      const employeesWithStats: EmployeeWithStats[] = (employeesData || []).map(emp => ({
        id: emp.id,
        name: emp.name,
        commission_rate: Number(emp.commission_rate),
        commissionRate: Number(emp.commission_rate), // alias
        totalCommission: employeeStats.get(emp.id)?.totalCommission || 0,
        washesCount: employeeStats.get(emp.id)?.washesCount || 0,
      }));

      // Create employee name map
      const employeeNameMap = new Map<string, string>();
      employeesWithStats.forEach(emp => employeeNameMap.set(emp.id, emp.name));

      // Map washes with employee names
      const washesWithEmployee: WashWithEmployee[] = (washesData || []).map(wash => ({
        id: wash.id,
        vehicle_type: wash.vehicle_type as WashWithEmployee['vehicle_type'],
        vehicleType: wash.vehicle_type as WashWithEmployee['vehicle_type'], // alias
        license_plate: wash.license_plate,
        licensePlate: wash.license_plate, // alias
        service_type: wash.service_type,
        serviceType: wash.service_type, // alias
        price: Number(wash.price),
        employee_id: wash.employee_id,
        employeeId: wash.employee_id, // alias
        commission: Number(wash.commission),
        date: wash.date,
        employeeName: employeeNameMap.get(wash.employee_id) || 'Desconhecido',
        productsUsed: [],
      }));

      // Fetch products
      const { data: productsData, error: productsError } = await supabase
        .from('products')
        .select('*')
        .order('name');

      if (productsError) throw productsError;

      // Fetch expenses
      const { data: expensesData, error: expensesError } = await supabase
        .from('expenses')
        .select('*')
        .order('date', { ascending: false });

      if (expensesError) throw expensesError;

      setEmployees(employeesWithStats);
      setWashes(washesWithEmployee);
      setProducts((productsData || []).map(p => ({
        id: p.id,
        name: p.name,
        cost: Number(p.cost),
        quantity: Number(p.quantity),
        unit: p.unit,
        is_fixed: p.is_fixed,
        isFixed: p.is_fixed, // alias
        created_at: p.created_at,
        createdAt: p.created_at, // alias
      })));
      setExpenses((expensesData || []).map(e => ({
        id: e.id,
        type: e.type as Expense['type'],
        description: e.description,
        amount: Number(e.amount),
        date: e.date,
        is_recurring: e.is_recurring,
        isRecurring: e.is_recurring, // alias
      })));
    } catch (error) {
      console.error('Error fetching data:', error);
      toast.error('Erro ao carregar dados');
    } finally {
      setIsLoading(false);
    }
  }, [user]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Calculate totals
  const totalRevenue = washes.reduce((sum, wash) => sum + wash.price, 0);
  const totalExpenses = expenses.reduce((sum, exp) => sum + exp.amount, 0);
  const totalProductCosts = products.reduce((sum, prod) => sum + prod.cost * prod.quantity, 0);
  const totalCommissions = washes.reduce((sum, wash) => sum + wash.commission, 0);
  const totalProfit = totalRevenue - totalExpenses - totalProductCosts - totalCommissions;

  // CRUD operations for Products
  const addProduct = async (product: Omit<Product, 'id'>) => {
    if (!user) return;
    
    const { error } = await supabase
      .from('products')
      .insert({
        user_id: user.id,
        name: product.name,
        cost: product.cost,
        quantity: product.quantity,
        unit: product.unit,
        is_fixed: product.is_fixed || false,
      });

    if (error) {
      console.error('Error adding product:', error);
      toast.error('Erro ao adicionar produto');
      return;
    }
    
    await fetchData();
    toast.success('Produto adicionado');
  };

  const updateProduct = async (id: string, product: Partial<Product>) => {
    const { error } = await supabase
      .from('products')
      .update({
        name: product.name,
        cost: product.cost,
        quantity: product.quantity,
        unit: product.unit,
        is_fixed: product.is_fixed,
      })
      .eq('id', id);

    if (error) {
      console.error('Error updating product:', error);
      toast.error('Erro ao atualizar produto');
      return;
    }
    
    await fetchData();
    toast.success('Produto atualizado');
  };

  const deleteProduct = async (id: string) => {
    const { error } = await supabase
      .from('products')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Error deleting product:', error);
      toast.error('Erro ao excluir produto');
      return;
    }
    
    await fetchData();
    toast.success('Produto excluído');
  };

  // CRUD operations for Expenses
  const addExpense = async (expense: Omit<Expense, 'id'>) => {
    if (!user) return;
    
    const { error } = await supabase
      .from('expenses')
      .insert({
        user_id: user.id,
        type: expense.type,
        description: expense.description,
        amount: expense.amount,
        date: expense.date,
        is_recurring: expense.is_recurring || false,
      });

    if (error) {
      console.error('Error adding expense:', error);
      toast.error('Erro ao adicionar despesa');
      return;
    }
    
    await fetchData();
    toast.success('Despesa adicionada');
  };

  const updateExpense = async (id: string, expense: Partial<Expense>) => {
    const { error } = await supabase
      .from('expenses')
      .update({
        type: expense.type,
        description: expense.description,
        amount: expense.amount,
        date: expense.date,
        is_recurring: expense.is_recurring,
      })
      .eq('id', id);

    if (error) {
      console.error('Error updating expense:', error);
      toast.error('Erro ao atualizar despesa');
      return;
    }
    
    await fetchData();
    toast.success('Despesa atualizada');
  };

  const deleteExpense = async (id: string) => {
    const { error } = await supabase
      .from('expenses')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Error deleting expense:', error);
      toast.error('Erro ao excluir despesa');
      return;
    }
    
    await fetchData();
    toast.success('Despesa excluída');
  };

  // CRUD operations for Employees
  const addEmployee = async (employee: { name: string; commissionRate: number }) => {
    if (!user) return;
    
    const { error } = await supabase
      .from('employees')
      .insert({
        user_id: user.id,
        name: employee.name,
        commission_rate: employee.commissionRate,
      });

    if (error) {
      console.error('Error adding employee:', error);
      toast.error('Erro ao adicionar funcionário');
      return;
    }
    
    await fetchData();
    toast.success('Funcionário adicionado');
  };

  const updateEmployee = async (id: string, employee: Partial<{ name: string; commissionRate: number }>) => {
    const updateData: Record<string, unknown> = {};
    if (employee.name !== undefined) updateData.name = employee.name;
    if (employee.commissionRate !== undefined) updateData.commission_rate = employee.commissionRate;
    
    const { error } = await supabase
      .from('employees')
      .update(updateData)
      .eq('id', id);

    if (error) {
      console.error('Error updating employee:', error);
      toast.error('Erro ao atualizar funcionário');
      return;
    }
    
    await fetchData();
    toast.success('Funcionário atualizado');
  };

  const deleteEmployee = async (id: string) => {
    const { error } = await supabase
      .from('employees')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Error deleting employee:', error);
      if (error.code === '23503') {
        toast.error('Não é possível excluir: funcionário possui lavagens registradas');
      } else {
        toast.error('Erro ao excluir funcionário');
      }
      return;
    }
    
    await fetchData();
    toast.success('Funcionário excluído');
  };

  // CRUD operations for Washes
  const addWash = async (wash: {
    vehicleType: string;
    licensePlate?: string;
    serviceType: string;
    price: number;
    employeeId: string;
    commission?: number;
    date: string;
    productsUsed?: { productId: string; quantity: number }[];
  }) => {
    if (!user) return;

    const employee = employees.find(e => e.id === wash.employeeId);
    if (!employee) {
      toast.error('Funcionário não encontrado');
      return;
    }

    const commission = wash.commission ?? (wash.price * employee.commission_rate) / 100;
    
    const { error } = await supabase
      .from('washes')
      .insert({
        user_id: user.id,
        employee_id: wash.employeeId,
        vehicle_type: wash.vehicleType,
        license_plate: wash.licensePlate || null,
        service_type: wash.serviceType,
        price: wash.price,
        commission: commission,
        date: wash.date,
      });

    if (error) {
      console.error('Error adding wash:', error);
      toast.error('Erro ao adicionar lavagem');
      return;
    }
    
    await fetchData();
    toast.success('Lavagem adicionada');
  };

  const deleteWash = async (id: string) => {
    const { error } = await supabase
      .from('washes')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Error deleting wash:', error);
      toast.error('Erro ao excluir lavagem');
      return;
    }
    
    await fetchData();
    toast.success('Lavagem excluída');
  };

  return {
    products,
    expenses,
    employees,
    washes,
    isLoading,
    totalRevenue,
    totalExpenses,
    totalProductCosts,
    totalCommissions,
    totalProfit,
    addProduct,
    updateProduct,
    deleteProduct,
    addExpense,
    updateExpense,
    deleteExpense,
    addEmployee,
    updateEmployee,
    deleteEmployee,
    addWash,
    deleteWash,
    refetch: fetchData,
  };
}
