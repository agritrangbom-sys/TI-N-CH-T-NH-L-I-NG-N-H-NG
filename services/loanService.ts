
import React, { useState, useEffect, useMemo } from 'react';
// FIX: Added FeeType to the import list to resolve reference errors.
import { LoanInputs, ScheduleEntry, LoanSummary, RoundingOption, RepaymentMethod, TermUnit, ExtraPayment, FeeType } from '../types';

// Declare global variables from CDN scripts for TypeScript
declare var XLSX: any;
declare var jsPDF: any;

// --- Custom Hook for Local Storage ---
export function useLocalStorage<T,>(key: string, initialValue: T): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [storedValue, setStoredValue] = useState<T>(() => {
    try {
      const item = window.localStorage.getItem(key);
      return item ? JSON.parse(item) : initialValue;
    } catch (error) {
      console.error(error);
      return initialValue;
    }
  });

  const setValue: React.Dispatch<React.SetStateAction<T>> = (value) => {
    try {
      const valueToStore = value instanceof Function ? value(storedValue) : value;
      setStoredValue(valueToStore);
      window.localStorage.setItem(key, JSON.stringify(valueToStore));
    } catch (error) {
      console.error(error);
    }
  };

  return [storedValue, setValue];
}

// --- Formatting Utilities ---
export const formatVND = (value: number | undefined | null): string => {
  if (value === null || typeof value === 'undefined' || isNaN(value)) {
    return '0 VND';
  }
  return new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(value);
};

const parseDate = (dateString: string): Date => {
  return new Date(dateString);
};

const addMonths = (date: Date, months: number): Date => {
  const newDate = new Date(date);
  newDate.setMonth(newDate.getMonth() + months);
  return newDate;
};

// --- Rounding Logic ---
const applyRounding = (amount: number, option: RoundingOption): number => {
    if (option === RoundingOption.None) return Math.round(amount);
    const divisor = option === RoundingOption.Thousands ? 1000 : 100;
    return Math.round(amount / divisor) * divisor;
};


// --- Core Loan Calculation Logic ---
const calculateLoanSchedule = (inputs: LoanInputs): { schedule: ScheduleEntry[], summary: LoanSummary } => {
  const {
    loanAmount, interestRate, term, termUnit, repaymentMethod, disbursementDate,
    gracePeriod, extraPayments, feeAmount, feeType, rounding
  } = inputs;

  const principal = feeType === FeeType.AddToLoan ? loanAmount + feeAmount : loanAmount;
  const monthlyInterestRate = interestRate / 12 / 100;
  const termInMonths = termUnit === TermUnit.Years ? term * 12 : term;
  
  if (principal <= 0 || interestRate < 0 || termInMonths <= 0 || monthlyInterestRate < 0) {
    return { schedule: [], summary: { totalLoanAmount: 0, totalPrincipal: 0, totalInterest: 0, totalPayment: 0, termInMonths: 0, averageMonthlyPayment: 0 } };
  }

  const schedule: ScheduleEntry[] = [];
  let openingBalance = principal;
  let cumulativeInterest = 0;
  
  const annuityPayment = openingBalance * (monthlyInterestRate * Math.pow(1 + monthlyInterestRate, termInMonths - gracePeriod)) / (Math.pow(1 + monthlyInterestRate, termInMonths - gracePeriod) - 1);
  const fixedPrincipalPayment = (termInMonths - gracePeriod) > 0 ? openingBalance / (termInMonths - gracePeriod) : 0;

  for (let i = 1; i <= termInMonths; i++) {
    const paymentDate = addMonths(parseDate(disbursementDate), i);
    const interest = openingBalance * monthlyInterestRate;
    
    let principalPayment = 0;
    
    if (i > gracePeriod) {
        if (repaymentMethod === RepaymentMethod.Annuity) {
            principalPayment = annuityPayment - interest;
        } else if (repaymentMethod === RepaymentMethod.FixedPrincipal) {
            principalPayment = fixedPrincipalPayment;
        }
    } // For InterestOnly, principal payment is 0 during grace period, and after that it's fixed principal.

    if (repaymentMethod === RepaymentMethod.InterestOnly && i > gracePeriod) {
        principalPayment = fixedPrincipalPayment;
    }

    const extraPaymentAmount = extraPayments.find(p => p.period === i)?.amount || 0;
    
    let totalPayment = interest + principalPayment;

    // Adjust principal if it exceeds balance
    if (principalPayment > openingBalance) {
        principalPayment = openingBalance;
    }

    let closingBalance = openingBalance - principalPayment - extraPaymentAmount;
    if (closingBalance < 0) {
        principalPayment += closingBalance; // adjust principal payment to not overpay
        closingBalance = 0;
    }
    
    totalPayment = interest + principalPayment;
    
    const roundedPayment = applyRounding(totalPayment, rounding);
    const paymentDifference = roundedPayment - totalPayment;
    
    // adjust principal for rounding, ensuring balance doesn't go negative
    let finalPrincipal = principalPayment + paymentDifference;
    if (openingBalance - finalPrincipal - extraPaymentAmount < -0.01) { // allow small floating point errors
        finalPrincipal = openingBalance - extraPaymentAmount;
    }

    const finalPayment = interest + finalPrincipal;
    closingBalance = openingBalance - finalPrincipal - extraPaymentAmount;

    cumulativeInterest += interest;
    
    if (openingBalance > 0.01) {
        schedule.push({
            period: i,
            paymentDate: paymentDate.toLocaleDateString('vi-VN'),
            openingBalance,
            principal: finalPrincipal,
            interest,
            extraPayment: extraPaymentAmount,
            payment: finalPayment + extraPaymentAmount,
            closingBalance: closingBalance < 0.01 ? 0 : closingBalance,
            cumulativeInterest,
        });
    }

    openingBalance = closingBalance < 0.01 ? 0 : closingBalance;

    if (openingBalance <= 0) break;
  }
  
  const totalPrincipal = schedule.reduce((sum, row) => sum + row.principal + row.extraPayment, 0);
  const totalInterest = schedule.reduce((sum, row) => sum + row.interest, 0);
  const totalPaymentFromSchedule = totalPrincipal + totalInterest;
  const totalPayment = totalPaymentFromSchedule + (feeType === FeeType.PayImmediately ? feeAmount : 0);
  const averageMonthlyPayment = termInMonths > 0 ? totalPaymentFromSchedule / schedule.length : 0;

  const summary: LoanSummary = {
    totalLoanAmount: principal,
    totalPrincipal,
    totalInterest,
    totalPayment,
    termInMonths,
    averageMonthlyPayment,
  };

  return { schedule, summary };
};


