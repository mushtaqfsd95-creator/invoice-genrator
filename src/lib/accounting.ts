import {
  Customer,
  CustomerSummary,
  Expense,
  LedgerEntry,
  Order,
  Payment,
} from '../types';
import { addDaysIso, todayIso } from './format';

/**
 * Single source of truth for customer balance accounting:
 * Total Pending = Opening Balance + Non-Cancelled Orders Total - Total Payments Received
 */
export function computeCustomerSummaries(
  customers: Customer[],
  orders: Order[],
  payments: Payment[]
): Map<string, CustomerSummary> {
  const map = new Map<string, CustomerSummary>();
  const today = todayIso();
  const overdueThreshold = addDaysIso(today, -15);

  for (const customer of customers) {
    map.set(customer.id, {
      customer,
      totalOrdersCount: 0,
      activeOrdersCount: 0,
      totalOrdersAmount: 0,
      totalPaid: 0,
      pendingBalance: customer.openingBalance || 0,
      lastOrderDate: '',
      lastPaymentDate: '',
      hasOverdue: false,
    });
  }

  for (const order of orders) {
    const entry = map.get(order.customerId);
    if (!entry) continue;
    entry.totalOrdersCount += 1;
    if (order.status !== 'Cancelled') {
      entry.activeOrdersCount += 1;
      entry.totalOrdersAmount += order.totalAmount || 0;
    }
    if (!entry.lastOrderDate || order.orderDate > entry.lastOrderDate) {
      entry.lastOrderDate = order.orderDate;
    }
  }

  for (const payment of payments) {
    const entry = map.get(payment.customerId);
    if (!entry) continue;
    entry.totalPaid += payment.amount || 0;
    if (!entry.lastPaymentDate || payment.paymentDate > entry.lastPaymentDate) {
      entry.lastPaymentDate = payment.paymentDate;
    }
  }

  for (const entry of map.values()) {
    entry.pendingBalance =
      (entry.customer.openingBalance || 0) +
      entry.totalOrdersAmount -
      entry.totalPaid;
    const latestActivity = entry.lastPaymentDate || entry.lastOrderDate || entry.customer.registrationDate;
    entry.hasOverdue =
      entry.pendingBalance > 0 && Boolean(latestActivity) && latestActivity < overdueThreshold;
  }

  return map;
}

export function getOrderPaidAmount(orderId: string, payments: Payment[]): number {
  return payments
    .filter((p) => p.orderId === orderId)
    .reduce((sum, p) => sum + (p.amount || 0), 0);
}

