import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from '../firebase';
import {
  BackupPayload,
  BusinessSettings,
  Customer,
  CustomerSummary,
  Expense,
  ExpenseCategory,
  Invoice,
  Order,
  OrderItem,
  OrderStatus,
  Payment,
  PaymentMethod,
  PRODUCT_SUGGESTIONS,
} from '../types';
import { computeBusinessTotals, computeCustomerSummaries } from '../lib/accounting';
import { clampStr, formatSequence, hashPasscode, makeId, todayIso } from '../lib/format';

function sanitizeProductList(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [...PRODUCT_SUGGESTIONS];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    const cleaned = clampStr(item.trim(), 120);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
    if (out.length >= 100) break;
  }
  return out;
}

export const DEFAULT_SETTINGS: Omit<BusinessSettings, 'ownerId' | 'createdAt' | 'updatedAt'> = {
  businessName: 'MZ HOSIERY',
  tagline: 'Sportswear & Clothing Manufacturing',
  address: 'Sialkot, Punjab, Pakistan',
  phone: '',
  whatsapp: '',
  email: '',
  currency: 'PKR',
  currencySymbol: 'Rs.',
  invoiceTitle: 'INVOICE',
  invoicePrefix: 'INV',
  orderPrefix: 'ORD',
  customerPrefix: 'CUST',
  paymentPrefix: 'PAY',
  nextInvoiceSeq: 1,
  nextOrderSeq: 1,
  nextCustomerSeq: 1,
  nextPaymentSeq: 1,
  defaultInvoiceNotes: 'Goods once manufactured as per approved specs are non-refundable.',
  defaultPaymentInstructions: 'Cash, Bank Transfer, JazzCash, or EasyPaisa accepted.',
  defaultInvoiceFooter: 'Thank you for choosing MZ HOSIERY — Quality Sportswear Manufacturing.',
  businessInfo: 'Custom team kits, sublimation jerseys, tracksuits, trousers, and cut-panel hosiery manufacturing.',
  lockPasscodeHash: '',
  lastBackupAt: '',
  productList: [...PRODUCT_SUGGESTIONS],
};

interface ToastMessage {
  id: string;
  text: string;
  tone: 'neutral' | 'error' | 'success';
}

interface BusinessContextValue {
  authReady: boolean;
  user: User | null;
  loadingData: boolean;
  syncError: string | null;
  isLocked: boolean;
  settings: BusinessSettings;
  logoDataUrl: string | null;
  customers: Customer[];
  orders: Order[];
  payments: Payment[];
  invoices: Invoice[];
  expenses: Expense[];
  customerSummaries: Map<string, CustomerSummary>;
  totals: ReturnType<typeof computeBusinessTotals>;
  toasts: ToastMessage[];
  dismissToast: (id: string) => void;
  notify: (text: string, tone?: 'neutral' | 'error' | 'success') => void;
  loginWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  unlockWithPasscode: (code: string) => Promise<boolean>;
  lockNow: () => void;
  refreshAll: () => Promise<void>;
  saveLogo: (dataUrl: string | null) => void;
  saveSettings: (updates: Partial<Omit<BusinessSettings, 'ownerId' | 'createdAt' | 'updatedAt'>>) => Promise<void>;
  saveCustomer: (
    data: Omit<Customer, 'id' | 'ownerId' | 'customerCode' | 'createdAt' | 'updatedAt'> & {
      id?: string;
      customerCode?: string;
    }
  ) => Promise<Customer>;
  toggleCustomerActive: (customer: Customer) => Promise<void>;
  deleteCustomer: (customerId: string) => Promise<void>;
  saveOrder: (input: {
    id?: string;
    orderNumber?: string;
    customerId: string;
    orderDate: string;
    deliveryDate: string;
    items: OrderItem[];
    advancePayment: number;
    advanceMethod?: PaymentMethod;
    advanceReference?: string;
    status: OrderStatus;
    notes: string;
  }) => Promise<Order>;
  updateOrderStatus: (order: Order, status: OrderStatus) => Promise<void>;
  deleteOrder: (orderId: string) => Promise<void>;
  savePayment: (input: {
    id?: string;
    paymentNumber?: string;
    customerId: string;
    orderId: string;
    paymentDate: string;
    amount: number;
    method: PaymentMethod;
    reference: string;
    notes: string;
    isAdvance: boolean;
  }) => Promise<Payment>;
  deletePayment: (paymentId: string) => Promise<void>;
  saveInvoice: (input: Omit<Invoice, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> & { id?: string }) => Promise<Invoice>;
  deleteInvoice: (invoiceId: string) => Promise<void>;
  saveExpense: (input: {
    id?: string;
    title: string;
    category: ExpenseCategory;
    expenseDate: string;
    amount: number;
    method: PaymentMethod;
    description: string;
  }) => Promise<Expense>;
  deleteExpense: (expenseId: string) => Promise<void>;
  buildBackupPayload: () => BackupPayload;
  recordBackupTimestamp: () => Promise<void>;
  restoreFromBackup: (payload: BackupPayload) => Promise<void>;
  loadSampleData: () => Promise<void>;
}

const BusinessContext = createContext<BusinessContextValue | null>(null);

function logoStorageKey(uid: string): string {
  return `mzhosiery_logo_${uid}`;
}

