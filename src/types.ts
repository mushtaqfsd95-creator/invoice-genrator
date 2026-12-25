export type NavSection =
  | 'dashboard'
  | 'customers'
  | 'orders'
  | 'payments'
  | 'weekly'
  | 'monthly'
  | 'yearly'
  | 'invoices'
  | 'expenses'
  | 'analytics'
  | 'backup'
  | 'settings';

export type OrderStatus =
  | 'Pending'
  | 'In Production'
  | 'Ready'
  | 'Delivered'
  | 'Completed'
  | 'Cancelled';

export type PaymentMethod =
  | 'Cash'
  | 'Bank Transfer'
  | 'JazzCash'
  | 'EasyPaisa'
  | 'Other';

export type ExpenseCategory =
  | 'Fabric'
  | 'Labour'
  | 'Electricity'
  | 'Transportation'
  | 'Printing'
  | 'Packaging'
  | 'Rent'
  | 'Other Expenses';

export const ORDER_STATUSES: OrderStatus[] = [
  'Pending',
  'In Production',
  'Ready',
  'Delivered',
  'Completed',
  'Cancelled',
];

export const PAYMENT_METHODS: PaymentMethod[] = [
  'Cash',
  'Bank Transfer',
  'JazzCash',
  'EasyPaisa',
  'Other',
];

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Fabric',
  'Labour',
  'Electricity',
  'Transportation',
  'Printing',
  'Packaging',
  'Rent',
  'Other Expenses',
];

export const PRODUCT_SUGGESTIONS: string[] = [
  'Sports T-Shirt',
  'Trouser',
  'Tracksuit',
  'Sublimation Kit',
  'Cricket Uniform',
  'Football Kit',
  'Jacket',
  'Shirt Front',
  'Shirt Back',
  'Sleeves',
  'Hoodie',
  'Polo Shirt',
  'Shorts',
  'Compression Shirt',
  'Goalkeeper Kit',
];

export const PRODUCT_CATEGORIES: string[] = [
  'Sportswear',
  'Sublimation',
  'Team Kits',
  'Cut Parts',
  'Winter Wear',
  'Casual Wear',
  'Custom Work',
];

export interface Customer {
  id: string;
  ownerId: string;
  customerCode: string;
  name: string;
  businessName: string;
  phone: string;
  whatsapp: string;
  address: string;
  city: string;
  openingBalance: number;
  registrationDate: string;
  notes: string;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface OrderItem {
  id: string;
  productName: string;
  description: string;
  category: string;
  quantity: number;
  rate: number;
  costPerPiece?: number;
  total: number;
}

export interface Order {
  id: string;
  ownerId: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  orderDate: string;
  deliveryDate: string;
  items: OrderItem[];
  totalQuantity: number;
  totalAmount: number;
  totalCost: number;
  advancePayment: number;
  status: OrderStatus;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Payment {
  id: string;
  ownerId: string;
  paymentNumber: string;
  customerId: string;
  customerName: string;
  orderId: string;
  paymentDate: string;
  amount: number;
  method: PaymentMethod;
  reference: string;
  notes: string;
  isAdvance: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InvoiceItem {
  id: string;
  productName: string;
  description: string;
  quantity: number;
  rate: number;
  total: number;
}

export interface Invoice {
  id: string;
  ownerId: string;
  invoiceNumber: string;
  invoiceTitle: string;
  invoiceDate: string;
  dueDate: string;
  customerId: string;
  customerName: string;
  customerBusiness: string;
  customerPhone: string;
  customerAddress: string;
  orderId: string;
  items: InvoiceItem[];
  subtotal: number;
  previousBalance: number;
  paymentReceived: number;
  remainingBalance: number;
  notes: string;
  paymentInstructions: string;
  footer: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Expense {
  id: string;
  ownerId: string;
  title: string;
  category: ExpenseCategory;
  expenseDate: string;
  amount: number;
  method: PaymentMethod;
  description: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface BusinessSettings {
  ownerId: string;
  businessName: string;
  tagline: string;
  address: string;
  phone: string;
  whatsapp: string;
  email: string;
  currency: string;
  currencySymbol: string;
  invoiceTitle: string;
  invoicePrefix: string;
  orderPrefix: string;
  customerPrefix: string;
  paymentPrefix: string;
  nextInvoiceSeq: number;
  nextOrderSeq: number;
  nextCustomerSeq: number;
  nextPaymentSeq: number;
  defaultInvoiceNotes: string;
  defaultPaymentInstructions: string;
  defaultInvoiceFooter: string;
  businessInfo: string;
  lockPasscodeHash: string;
  lastBackupAt: string;
  productList?: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CustomerSummary {
  customer: Customer;
  totalOrdersCount: number;
  activeOrdersCount: number;
  totalOrdersAmount: number;
  totalPaid: number;
  pendingBalance: number;
  lastOrderDate: string;
  lastPaymentDate: string;
  hasOverdue: boolean;
}

export interface LedgerEntry {
  id: string;
  date: string;
  type: 'Opening' | 'Order' | 'Payment';
  reference: string;
  description: string;
  debit: number;
  credit: number;
  balance: number;
  linkedId?: string;
}

export interface BackupPayload {
  version: number;
  exportedAt: string;
  app: string;
  settings: Omit<BusinessSettings, 'ownerId' | 'createdAt' | 'updatedAt'> | null;
  logoDataUrl: string | null;
  customers: Omit<Customer, 'ownerId' | 'createdAt' | 'updatedAt'>[];
  orders: Omit<Order, 'ownerId' | 'createdAt' | 'updatedAt'>[];
  payments: Omit<Payment, 'ownerId' | 'createdAt' | 'updatedAt'>[];
  invoices: Omit<Invoice, 'ownerId' | 'createdAt' | 'updatedAt'>[];
  expenses: Omit<Expense, 'ownerId' | 'createdAt' | 'updatedAt'>[];
}
