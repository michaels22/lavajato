export interface Product {
  id: string;
  name: string;
  cost: number;
  quantity: number;
  unit: string;
  isFixed?: boolean;
  createdAt?: string;
  // DB aliases
  is_fixed?: boolean;
  created_at?: string;
}

export interface Expense {
  id: string;
  type: 'rent' | 'water' | 'energy' | 'other';
  description?: string | null;
  amount: number;
  date: string;
  isRecurring?: boolean;
  // DB alias
  is_recurring?: boolean;
}

export interface Employee {
  id: string;
  name: string;
  commissionRate: number;
  totalCommission: number;
  washesCount: number;
  // DB alias
  commission_rate?: number;
}

export interface VehicleWash {
  id: string;
  vehicleType: 'car' | 'motorcycle' | 'truck' | 'suv' | 'van';
  licensePlate: string | null;
  serviceType: string;
  price: number;
  employeeId: string;
  employeeName: string;
  commission: number;
  date: string;
  productsUsed: { productId: string; quantity: number }[];
  // DB aliases
  vehicle_type?: 'car' | 'motorcycle' | 'truck' | 'suv' | 'van';
  license_plate?: string | null;
  service_type?: string;
  employee_id?: string;
}

export type VehicleTypeLabel = {
  [key in VehicleWash['vehicleType']]: string;
};

export const vehicleTypeLabels: VehicleTypeLabel = {
  car: 'Carro',
  motorcycle: 'Moto',
  truck: 'Caminhão',
  suv: 'SUV',
  van: 'Van',
};

export type ExpenseTypeLabel = {
  [key in Expense['type']]: string;
};

export const expenseTypeLabels: ExpenseTypeLabel = {
  rent: 'Aluguel',
  water: 'Água',
  energy: 'Energia',
  other: 'Outros',
};