export function BusinessProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isLocked, setIsLocked] = useState(false);

  const [settings, setSettings] = useState<BusinessSettings>({
    ...DEFAULT_SETTINGS,
    ownerId: '',
  });
  const [logoDataUrl, setLogoDataUrl] = useState<string | null>(null);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((text: string, tone: 'neutral' | 'error' | 'success' = 'success') => {
    const id = makeId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, text, tone }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const loadAllForUser = useCallback(async (uid: string) => {
    setLoadingData(true);
    setSyncError(null);
    try {
      const savedLogo = localStorage.getItem(logoStorageKey(uid));
      setLogoDataUrl(savedLogo || null);

      const settingsPath = `users/${uid}/settings/business`;
      const settingsRef = doc(db, settingsPath);
      let loadedSettings: BusinessSettings;
      try {
        const settingsSnap = await getDoc(settingsRef);
        if (settingsSnap.exists()) {
          const rawData = settingsSnap.data() as BusinessSettings;
          loadedSettings = {
            ...DEFAULT_SETTINGS,
            ...rawData,
            productList: Array.isArray(rawData.productList)
              ? sanitizeProductList(rawData.productList)
              : [...PRODUCT_SUGGESTIONS],
            ownerId: uid,
          };
        } else {
          loadedSettings = {
            ...DEFAULT_SETTINGS,
            ownerId: uid,
            email: auth.currentUser?.email || '',
          };
          await setDoc(settingsRef, {
            ...loadedSettings,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, settingsPath);
      }
      setSettings(loadedSettings);
      if (loadedSettings.lockPasscodeHash) {
        const unlockedThisSession = sessionStorage.getItem(`mzhosiery_unlocked_${uid}`) === '1';
        setIsLocked(!unlockedThisSession);
      } else {
        setIsLocked(false);
      }

      const fetchCol = async <T extends { id: string }>(name: string): Promise<T[]> => {
        const path = `users/${uid}/${name}`;
        try {
          const q = query(
            collection(db, path),
            where('ownerId', '==', uid),
            limit(500)
          );
          const snap = await getDocs(q);
          return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<T, 'id'>) } as T));
        } catch (err) {
          handleFirestoreError(err, OperationType.LIST, path);
        }
      };

      const [cList, oList, pList, iList, eList] = await Promise.all([
        fetchCol<Customer>('customers'),
        fetchCol<Order>('orders'),
        fetchCol<Payment>('payments'),
        fetchCol<Invoice>('invoices'),
        fetchCol<Expense>('expenses'),
      ]);

      setCustomers(cList.sort((a, b) => a.customerCode.localeCompare(b.customerCode)));
      setOrders(oList.sort((a, b) => b.orderDate.localeCompare(a.orderDate) || b.orderNumber.localeCompare(a.orderNumber)));
      setPayments(pList.sort((a, b) => b.paymentDate.localeCompare(a.paymentDate) || b.paymentNumber.localeCompare(a.paymentNumber)));
      setInvoices(iList.sort((a, b) => b.invoiceDate.localeCompare(a.invoiceDate) || b.invoiceNumber.localeCompare(a.invoiceNumber)));
      setExpenses(eList.sort((a, b) => b.expenseDate.localeCompare(a.expenseDate)));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load business records.';
      setSyncError(msg);
      notify('Could not sync data from database.', 'error');
    } finally {
      setLoadingData(false);
    }
  }, [notify]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        void loadAllForUser(nextUser.uid);
      } else {
        setCustomers([]);
        setOrders([]);
        setPayments([]);
        setInvoices([]);
        setExpenses([]);
        setLogoDataUrl(null);
        setIsLocked(false);
        setSettings({ ...DEFAULT_SETTINGS, ownerId: '' });
      }
    });
    return unsub;
  }, [loadAllForUser]);

  const loginWithGoogle = useCallback(async () => {
    await signInWithPopup(auth, googleProvider);
  }, []);

  const logout = useCallback(async () => {
    if (user) {
      sessionStorage.removeItem(`mzhosiery_unlocked_${user.uid}`);
    }
    await signOut(auth);
  }, [user]);

  const unlockWithPasscode = useCallback(
    async (code: string): Promise<boolean> => {
      if (!user || !settings.lockPasscodeHash) return true;
      const hash = await hashPasscode(code);
      if (hash === settings.lockPasscodeHash) {
        sessionStorage.setItem(`mzhosiery_unlocked_${user.uid}`, '1');
        setIsLocked(false);
        return true;
      }
      return false;
    },
    [user, settings.lockPasscodeHash]
  );

  const lockNow = useCallback(() => {
    if (!user || !settings.lockPasscodeHash) return;
    sessionStorage.removeItem(`mzhosiery_unlocked_${user.uid}`);
    setIsLocked(true);
  }, [user, settings.lockPasscodeHash]);

  const refreshAll = useCallback(async () => {
    if (!user) return;
    await loadAllForUser(user.uid);
  }, [user, loadAllForUser]);

  const saveLogo = useCallback(
    (dataUrl: string | null) => {
      if (!user) return;
      if (dataUrl) {
        localStorage.setItem(logoStorageKey(user.uid), dataUrl);
      } else {
        localStorage.removeItem(logoStorageKey(user.uid));
      }
      setLogoDataUrl(dataUrl);
    },
    [user]
  );

  const saveSettings = useCallback(
    async (updates: Partial<Omit<BusinessSettings, 'ownerId' | 'createdAt' | 'updatedAt'>>) => {
      if (!user) throw new Error('Not signed in');
      const next: BusinessSettings = {
        ...settings,
        ...updates,
        ownerId: user.uid,
        businessName: clampStr(updates.businessName ?? settings.businessName, 120) || 'MZ HOSIERY',
        tagline: clampStr(updates.tagline ?? settings.tagline, 160),
        address: clampStr(updates.address ?? settings.address, 400),
        phone: clampStr(updates.phone ?? settings.phone, 40),
        whatsapp: clampStr(updates.whatsapp ?? settings.whatsapp, 40),
        email: clampStr(updates.email ?? settings.email, 160),
        currency: clampStr(updates.currency ?? settings.currency, 16) || 'PKR',
        currencySymbol: clampStr(updates.currencySymbol ?? settings.currencySymbol, 16) || 'Rs.',
        invoiceTitle: clampStr(updates.invoiceTitle ?? settings.invoiceTitle, 120) || 'INVOICE',
        invoicePrefix: clampStr(updates.invoicePrefix ?? settings.invoicePrefix, 16) || 'INV',
        orderPrefix: clampStr(updates.orderPrefix ?? settings.orderPrefix, 16) || 'ORD',
        customerPrefix: clampStr(updates.customerPrefix ?? settings.customerPrefix, 16) || 'CUST',
        paymentPrefix: clampStr(updates.paymentPrefix ?? settings.paymentPrefix, 16) || 'PAY',
        nextInvoiceSeq: Math.max(1, Math.floor(Number(updates.nextInvoiceSeq ?? settings.nextInvoiceSeq) || 1)),
        nextOrderSeq: Math.max(1, Math.floor(Number(updates.nextOrderSeq ?? settings.nextOrderSeq) || 1)),
        nextCustomerSeq: Math.max(1, Math.floor(Number(updates.nextCustomerSeq ?? settings.nextCustomerSeq) || 1)),
        nextPaymentSeq: Math.max(1, Math.floor(Number(updates.nextPaymentSeq ?? settings.nextPaymentSeq) || 1)),
        defaultInvoiceNotes: clampStr(updates.defaultInvoiceNotes ?? settings.defaultInvoiceNotes, 1000),
        defaultPaymentInstructions: clampStr(
          updates.defaultPaymentInstructions ?? settings.defaultPaymentInstructions,
          1000
        ),
        defaultInvoiceFooter: clampStr(updates.defaultInvoiceFooter ?? settings.defaultInvoiceFooter, 400),
        businessInfo: clampStr(updates.businessInfo ?? settings.businessInfo, 1000),
        lockPasscodeHash: clampStr(updates.lockPasscodeHash ?? settings.lockPasscodeHash, 128),
        lastBackupAt: clampStr(updates.lastBackupAt ?? settings.lastBackupAt, 40),
        productList: sanitizeProductList(
          updates.productList !== undefined ? updates.productList : settings.productList
        ),
      };
      const path = `users/${user.uid}/settings/business`;
      const ref = doc(db, path);
      const updatePayload = {
        businessName: next.businessName,
        tagline: next.tagline,
        address: next.address,
        phone: next.phone,
        whatsapp: next.whatsapp,
        email: next.email,
        currency: next.currency,
        currencySymbol: next.currencySymbol,
        invoiceTitle: next.invoiceTitle,
        invoicePrefix: next.invoicePrefix,
        orderPrefix: next.orderPrefix,
        customerPrefix: next.customerPrefix,
        paymentPrefix: next.paymentPrefix,
        nextInvoiceSeq: next.nextInvoiceSeq,
        nextOrderSeq: next.nextOrderSeq,
        nextCustomerSeq: next.nextCustomerSeq,
        nextPaymentSeq: next.nextPaymentSeq,
        defaultInvoiceNotes: next.defaultInvoiceNotes,
        defaultPaymentInstructions: next.defaultPaymentInstructions,
        defaultInvoiceFooter: next.defaultInvoiceFooter,
        businessInfo: next.businessInfo,
        lockPasscodeHash: next.lockPasscodeHash,
        lastBackupAt: next.lastBackupAt,
        productList: next.productList,
        updatedAt: serverTimestamp(),
      };
      try {
        const snap = await getDoc(ref);
        if (snap.exists()) {
          await updateDoc(ref, updatePayload);
        } else {
          await setDoc(ref, {
            ownerId: user.uid,
            ...updatePayload,
            createdAt: serverTimestamp(),
          });
        }
        setSettings(next);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [user, settings]
  );

  const saveCustomer = useCallback(
    async (
      data: Omit<Customer, 'id' | 'ownerId' | 'customerCode' | 'createdAt' | 'updatedAt'> & {
        id?: string;
        customerCode?: string;
      }
    ): Promise<Customer> => {
      if (!user) throw new Error('Not signed in');
      const isEdit = Boolean(data.id);
      const id = data.id || makeId('cust');
      const customerCode =
        data.customerCode || formatSequence(settings.customerPrefix, settings.nextCustomerSeq);
      const payload = {
        ownerId: user.uid,
        customerCode: clampStr(customerCode, 32),
        name: clampStr(data.name, 120),
        businessName: clampStr(data.businessName, 160),
        phone: clampStr(data.phone, 40),
        whatsapp: clampStr(data.whatsapp, 40),
        address: clampStr(data.address, 400),
        city: clampStr(data.city, 80),
        openingBalance: Number(data.openingBalance) || 0,
        registrationDate: data.registrationDate || todayIso(),
        notes: clampStr(data.notes, 1000),
        isActive: Boolean(data.isActive),
      };
      const path = `users/${user.uid}/customers/${id}`;
      try {
        if (isEdit) {
          await updateDoc(doc(db, path), {
            customerCode: payload.customerCode,
            name: payload.name,
            businessName: payload.businessName,
            phone: payload.phone,
            whatsapp: payload.whatsapp,
            address: payload.address,
            city: payload.city,
            openingBalance: payload.openingBalance,
            registrationDate: payload.registrationDate,
            notes: payload.notes,
            isActive: payload.isActive,
            updatedAt: serverTimestamp(),
          });
        } else {
          const batch = writeBatch(db);
          batch.set(doc(db, path), {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          batch.update(doc(db, `users/${user.uid}/settings/business`), {
            nextCustomerSeq: settings.nextCustomerSeq + 1,
            updatedAt: serverTimestamp(),
          });
          await batch.commit();
          setSettings((prev) => ({ ...prev, nextCustomerSeq: prev.nextCustomerSeq + 1 }));
        }
      } catch (err) {
        handleFirestoreError(err, isEdit ? OperationType.UPDATE : OperationType.CREATE, path);
      }

      const saved: Customer = { id, ...payload };
      setCustomers((prev) => {
        const next = isEdit ? prev.map((c) => (c.id === id ? saved : c)) : [...prev, saved];
        return next.sort((a, b) => a.customerCode.localeCompare(b.customerCode));
      });
      return saved;
    },
    [user, settings.customerPrefix, settings.nextCustomerSeq]
  );

  const toggleCustomerActive = useCallback(
    async (customer: Customer) => {
      await saveCustomer({ ...customer, isActive: !customer.isActive });
      notify(
        `${customer.name} marked ${!customer.isActive ? 'Active' : 'Inactive'}.`
      );
    },
    [saveCustomer, notify]
  );

  const deleteCustomer = useCallback(
    async (customerId: string) => {
      if (!user) throw new Error('Not signed in');
      const path = `users/${user.uid}/customers/${customerId}`;
      try {
        await deleteDoc(doc(db, path));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
      setCustomers((prev) => prev.filter((c) => c.id !== customerId));
    },
    [user]
  );

  const saveOrder = useCallback(
    async (input: {
      id?: string;
      orderNumber?: string;
      customerId: string;
      orderDate: string;
      deliveryDate: string;
      items: OrderItem[];
      advancePayment: number;
      advanceMethod?: PaymentMethod;
      advanceReference?: string;
      status: OrderStatus;
      notes: string;
    }): Promise<Order> => {
      if (!user) throw new Error('Not signed in');
      const customer = customers.find((c) => c.id === input.customerId);
      if (!customer) throw new Error('Please select a valid customer.');

      const isEdit = Boolean(input.id);
      const id = input.id || makeId('ord');
      const orderNumber =
        input.orderNumber || formatSequence(settings.orderPrefix, settings.nextOrderSeq);

      const cleanItems: OrderItem[] = input.items
        .slice(0, 50)
        .filter((item) => item.productName.trim().length > 0)
        .map((item) => {
          const qty = Math.max(0, Number(item.quantity) || 0);
          const rate = Math.max(0, Number(item.rate) || 0);
          const hasCost =
            item.costPerPiece !== undefined &&
            item.costPerPiece !== null &&
            Number.isFinite(Number(item.costPerPiece)) &&
            Number(item.costPerPiece) >= 0;
          const base: OrderItem = {
            id: item.id || makeId('item'),
            productName: clampStr(item.productName, 120),
            description: clampStr(item.description, 240),
            category: clampStr(item.category || 'Sportswear', 60),
            quantity: qty,
            rate,
            total: qty * rate,
          };
          if (hasCost) base.costPerPiece = Number(item.costPerPiece);
          return base;
        });

      if (cleanItems.length === 0) {
        throw new Error('Add at least one product line item.');
      }

      const totalQuantity = cleanItems.reduce((sum, i) => sum + i.quantity, 0);
      const totalAmount = cleanItems.reduce((sum, i) => sum + i.total, 0);
      const totalCost = cleanItems.reduce(
        (sum, i) => sum + (i.costPerPiece !== undefined ? i.costPerPiece * i.quantity : 0),
        0
      );
      const advanceAmount = Math.max(0, Number(input.advancePayment) || 0);

      const payload = {
        ownerId: user.uid,
        orderNumber: clampStr(orderNumber, 40),
        customerId: customer.id,
        customerName: clampStr(customer.name, 120),
        orderDate: input.orderDate || todayIso(),
        deliveryDate: input.deliveryDate || '',
        items: cleanItems,
        totalQuantity,
        totalAmount,
        totalCost,
        advancePayment: advanceAmount,
        status: input.status,
        notes: clampStr(input.notes, 1000),
      };

      const orderPath = `users/${user.uid}/orders/${id}`;
      let createdAdvancePayment: Payment | null = null;

      try {
        if (isEdit) {
          await updateDoc(doc(db, orderPath), {
            orderNumber: payload.orderNumber,
            customerId: payload.customerId,
            customerName: payload.customerName,
            orderDate: payload.orderDate,
            deliveryDate: payload.deliveryDate,
            items: payload.items,
            totalQuantity: payload.totalQuantity,
            totalAmount: payload.totalAmount,
            totalCost: payload.totalCost,
            advancePayment: payload.advancePayment,
            status: payload.status,
            notes: payload.notes,
            updatedAt: serverTimestamp(),
          });
        } else {
          const batch = writeBatch(db);
          batch.set(doc(db, orderPath), {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });

          let nextOrderSeq = settings.nextOrderSeq + 1;
          let nextPaymentSeq = settings.nextPaymentSeq;

          if (advanceAmount > 0) {
            const payId = makeId('pay');
            const payNum = formatSequence(settings.paymentPrefix, nextPaymentSeq);
            nextPaymentSeq += 1;
            const advData = {
              ownerId: user.uid,
              paymentNumber: payNum,
              customerId: customer.id,
              customerName: clampStr(customer.name, 120),
              orderId: id,
              paymentDate: payload.orderDate,
              amount: advanceAmount,
              method: input.advanceMethod || ('Cash' as PaymentMethod),
              reference: clampStr(input.advanceReference || '', 120),
              notes: clampStr(`Advance payment for ${payload.orderNumber}`, 1000),
              isAdvance: true,
            };
            batch.set(doc(db, `users/${user.uid}/payments/${payId}`), {
              ...advData,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            createdAdvancePayment = { id: payId, ...advData };
          }

          batch.update(doc(db, `users/${user.uid}/settings/business`), {
            nextOrderSeq,
            nextPaymentSeq,
            updatedAt: serverTimestamp(),
          });

          await batch.commit();
          setSettings((prev) => ({
            ...prev,
            nextOrderSeq,
            nextPaymentSeq,
          }));
        }
      } catch (err) {
        handleFirestoreError(err, isEdit ? OperationType.UPDATE : OperationType.CREATE, orderPath);
      }

      const savedOrder: Order = { id, ...payload };
      setOrders((prev) => {
        const next = isEdit ? prev.map((o) => (o.id === id ? savedOrder : o)) : [savedOrder, ...prev];
        return next.sort((a, b) => b.orderDate.localeCompare(a.orderDate) || b.orderNumber.localeCompare(a.orderNumber));
      });
      if (createdAdvancePayment) {
        setPayments((prev) =>
          [createdAdvancePayment!, ...prev].sort(
            (a, b) => b.paymentDate.localeCompare(a.paymentDate) || b.paymentNumber.localeCompare(a.paymentNumber)
          )
        );
      }
      return savedOrder;
    },
    [user, customers, settings]
  );

  const updateOrderStatus = useCallback(
    async (order: Order, status: OrderStatus) => {
      if (!user) throw new Error('Not signed in');
      const path = `users/${user.uid}/orders/${order.id}`;
      try {
        await updateDoc(doc(db, path), {
          status,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
      setOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, status } : o)));
    },
    [user]
  );

  const deleteOrder = useCallback(
    async (orderId: string) => {
      if (!user) throw new Error('Not signed in');
      const path = `users/${user.uid}/orders/${orderId}`;
      try {
        await deleteDoc(doc(db, path));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
      setOrders((prev) => prev.filter((o) => o.id !== orderId));
    },
    [user]
  );

  const savePayment = useCallback(
    async (input: {
      id?: string;
      paymentNumber?: string;
      customerId: string;
      orderId: string;
      paymentDate: string;
      amount: number;
      method: PaymentMethod;
      reference: string;
      notes: string;
      isAdvance: boolean;
    }): Promise<Payment> => {
      if (!user) throw new Error('Not signed in');
      const customer = customers.find((c) => c.id === input.customerId);
      if (!customer) throw new Error('Please select a valid customer.');
      const amount = Number(input.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        throw new Error('Payment amount must be greater than zero.');
      }

      const isEdit = Boolean(input.id);
      const id = input.id || makeId('pay');
      const paymentNumber =
        input.paymentNumber || formatSequence(settings.paymentPrefix, settings.nextPaymentSeq);

      const payload = {
        ownerId: user.uid,
        paymentNumber: clampStr(paymentNumber, 40),
        customerId: customer.id,
        customerName: clampStr(customer.name, 120),
        orderId: clampStr(input.orderId || '', 128),
        paymentDate: input.paymentDate || todayIso(),
        amount,
        method: input.method,
        reference: clampStr(input.reference, 120),
        notes: clampStr(input.notes, 1000),
        isAdvance: Boolean(input.isAdvance),
      };

      const path = `users/${user.uid}/payments/${id}`;
      try {
        if (isEdit) {
          await updateDoc(doc(db, path), {
            paymentNumber: payload.paymentNumber,
            customerId: payload.customerId,
            customerName: payload.customerName,
            orderId: payload.orderId,
            paymentDate: payload.paymentDate,
            amount: payload.amount,
            method: payload.method,
            reference: payload.reference,
            notes: payload.notes,
            isAdvance: payload.isAdvance,
            updatedAt: serverTimestamp(),
          });
        } else {
          const batch = writeBatch(db);
          batch.set(doc(db, path), {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          batch.update(doc(db, `users/${user.uid}/settings/business`), {
            nextPaymentSeq: settings.nextPaymentSeq + 1,
            updatedAt: serverTimestamp(),
          });
          await batch.commit();
          setSettings((prev) => ({ ...prev, nextPaymentSeq: prev.nextPaymentSeq + 1 }));
        }
      } catch (err) {
        handleFirestoreError(err, isEdit ? OperationType.UPDATE : OperationType.CREATE, path);
      }

      const saved: Payment = { id, ...payload };
      setPayments((prev) => {
        const next = isEdit ? prev.map((p) => (p.id === id ? saved : p)) : [saved, ...prev];
        return next.sort(
          (a, b) => b.paymentDate.localeCompare(a.paymentDate) || b.paymentNumber.localeCompare(a.paymentNumber)
        );
      });
      return saved;
    },
    [user, customers, settings.paymentPrefix, settings.nextPaymentSeq]
  );

  const deletePayment = useCallback(
    async (paymentId: string) => {
      if (!user) throw new Error('Not signed in');
      const path = `users/${user.uid}/payments/${paymentId}`;
      try {
        await deleteDoc(doc(db, path));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
      setPayments((prev) => prev.filter((p) => p.id !== paymentId));
    },
    [user]
  );

  const saveInvoice = useCallback(
    async (input: Omit<Invoice, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'> & { id?: string }): Promise<Invoice> => {
      if (!user) throw new Error('Not signed in');
      const isEdit = Boolean(input.id);
      const id = input.id || makeId('inv');

      const cleanItems = input.items.slice(0, 50).map((item) => ({
        id: item.id || makeId('invitem'),
        productName: clampStr(item.productName, 120),
        description: clampStr(item.description, 240),
        quantity: Math.max(0, Number(item.quantity) || 0),
        rate: Math.max(0, Number(item.rate) || 0),
        total: Math.max(0, Number(item.quantity) || 0) * Math.max(0, Number(item.rate) || 0),
      }));

      const payload = {
        ownerId: user.uid,
        invoiceNumber: clampStr(input.invoiceNumber, 40),
        invoiceTitle: clampStr(input.invoiceTitle || 'INVOICE', 120),
        invoiceDate: input.invoiceDate || todayIso(),
        dueDate: input.dueDate || '',
        customerId: input.customerId,
        customerName: clampStr(input.customerName, 120),
        customerBusiness: clampStr(input.customerBusiness, 160),
        customerPhone: clampStr(input.customerPhone, 40),
        customerAddress: clampStr(input.customerAddress, 400),
        orderId: clampStr(input.orderId || '', 128),
        items: cleanItems,
        subtotal: Math.max(0, Number(input.subtotal) || 0),
        previousBalance: Number(input.previousBalance) || 0,
        paymentReceived: Math.max(0, Number(input.paymentReceived) || 0),
        remainingBalance: Number(input.remainingBalance) || 0,
        notes: clampStr(input.notes, 1000),
        paymentInstructions: clampStr(input.paymentInstructions, 1000),
        footer: clampStr(input.footer, 400),
      };

      const path = `users/${user.uid}/invoices/${id}`;
      try {
        if (isEdit) {
          await updateDoc(doc(db, path), {
            invoiceNumber: payload.invoiceNumber,
            invoiceTitle: payload.invoiceTitle,
            invoiceDate: payload.invoiceDate,
            dueDate: payload.dueDate,
            customerId: payload.customerId,
            customerName: payload.customerName,
            customerBusiness: payload.customerBusiness,
            customerPhone: payload.customerPhone,
            customerAddress: payload.customerAddress,
            orderId: payload.orderId,
            items: payload.items,
            subtotal: payload.subtotal,
            previousBalance: payload.previousBalance,
            paymentReceived: payload.paymentReceived,
            remainingBalance: payload.remainingBalance,
            notes: payload.notes,
            paymentInstructions: payload.paymentInstructions,
            footer: payload.footer,
            updatedAt: serverTimestamp(),
          });
        } else {
          const batch = writeBatch(db);
          batch.set(doc(db, path), {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          batch.update(doc(db, `users/${user.uid}/settings/business`), {
            nextInvoiceSeq: settings.nextInvoiceSeq + 1,
            updatedAt: serverTimestamp(),
          });
          await batch.commit();
          setSettings((prev) => ({ ...prev, nextInvoiceSeq: prev.nextInvoiceSeq + 1 }));
        }
      } catch (err) {
        handleFirestoreError(err, isEdit ? OperationType.UPDATE : OperationType.CREATE, path);
      }

      const saved: Invoice = { id, ...payload };
      setInvoices((prev) => {
        const next = isEdit ? prev.map((inv) => (inv.id === id ? saved : inv)) : [saved, ...prev];
        return next.sort(
          (a, b) => b.invoiceDate.localeCompare(a.invoiceDate) || b.invoiceNumber.localeCompare(a.invoiceNumber)
        );
      });
      return saved;
    },
    [user, settings.nextInvoiceSeq]
  );

  const deleteInvoice = useCallback(
    async (invoiceId: string) => {
      if (!user) throw new Error('Not signed in');
      const path = `users/${user.uid}/invoices/${invoiceId}`;
      try {
        await deleteDoc(doc(db, path));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
      setInvoices((prev) => prev.filter((i) => i.id !== invoiceId));
    },
    [user]
  );

  const saveExpense = useCallback(
    async (input: {
      id?: string;
      title: string;
      category: ExpenseCategory;
      expenseDate: string;
      amount: number;
      method: PaymentMethod;
      description: string;
    }): Promise<Expense> => {
      if (!user) throw new Error('Not signed in');
      const amount = Number(input.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        throw new Error('Expense amount must be greater than zero.');
      }
      const isEdit = Boolean(input.id);
      const id = input.id || makeId('exp');
      const payload = {
        ownerId: user.uid,
        title: clampStr(input.title, 160),
        category: input.category,
        expenseDate: input.expenseDate || todayIso(),
        amount,
        method: input.method,
        description: clampStr(input.description, 1000),
      };
      const path = `users/${user.uid}/expenses/${id}`;
      try {
        if (isEdit) {
          await updateDoc(doc(db, path), {
            title: payload.title,
            category: payload.category,
            expenseDate: payload.expenseDate,
            amount: payload.amount,
            method: payload.method,
            description: payload.description,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, path), {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, isEdit ? OperationType.UPDATE : OperationType.CREATE, path);
      }

      const saved: Expense = { id, ...payload };
      setExpenses((prev) => {
        const next = isEdit ? prev.map((e) => (e.id === id ? saved : e)) : [saved, ...prev];
        return next.sort((a, b) => b.expenseDate.localeCompare(a.expenseDate));
      });
      return saved;
    },
    [user]
  );

  const deleteExpense = useCallback(
    async (expenseId: string) => {
      if (!user) throw new Error('Not signed in');
      const path = `users/${user.uid}/expenses/${expenseId}`;
      try {
        await deleteDoc(doc(db, path));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
      setExpenses((prev) => prev.filter((e) => e.id !== expenseId));
    },
    [user]
  );

  const buildBackupPayload = useCallback((): BackupPayload => {
    const stripMeta = <T extends Record<string, unknown>>(obj: T) => {
      const { ownerId: _o, createdAt: _c, updatedAt: _u, ...rest } = obj;
      return rest;
    };
    return {
      version: 1,
      exportedAt: new Date().toISOString(),
      app: 'MZ HOSIERY – Smart Business Management System',
      settings: stripMeta(settings as unknown as Record<string, unknown>) as BackupPayload['settings'],
      logoDataUrl,
      customers: customers.map((c) => stripMeta(c as unknown as Record<string, unknown>)) as BackupPayload['customers'],
      orders: orders.map((o) => stripMeta(o as unknown as Record<string, unknown>)) as BackupPayload['orders'],
      payments: payments.map((p) => stripMeta(p as unknown as Record<string, unknown>)) as BackupPayload['payments'],
      invoices: invoices.map((i) => stripMeta(i as unknown as Record<string, unknown>)) as BackupPayload['invoices'],
      expenses: expenses.map((e) => stripMeta(e as unknown as Record<string, unknown>)) as BackupPayload['expenses'],
    };
  }, [settings, logoDataUrl, customers, orders, payments, invoices, expenses]);

  const recordBackupTimestamp = useCallback(async () => {
    await saveSettings({ lastBackupAt: new Date().toISOString() });
  }, [saveSettings]);

  const restoreFromBackup = useCallback(
    async (payload: BackupPayload) => {
      if (!user) throw new Error('Not signed in');
      const uid = user.uid;

      const safeId = (raw: string | undefined, prefix: string) =>
        raw && /^[a-zA-Z0-9_\-]+$/.test(raw) && raw.length <= 128 ? raw : makeId(prefix);

      const idMap = new Map<string, string>();
      const ops: Array<{ path: string; data: Record<string, unknown> }> = [];

      for (const c of payload.customers || []) {
        const nid = safeId(c.id, 'cust');
        idMap.set(c.id, nid);
        ops.push({
          path: `users/${uid}/customers/${nid}`,
          data: {
            ownerId: uid,
            customerCode: clampStr(c.customerCode, 32) || 'CUST-0001',
            name: clampStr(c.name, 120) || 'Customer',
            businessName: clampStr(c.businessName, 160),
            phone: clampStr(c.phone, 40),
            whatsapp: clampStr(c.whatsapp, 40),
            address: clampStr(c.address, 400),
            city: clampStr(c.city, 80),
            openingBalance: Number(c.openingBalance) || 0,
            registrationDate: /^\d{4}-\d{2}-\d{2}$/.test(c.registrationDate) ? c.registrationDate : todayIso(),
            notes: clampStr(c.notes, 1000),
            isActive: Boolean(c.isActive),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        });
      }

      for (const o of payload.orders || []) {
        const cid = idMap.get(o.customerId);
        if (!cid) continue;
        const oid = safeId(o.id, 'ord');
        ops.push({
          path: `users/${uid}/orders/${oid}`,
          data: {
            ownerId: uid,
            orderNumber: clampStr(o.orderNumber, 40) || 'ORD-0001',
            customerId: cid,
            customerName: clampStr(o.customerName, 120) || 'Customer',
            orderDate: /^\d{4}-\d{2}-\d{2}$/.test(o.orderDate) ? o.orderDate : todayIso(),
            deliveryDate: o.deliveryDate && /^\d{4}-\d{2}-\d{2}$/.test(o.deliveryDate) ? o.deliveryDate : '',
            items: (o.items || []).slice(0, 50),
            totalQuantity: Math.max(0, Number(o.totalQuantity) || 0),
            totalAmount: Math.max(0, Number(o.totalAmount) || 0),
            totalCost: Math.max(0, Number(o.totalCost) || 0),
            advancePayment: Math.max(0, Number(o.advancePayment) || 0),
            status: o.status || 'Pending',
            notes: clampStr(o.notes, 1000),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        });
      }

      for (const p of payload.payments || []) {
        const cid = idMap.get(p.customerId);
        if (!cid) continue;
        const pid = safeId(p.id, 'pay');
        ops.push({
          path: `users/${uid}/payments/${pid}`,
          data: {
            ownerId: uid,
            paymentNumber: clampStr(p.paymentNumber, 40) || 'PAY-0001',
            customerId: cid,
            customerName: clampStr(p.customerName, 120) || 'Customer',
            orderId: clampStr(p.orderId || '', 128),
            paymentDate: /^\d{4}-\d{2}-\d{2}$/.test(p.paymentDate) ? p.paymentDate : todayIso(),
            amount: Math.max(1, Number(p.amount) || 1),
            method: p.method || 'Cash',
            reference: clampStr(p.reference, 120),
            notes: clampStr(p.notes, 1000),
            isAdvance: Boolean(p.isAdvance),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        });
      }

      for (const inv of payload.invoices || []) {
        const cid = idMap.get(inv.customerId);
        if (!cid) continue;
        const iid = safeId(inv.id, 'inv');
        ops.push({
          path: `users/${uid}/invoices/${iid}`,
          data: {
            ownerId: uid,
            invoiceNumber: clampStr(inv.invoiceNumber, 40) || 'INV-0001',
            invoiceTitle: clampStr(inv.invoiceTitle, 120) || 'INVOICE',
            invoiceDate: /^\d{4}-\d{2}-\d{2}$/.test(inv.invoiceDate) ? inv.invoiceDate : todayIso(),
            dueDate: inv.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(inv.dueDate) ? inv.dueDate : '',
            customerId: cid,
            customerName: clampStr(inv.customerName, 120) || 'Customer',
            customerBusiness: clampStr(inv.customerBusiness, 160),
            customerPhone: clampStr(inv.customerPhone, 40),
            customerAddress: clampStr(inv.customerAddress, 400),
            orderId: clampStr(inv.orderId || '', 128),
            items: (inv.items || []).slice(0, 50),
            subtotal: Math.max(0, Number(inv.subtotal) || 0),
            previousBalance: Number(inv.previousBalance) || 0,
            paymentReceived: Math.max(0, Number(inv.paymentReceived) || 0),
            remainingBalance: Number(inv.remainingBalance) || 0,
            notes: clampStr(inv.notes, 1000),
            paymentInstructions: clampStr(inv.paymentInstructions, 1000),
            footer: clampStr(inv.footer, 400),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        });
      }

      for (const e of payload.expenses || []) {
        const eid = safeId(e.id, 'exp');
        ops.push({
          path: `users/${uid}/expenses/${eid}`,
          data: {
            ownerId: uid,
            title: clampStr(e.title, 160) || 'Expense',
            category: e.category || 'Other Expenses',
            expenseDate: /^\d{4}-\d{2}-\d{2}$/.test(e.expenseDate) ? e.expenseDate : todayIso(),
            amount: Math.max(1, Number(e.amount) || 1),
            method: e.method || 'Cash',
            description: clampStr(e.description, 1000),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          },
        });
      }

      // Commit in chunks of 400 (Firestore batch limit is 500)
      for (let i = 0; i < ops.length; i += 400) {
        const batch = writeBatch(db);
        for (const op of ops.slice(i, i + 400)) {
          batch.set(doc(db, op.path), op.data);
        }
        await batch.commit();
      }

      if (payload.settings) {
        await saveSettings(payload.settings);
      }
      if (payload.logoDataUrl) {
        saveLogo(payload.logoDataUrl);
      }

      await loadAllForUser(uid);
      notify(`Restored ${ops.length} records from backup.`);
    },
    [user, saveSettings, saveLogo, loadAllForUser, notify]
  );

  // Explicit user-triggered sample seed (<= 10 docs total)
  const loadSampleData = useCallback(async () => {
    if (!user) return;
    if (customers.length > 0) {
      notify('Sample data can only be loaded into an empty account.', 'error');
      return;
    }
    const uid = user.uid;
    const today = todayIso();
    const d = (offset: number) => {
      const dt = new Date(`${today}T00:00:00`);
      dt.setDate(dt.getDate() + offset);
      return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
    };

    const batch = writeBatch(db);
    const c1 = 'cust_sample_1';
    const c2 = 'cust_sample_2';
    const c3 = 'cust_sample_3';

    batch.set(doc(db, `users/${uid}/customers/${c1}`), {
      ownerId: uid,
      customerCode: 'CUST-0001',
      name: 'Bilal Ahmed',
      businessName: 'Al-Fateh Sports House',
      phone: '0300-4455120',
      whatsapp: '0300-4455120',
      address: 'Paris Road, Near Sports Market',
      city: 'Sialkot',
      openingBalance: 15000,
      registrationDate: d(-45),
      notes: 'Regular cricket & football sublimation buyer.',
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, `users/${uid}/customers/${c2}`), {
      ownerId: uid,
      customerCode: 'CUST-0002',
      name: 'Kamran Raza',
      businessName: 'Raza Athletics Club',
      phone: '0321-7788901',
      whatsapp: '0321-7788901',
      address: 'Gulberg III, Main Boulevard',
      city: 'Lahore',
      openingBalance: 0,
      registrationDate: d(-30),
      notes: 'Monthly tracksuit and polo team kits.',
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, `users/${uid}/customers/${c3}`), {
      ownerId: uid,
      customerCode: 'CUST-0003',
      name: 'Usman Tariq',
      businessName: 'Champion Garments',
      phone: '0333-9102345',
      whatsapp: '0333-9102345',
      address: 'D Ground Commercial Area',
      city: 'Faisalabad',
      openingBalance: 8500,
      registrationDate: d(-20),
      notes: 'Bulk cut panels and sports trousers.',
      isActive: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // 3 sample orders
    batch.set(doc(db, `users/${uid}/orders/ord_sample_1`), {
      ownerId: uid,
      orderNumber: 'ORD-0001',
      customerId: c1,
      customerName: 'Bilal Ahmed',
      orderDate: d(-14),
      deliveryDate: d(-6),
      items: [
        { id: 'si1', productName: 'Cricket Uniform', description: 'Full sublimation set', category: 'Team Kits', quantity: 40, rate: 1650, costPerPiece: 1100, total: 66000 },
        { id: 'si2', productName: 'Sports T-Shirt', description: 'Interlock mesh', category: 'Sportswear', quantity: 50, rate: 620, costPerPiece: 400, total: 31000 },
      ],
      totalQuantity: 90,
      totalAmount: 97000,
      totalCost: 64000,
      advancePayment: 40000,
      status: 'Delivered',
      notes: 'Delivered with numbered backs.',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, `users/${uid}/orders/ord_sample_2`), {
      ownerId: uid,
      orderNumber: 'ORD-0002',
      customerId: c2,
      customerName: 'Kamran Raza',
      orderDate: d(-5),
      deliveryDate: d(3),
      items: [
        { id: 'si3', productName: 'Tracksuit', description: 'Micro-poly zipper jacket & trouser', category: 'Winter Wear', quantity: 30, rate: 2450, costPerPiece: 1700, total: 73500 },
      ],
      totalQuantity: 30,
      totalAmount: 73500,
      totalCost: 51000,
      advancePayment: 30000,
      status: 'In Production',
      notes: 'Stitching in progress.',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, `users/${uid}/orders/ord_sample_3`), {
      ownerId: uid,
      orderNumber: 'ORD-0003',
      customerId: c3,
      customerName: 'Usman Tariq',
      orderDate: d(-1),
      deliveryDate: d(5),
      items: [
        { id: 'si4', productName: 'Football Kit', description: 'Dry-fit jersey + shorts', category: 'Sublimation', quantity: 60, rate: 1150, costPerPiece: 780, total: 69000 },
        { id: 'si5', productName: 'Trouser', description: 'Terry fleece tapered', category: 'Sportswear', quantity: 25, rate: 980, costPerPiece: 650, total: 24500 },
      ],
      totalQuantity: 85,
      totalAmount: 93500,
      totalCost: 63050,
      advancePayment: 0,
      status: 'Pending',
      notes: 'Await color approval before printing.',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // 2 sample payments
    batch.set(doc(db, `users/${uid}/payments/pay_sample_1`), {
      ownerId: uid,
      paymentNumber: 'PAY-0001',
      customerId: c1,
      customerName: 'Bilal Ahmed',
      orderId: 'ord_sample_1',
      paymentDate: d(-14),
      amount: 40000,
      method: 'Bank Transfer',
      reference: 'MBL-88241',
      notes: 'Advance payment for ORD-0001',
      isAdvance: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, `users/${uid}/payments/pay_sample_2`), {
      ownerId: uid,
      paymentNumber: 'PAY-0002',
      customerId: c2,
      customerName: 'Kamran Raza',
      orderId: 'ord_sample_2',
      paymentDate: d(-5),
      amount: 30000,
      method: 'JazzCash',
      reference: 'JC-119023',
      notes: 'Advance payment for ORD-0002',
      isAdvance: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // 2 sample expenses (total 10 docs across batch)
    batch.set(doc(db, `users/${uid}/expenses/exp_sample_1`), {
      ownerId: uid,
      title: 'Interlock & Dry-Fit Fabric Roll',
      category: 'Fabric',
      expenseDate: d(-10),
      amount: 42000,
      method: 'Bank Transfer',
      description: 'White & jet black polyester mesh rolls',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, `users/${uid}/expenses/exp_sample_2`), {
      ownerId: uid,
      title: 'Stitching & Overlock Labour',
      category: 'Labour',
      expenseDate: d(-3),
      amount: 28500,
      method: 'Cash',
      description: 'Weekly floor stitching payout',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.update(doc(db, `users/${uid}/settings/business`), {
      nextCustomerSeq: 4,
      nextOrderSeq: 4,
      nextPaymentSeq: 3,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    await loadAllForUser(uid);
    notify('Loaded sample MZ HOSIERY records.');
  }, [user, customers.length, loadAllForUser, notify]);

  const customerSummaries = useMemo(
    () => computeCustomerSummaries(customers, orders, payments),
    [customers, orders, payments]
  );

  const totals = useMemo(
    () => computeBusinessTotals(customers, orders, payments, expenses),
    [customers, orders, payments, expenses]
  );

  const value: BusinessContextValue = {
    authReady,
    user,
    loadingData,
    syncError,
    isLocked,
    settings,
    logoDataUrl,
    customers,
    orders,
    payments,
    invoices,
    expenses,
    customerSummaries,
    totals,
    toasts,
    dismissToast,
    notify,
    loginWithGoogle,
    logout,
    unlockWithPasscode,
    lockNow,
    refreshAll,
    saveLogo,
    saveSettings,
    saveCustomer,
    toggleCustomerActive,
    deleteCustomer,
    saveOrder,
    updateOrderStatus,
    deleteOrder,
    savePayment,
    deletePayment,
    saveInvoice,
    deleteInvoice,
    saveExpense,
    deleteExpense,
    buildBackupPayload,
    recordBackupTimestamp,
    restoreFromBackup,
    loadSampleData,
  };

  return <BusinessContext.Provider value={value}>{children}</BusinessContext.Provider>;
}

export function useBusiness(): BusinessContextValue {
  const ctx = useContext(BusinessContext);
  if (!ctx) throw new Error('useBusiness must be used within BusinessProvider');
  return ctx;
}