export function buildCustomerLedger(
  customer: Customer,
  orders: Order[],
  payments: Payment[],
  fromDate?: string,
  toDate?: string
): { entries: LedgerEntry[]; openingForPeriod: number; totalDebit: number; totalCredit: number; closingBalance: number } {
  const custOrders = orders.filter(
    (o) => o.customerId === customer.id && o.status !== 'Cancelled'
  );
  const custPayments = payments.filter((p) => p.customerId === customer.id);

  type RawEvent = {
    id: string;
    date: string;
    sortOrder: number;
    type: 'Order' | 'Payment';
    reference: string;
    description: string;
    debit: number;
    credit: number;
    linkedId: string;
  };

  const events: RawEvent[] = [];

  for (const o of custOrders) {
    const itemSummary =
      o.items && o.items.length > 0
        ? o.items.map((i) => `${i.productName} (${i.quantity})`).join(', ')
        : 'Manufacturing Order';
    events.push({
      id: `ord_${o.id}`,
      date: o.orderDate,
      sortOrder: 1,
      type: 'Order',
      reference: o.orderNumber,
      description: `${itemSummary} · ${o.status}`,
      debit: o.totalAmount || 0,
      credit: 0,
      linkedId: o.id,
    });
  }

  for (const p of custPayments) {
    events.push({
      id: `pay_${p.id}`,
      date: p.paymentDate,
      sortOrder: 2,
      type: 'Payment',
      reference: p.paymentNumber,
      description: `${p.method}${p.isAdvance ? ' (Advance)' : ''}${p.reference ? ` · Ref: ${p.reference}` : ''}`,
      debit: 0,
      credit: p.amount || 0,
      linkedId: p.id,
    });
  }

  events.sort((a, b) => {
    if (a.date !== b.date) return a.date.localeCompare(b.date);
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return a.reference.localeCompare(b.reference);
  });

  let openingForPeriod = customer.openingBalance || 0;
  const filteredEvents: RawEvent[] = [];

  for (const ev of events) {
    if (fromDate && ev.date < fromDate) {
      openingForPeriod += ev.debit - ev.credit;
    } else if (toDate && ev.date > toDate) {
      // After period end
    } else {
      filteredEvents.push(ev);
    }
  }

  const entries: LedgerEntry[] = [];
  let running = openingForPeriod;

  if (openingForPeriod !== 0 || fromDate) {
    entries.push({
      id: `open_${customer.id}`,
      date: fromDate || customer.registrationDate,
      type: 'Opening',
      reference: 'OPEN',
      description: fromDate ? 'Balance Brought Forward' : 'Advance Payment',
      debit: openingForPeriod > 0 ? openingForPeriod : 0,
      credit: openingForPeriod < 0 ? Math.abs(openingForPeriod) : 0,
      balance: running,
    });
  }

  let totalDebit = 0;
  let totalCredit = 0;

  for (const ev of filteredEvents) {
    totalDebit += ev.debit;
    totalCredit += ev.credit;
    running += ev.debit - ev.credit;
    entries.push({
      id: ev.id,
      date: ev.date,
      type: ev.type,
      reference: ev.reference,
      description: ev.description,
      debit: ev.debit,
      credit: ev.credit,
      balance: running,
      linkedId: ev.linkedId,
    });
  }

  return {
    entries,
    openingForPeriod,
    totalDebit,
    totalCredit,
    closingBalance: running,
  };
}

export function computeBusinessTotals(
  customers: Customer[],
  orders: Order[],
  payments: Payment[],
  expenses: Expense[]
) {
  const nonCancelled = orders.filter((o) => o.status !== 'Cancelled');
  const totalSales = nonCancelled.reduce((sum, o) => sum + (o.totalAmount || 0), 0);
  const totalCostEntered = nonCancelled.reduce((sum, o) => sum + (o.totalCost || 0), 0);
  const totalOpeningBalances = customers.reduce((sum, c) => sum + (c.openingBalance || 0), 0);
  const totalReceived = payments.reduce((sum, p) => sum + (p.amount || 0), 0);
  const totalOutstanding = totalOpeningBalances + totalSales - totalReceived;
  const totalExpenses = expenses.reduce((sum, e) => sum + (e.amount || 0), 0);
  const netProfit = totalSales - totalExpenses;
  const grossMarginEntered = totalCostEntered > 0 ? totalSales - totalCostEntered : null;

  return {
    totalCustomers: customers.length,
    activeCustomers: customers.filter((c) => c.isActive).length,
    totalOrders: orders.length,
    activeOrders: nonCancelled.length,
    totalSales,
    totalCostEntered,
    totalReceived,
    totalOutstanding,
    totalExpenses,
    netProfit,
    grossMarginEntered,
    collectionRate: totalSales + totalOpeningBalances > 0
      ? Math.min(100, Math.round((totalReceived / (totalSales + Math.max(0, totalOpeningBalances))) * 100))
      : 0,
  };
}

export function checkDuplicateCustomer(
  customers: Customer[],
  name: string,
  phone: string,
  excludeId?: string
): Customer | null {
  const normName = name.trim().toLowerCase();
  const normPhone = phone.replace(/[^\d]/g, '');
  for (const c of customers) {
    if (excludeId && c.id === excludeId) continue;
    const cPhone = c.phone.replace(/[^\d]/g, '');
    if (normPhone && normPhone.length >= 7 && cPhone && (cPhone === normPhone || cPhone.endsWith(normPhone.slice(-9)) || normPhone.endsWith(cPhone.slice(-9)))) {
      return c;
    }
    if (normName && normName.length >= 3 && c.name.trim().toLowerCase() === normName) {
      return c;
    }
  }
  return null;
}
