import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import {
  BackupPayload,
  BusinessSettings,
  Customer,
  Expense,
  Invoice,
  LedgerEntry,
  Order,
  Payment,
} from '../types';
import { csvEscape, formatMoney, formatShortDate, todayIso } from './format';

export function exportInvoicePdf(
  invoice: Invoice,
  settings: BusinessSettings,
  logoDataUrl: string | null
): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 44;
  const sym = settings.currencySymbol || 'Rs.';

  // Top black rule
  doc.setFillColor(10, 10, 10);
  doc.rect(0, 0, pageWidth, 8, 'F');

  let y = 42;

  // Logo if present
  if (logoDataUrl) {
    try {
      doc.addImage(logoDataUrl, 'PNG', margin, y - 6, 48, 48);
    } catch {
      // Ignore logo decode failure in PDF
    }
  }

  const brandX = logoDataUrl ? margin + 60 : margin;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.setTextColor(10, 10, 10);
  doc.text(settings.businessName || 'MZ HOSIERY', brandX, y + 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(82, 82, 82);
  doc.text(settings.tagline || 'Sportswear & Clothing Manufacturing', brandX, y + 29);

  const contactLine = [settings.phone, settings.whatsapp ? `WA: ${settings.whatsapp}` : '', settings.email]
    .filter(Boolean)
    .join('  ·  ');
  if (contactLine) {
    doc.text(contactLine, brandX, y + 43);
  }
  if (settings.address) {
    doc.text(settings.address, brandX, y + 56, { maxWidth: 270 });
  }

  // Right side: Invoice title & meta
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(10, 10, 10);
  doc.text(invoice.invoiceTitle || 'INVOICE', pageWidth - margin, y + 14, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(64, 64, 64);
  doc.text(`Invoice #: ${invoice.invoiceNumber}`, pageWidth - margin, y + 32, { align: 'right' });
  doc.text(`Date: ${formatShortDate(invoice.invoiceDate)}`, pageWidth - margin, y + 46, { align: 'right' });
  if (invoice.dueDate) {
    doc.text(`Due: ${formatShortDate(invoice.dueDate)}`, pageWidth - margin, y + 60, { align: 'right' });
  }

  y = 126;
  doc.setDrawColor(212, 212, 212);
  doc.setLineWidth(0.75);
  doc.line(margin, y, pageWidth - margin, y);

  // Bill To block
  y += 22;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(115, 115, 115);
  doc.text('BILL TO', margin, y);

  y += 15;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(10, 10, 10);
  doc.text(invoice.customerName, margin, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(64, 64, 64);
  if (invoice.customerBusiness) {
    y += 14;
    doc.text(invoice.customerBusiness, margin, y);
  }
  if (invoice.customerPhone) {
    y += 14;
    doc.text(`Phone: ${invoice.customerPhone}`, margin, y);
  }
  if (invoice.customerAddress) {
    y += 14;
    doc.text(invoice.customerAddress, margin, y, { maxWidth: 320 });
  }

  // Items table
  autoTable(doc, {
    startY: Math.max(y + 24, 232),
    margin: { left: margin, right: margin },
    head: [['#', 'Product / Description', 'Qty', 'Rate', 'Amount']],
    body: invoice.items.map((item, idx) => [
      String(idx + 1),
      item.description ? `${item.productName}\n${item.description}` : item.productName,
      String(item.quantity),
      formatMoney(item.rate, sym),
      formatMoney(item.total, sym),
    ]),
    styles: {
      font: 'helvetica',
      fontSize: 9.5,
      textColor: [23, 23, 23],
      cellPadding: 8,
      lineColor: [229, 229, 229],
      lineWidth: 0.5,
    },
    headStyles: {
      fillColor: [10, 10, 10],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 9,
    },
    columnStyles: {
      0: { cellWidth: 32, halign: 'center' },
      2: { cellWidth: 56, halign: 'right' },
      3: { cellWidth: 94, halign: 'right' },
      4: { cellWidth: 100, halign: 'right' },
    },
    alternateRowStyles: {
      fillColor: [248, 248, 248],
    },
  });

  const finalY = ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 420) + 18;

  // Totals box on right
  const boxX = pageWidth - margin - 230;
  let ty = finalY;
  const rows: Array<[string, string, boolean]> = [
    ['Invoice Subtotal', formatMoney(invoice.subtotal, sym), false],
    ['Previous Balance', formatMoney(invoice.previousBalance, sym), false],
    ['Total Due', formatMoney(invoice.subtotal + invoice.previousBalance, sym), true],
    ['Payment Received', `- ${formatMoney(invoice.paymentReceived, sym)}`, false],
  ];

  doc.setFontSize(9.5);
  for (const [label, value, bold] of rows) {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setTextColor(bold ? 10 : 82, bold ? 10 : 82, bold ? 10 : 82);
    doc.text(label, boxX, ty);
    doc.text(value, pageWidth - margin, ty, { align: 'right' });
    ty += 18;
  }

  // Remaining Balance highlight bar
  doc.setFillColor(10, 10, 10);
  doc.rect(boxX - 10, ty - 4, 240, 28, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(255, 255, 255);
  doc.text('Remaining Balance', boxX, ty + 14);
  doc.text(formatMoney(invoice.remainingBalance, sym), pageWidth - margin - 4, ty + 14, { align: 'right' });

  // Previous Balance box directly below Remaining Balance
  const prevBoxY = ty + 30;
  doc.setFillColor(245, 245, 245);
  doc.setDrawColor(10, 10, 10);
  doc.setLineWidth(0.75);
  doc.rect(boxX - 10, prevBoxY, 240, 26, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(10, 10, 10);
  doc.text('Previous Balance', boxX, prevBoxY + 17);
  doc.text(formatMoney(invoice.previousBalance, sym), pageWidth - margin - 4, prevBoxY + 17, { align: 'right' });

  // Centered Payment Instructions & Notes at bottom below Previous Balance
  const pageHeight = doc.internal.pageSize.getHeight();
  const prevBoxBottom = prevBoxY + 26;
  const maxNoteWidth = pageWidth - margin * 2 - 40;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  const payLines: string[] = invoice.paymentInstructions
    ? (doc.splitTextToSize(invoice.paymentInstructions, maxNoteWidth) as string[])
    : [];
  const noteLines: string[] = invoice.notes
    ? (doc.splitTextToSize(invoice.notes, maxNoteWidth) as string[])
    : [];

  let blockHeight = 0;
  if (payLines.length > 0) {
    blockHeight += 12 + payLines.length * 11.5;
  }
  if (payLines.length > 0 && noteLines.length > 0) {
    blockHeight += 14;
  }
  if (noteLines.length > 0) {
    blockHeight += 12 + noteLines.length * 11.5;
  }

  let ny = Math.max(prevBoxBottom + 28, pageHeight - 52 - 18 - blockHeight);
  if (blockHeight > 0 && ny + blockHeight > pageHeight - 60) {
    doc.addPage();
    ny = 48;
  }

  if (payLines.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(10, 10, 10);
    doc.text('Payment Instructions', pageWidth / 2, ny, { align: 'center' });
    ny += 12;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(82, 82, 82);
    for (const line of payLines) {
      doc.text(line, pageWidth / 2, ny, { align: 'center' });
      ny += 11.5;
    }
    ny += 14;
  }
  if (noteLines.length > 0) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(10, 10, 10);
    doc.text('Notes', pageWidth / 2, ny, { align: 'center' });
    ny += 12;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(82, 82, 82);
    for (const line of noteLines) {
      doc.text(line, pageWidth / 2, ny, { align: 'center' });
      ny += 11.5;
    }
  }

  // Footer
  doc.setDrawColor(229, 229, 229);
  doc.line(margin, pageHeight - 52, pageWidth - margin, pageHeight - 52);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(115, 115, 115);
  doc.text(
    invoice.footer || `Thank you for your business — ${settings.businessName || 'MZ HOSIERY'}`,
    pageWidth / 2,
    pageHeight - 36,
    { align: 'center' }
  );

  doc.save(`${invoice.invoiceNumber}_${invoice.customerName.replace(/[^a-zA-Z0-9]+/g, '_')}.pdf`);
}

export function exportStatementPdf(
  title: string,
  subtitle: string,
  customer: Customer,
  entries: LedgerEntry[],
  totals: { totalDebit: number; totalCredit: number; closingBalance: number },
  settings: BusinessSettings
): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 40;
  const sym = settings.currencySymbol || 'Rs.';

  doc.setFillColor(10, 10, 10);
  doc.rect(0, 0, pageWidth, 8, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(10, 10, 10);
  doc.text(settings.businessName || 'MZ HOSIERY', margin, 46);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(82, 82, 82);
  doc.text(settings.tagline || 'Sportswear & Clothing Manufacturing', margin, 60);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(10, 10, 10);
  doc.text(title, pageWidth - margin, 46, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(82, 82, 82);
  doc.text(subtitle, pageWidth - margin, 60, { align: 'right' });

  doc.setDrawColor(212, 212, 212);
  doc.line(margin, 76, pageWidth - margin, 76);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(10, 10, 10);
  doc.text(`${customer.name}${customer.businessName ? ` (${customer.businessName})` : ''}`, margin, 98);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(82, 82, 82);
  doc.text(
    [`ID: ${customer.customerCode}`, customer.phone, customer.city].filter(Boolean).join('  ·  '),
    margin,
    112
  );

  autoTable(doc, {
    startY: 128,
    margin: { left: margin, right: margin },
    head: [['Date', 'Ref', 'Description', 'Debit (Order)', 'Credit (Paid)', 'Balance']],
    body: entries.map((e) => [
      formatShortDate(e.date),
      e.reference,
      e.description,
      e.debit > 0 ? formatMoney(e.debit, sym) : '—',
      e.credit > 0 ? formatMoney(e.credit, sym) : '—',
      formatMoney(e.balance, sym),
    ]),
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      textColor: [23, 23, 23],
      cellPadding: 6,
      lineColor: [229, 229, 229],
      lineWidth: 0.4,
    },
    headStyles: {
      fillColor: [10, 10, 10],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { cellWidth: 68 },
      1: { cellWidth: 62 },
      3: { cellWidth: 74, halign: 'right' },
      4: { cellWidth: 74, halign: 'right' },
      5: { cellWidth: 78, halign: 'right' },
    },
  });

  const finalY = ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 300) + 20;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(10, 10, 10);
  doc.text(`Total Debit: ${formatMoney(totals.totalDebit, sym)}`, margin, finalY);
  doc.text(`Total Credit: ${formatMoney(totals.totalCredit, sym)}`, margin + 175, finalY);
  doc.text(`Closing Balance: ${formatMoney(totals.closingBalance, sym)}`, pageWidth - margin, finalY, { align: 'right' });

  doc.save(`${settings.businessName.replace(/\s+/g, '_')}_Statement_${customer.customerCode}_${todayIso()}.pdf`);
}

export function exportBusinessWorkbookExcel(data: {
  settings: BusinessSettings;
  customers: Customer[];
  orders: Order[];
  payments: Payment[];
  invoices: Invoice[];
  expenses: Expense[];
}): void {
  const wb = XLSX.utils.book_new();

  const custRows = data.customers.map((c) => ({
    ID: c.customerCode,
    Name: c.name,
    'Business / Shop': c.businessName,
    Phone: c.phone,
    WhatsApp: c.whatsapp,
    City: c.city,
    Address: c.address,
    'Advance Payment': c.openingBalance,
    'Registration Date': c.registrationDate,
    Status: c.isActive ? 'Active' : 'Inactive',
    Notes: c.notes,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(custRows), 'Customers');

  const orderRows = data.orders.map((o) => ({
    'Order #': o.orderNumber,
    Customer: o.customerName,
    'Order Date': o.orderDate,
    'Delivery Date': o.deliveryDate,
    'Total Qty': o.totalQuantity,
    'Total Amount': o.totalAmount,
    'Entered Cost': o.totalCost,
    'Advance Payment': o.advancePayment,
    Status: o.status,
    Products: o.items.map((i) => `${i.productName} (${i.quantity}x${i.rate})`).join('; '),
    Notes: o.notes,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(orderRows), 'Orders');

  const itemRows: Record<string, unknown>[] = [];
  for (const o of data.orders) {
    for (const i of o.items) {
      itemRows.push({
        'Order #': o.orderNumber,
        Customer: o.customerName,
        'Order Date': o.orderDate,
        Product: i.productName,
        Category: i.category,
        Description: i.description,
        Quantity: i.quantity,
        Rate: i.rate,
        'Cost/Pc': i.costPerPiece ?? '',
        Total: i.total,
        Status: o.status,
      });
    }
  }
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(itemRows), 'Order Items');

  const paymentRows = data.payments.map((p) => ({
    'Payment #': p.paymentNumber,
    Date: p.paymentDate,
    Customer: p.customerName,
    Amount: p.amount,
    Method: p.method,
    Reference: p.reference,
    'Is Advance': p.isAdvance ? 'Yes' : 'No',
    Notes: p.notes,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(paymentRows), 'Payments');

  const invoiceRows = data.invoices.map((inv) => ({
    'Invoice #': inv.invoiceNumber,
    Title: inv.invoiceTitle,
    Date: inv.invoiceDate,
    Customer: inv.customerName,
    Subtotal: inv.subtotal,
    'Previous Balance': inv.previousBalance,
    'Payment Received': inv.paymentReceived,
    'Remaining Balance': inv.remainingBalance,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(invoiceRows), 'Invoices');

  const expenseRows = data.expenses.map((e) => ({
    Date: e.expenseDate,
    Title: e.title,
    Category: e.category,
    Amount: e.amount,
    Method: e.method,
    Description: e.description,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(expenseRows), 'Expenses');

  XLSX.writeFile(wb, `MZ_HOSIERY_Business_Data_${todayIso()}.xlsx`);
}

export function exportReportSummaryPdf(
  title: string,
  periodLabel: string,
  kpis: Array<{ label: string; value: string }>,
  tableHeaders: string[],
  tableRows: Array<Array<string | number>>,
  settings: BusinessSettings,
  filename: string
): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 40;

  doc.setFillColor(10, 10, 10);
  doc.rect(0, 0, pageWidth, 8, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(10, 10, 10);
  doc.text(settings.businessName || 'MZ HOSIERY', margin, 46);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(82, 82, 82);
  doc.text(settings.tagline || 'Sportswear & Clothing Manufacturing', margin, 60);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(10, 10, 10);
  doc.text(title, pageWidth - margin, 46, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(82, 82, 82);
  doc.text(periodLabel, pageWidth - margin, 60, { align: 'right' });

  doc.setDrawColor(212, 212, 212);
  doc.line(margin, 76, pageWidth - margin, 76);

  // KPI strip
  const colCount = Math.min(kpis.length, 4);
  const colWidth = (pageWidth - margin * 2) / colCount;
  let kx = margin;
  let ky = 98;
  kpis.forEach((kpi, idx) => {
    if (idx > 0 && idx % 4 === 0) {
      kx = margin;
      ky += 44;
    }
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(115, 115, 115);
    doc.text(kpi.label, kx, ky);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    doc.setTextColor(10, 10, 10);
    doc.text(kpi.value, kx, ky + 16);
    kx += colWidth;
  });

  autoTable(doc, {
    startY: ky + 36,
    margin: { left: margin, right: margin },
    head: [tableHeaders],
    body: tableRows,
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      textColor: [23, 23, 23],
      cellPadding: 6,
      lineColor: [229, 229, 229],
      lineWidth: 0.4,
    },
    headStyles: {
      fillColor: [10, 10, 10],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [248, 248, 248],
    },
  });

  doc.save(`${filename}.pdf`);
}

export function downloadCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>
): void {
  const content = [
    headers.map(csvEscape).join(','),
    ...rows.map((r) => r.map(csvEscape).join(',')),
  ].join('\n');
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadJsonBackup(payload: BackupPayload): void {
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `MZ_HOSIERY_Backup_${todayIso()}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