// --- Custom Hook for Loan Calculation ---
export const useLoanCalculator = (inputs: LoanInputs) => {
    return useMemo(() => calculateLoanSchedule(inputs), [inputs]);
};


// --- Export Utilities ---
const getScheduleHeaders = () => ["Kỳ", "Ngày Trả", "Dư Nợ Đầu Kỳ", "Gốc", "Lãi", "Trả Thêm", "Thanh Toán", "Dư Nợ Cuối Kỳ", "Lũy Kế Lãi"];

export const exportToCSV = (schedule: ScheduleEntry[]) => {
    const headers = getScheduleHeaders();
    const rows = schedule.map(row => [
        row.period,
        row.paymentDate,
        Math.round(row.openingBalance),
        Math.round(row.principal),
        Math.round(row.interest),
        Math.round(row.extraPayment),
        Math.round(row.payment),
        Math.round(row.closingBalance),
        Math.round(row.cumulativeInterest),
    ].join(','));

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(','), ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "lich_tra_no.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
};

export const exportToXLSX = (schedule: ScheduleEntry[]) => {
    const headers = getScheduleHeaders();
    const data = schedule.map(row => ({
        "Kỳ": row.period,
        "Ngày Trả": row.paymentDate,
        "Dư Nợ Đầu Kỳ": Math.round(row.openingBalance),
        "Gốc": Math.round(row.principal),
        "Lãi": Math.round(row.interest),
        "Trả Thêm": Math.round(row.extraPayment),
        "Thanh Toán": Math.round(row.payment),
        "Dư Nợ Cuối Kỳ": Math.round(row.closingBalance),
        "Lũy Kế Lãi": Math.round(row.cumulativeInterest),
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Lịch Trả Nợ");
    XLSX.utils.sheet_add_aoa(worksheet, [headers], { origin: "A1" });
    XLSX.writeFile(workbook, "lich_tra_no.xlsx");
};

export const printOrExportPDF = (schedule: ScheduleEntry[]) => {
    // FIX: Cast window to any to access jspdf property from CDN script, resolving TypeScript error.
    const { jsPDF: JSPDF } = (window as any).jspdf;
    const doc = new JSPDF();

    doc.addFont('https/cdnjs.cloudflare.com/ajax/libs/ink/3.1.10/fonts/Roboto/roboto-regular-webfont.ttf', 'Roboto', 'normal');
    doc.setFont('Roboto');

    doc.text("Lịch Trả Nợ Chi Tiết", 14, 16);
    (doc as any).autoTable({
        head: [getScheduleHeaders()],
        body: schedule.map(row => [
            row.period,
            row.paymentDate,
            formatVND(row.openingBalance),
            formatVND(row.principal),
            formatVND(row.interest),
            formatVND(row.extraPayment),
            formatVND(row.payment),
            formatVND(row.closingBalance),
            formatVND(row.cumulativeInterest),
        ]),
        startY: 20,
        styles: { font: 'Roboto', fontStyle: 'normal' },
    });

    doc.save("lich_tra_no.pdf");
};


export const copyToClipboard = (schedule: ScheduleEntry[]) => {
    const headers = getScheduleHeaders().join('\t');
    const rows = schedule.map(row => [
        row.period,
        row.paymentDate,
        Math.round(row.openingBalance),
        Math.round(row.principal),
        Math.round(row.interest),
        Math.round(row.extraPayment),
        Math.round(row.payment),
        Math.round(row.closingBalance),
        Math.round(row.cumulativeInterest),
    ].join('\t'));
    const textToCopy = [headers, ...rows].join('\n');
    navigator.clipboard.writeText(textToCopy).then(() => {
        alert("Đã sao chép vào clipboard!");
    }, () => {
        alert("Lỗi khi sao chép.");
    });
};
