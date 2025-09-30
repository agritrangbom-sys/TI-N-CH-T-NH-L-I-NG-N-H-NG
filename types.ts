
export enum TermUnit {
  Months = 'months',
  Years = 'years',
}

export enum RepaymentMethod {
  Annuity = 'annuity',
  FixedPrincipal = 'fixed-principal',
  InterestOnly = 'interest-only',
}

export enum FeeType {
  AddToLoan = 'add-to-loan',
  PayImmediately = 'pay-immediately',
}

export enum RoundingOption {
  None = 'none',
  Hundreds = 'hundreds',
  Thousands = 'thousands',
}

export enum InterestCalculationStandard {
    StandardMonth = 'standard-month',
    Actual365 = 'actual-365',
    Actual360 = 'actual-360',
}

export interface ExtraPayment {
  id: string;
  period: number;
  amount: number;
}

export interface LoanInputs {
  loanAmount: number;
  interestRate: number;
  term: number;
  termUnit: TermUnit;
  repaymentMethod: RepaymentMethod;
  disbursementDate: string;
  gracePeriod: number;
  extraPayments: ExtraPayment[];
  feeAmount: number;
  feeType: FeeType;
  rounding: RoundingOption;
}

export interface ScheduleEntry {
  period: number;
  paymentDate: string;
  openingBalance: number;
  principal: number;
  interest: number;
  extraPayment: number;
  payment: number;
  closingBalance: number;
  cumulativeInterest: number;
}

export interface LoanSummary {
  totalLoanAmount: number;
  totalPrincipal: number;
  totalInterest: number;
  totalPayment: number;
  termInMonths: number;
  averageMonthlyPayment: number;
}
