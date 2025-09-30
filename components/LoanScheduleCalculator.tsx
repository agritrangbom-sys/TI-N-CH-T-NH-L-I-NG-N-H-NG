
import React, { useState, useMemo } from 'react';
import {
  LoanInputs,
  ScheduleEntry,
  LoanSummary,
  TermUnit,
  RepaymentMethod,
  FeeType,
  RoundingOption,
  ExtraPayment,
} from '../types';
import { useLocalStorage, useLoanCalculator, formatVND, exportToCSV, exportToXLSX, printOrExportPDF, copyToClipboard } from '../services/loanService';

// --- Reusable UI Components defined locally ---

interface InputFieldProps {
  label: string;
  id: string;
  value: number | string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  type?: 'number' | 'text' | 'date';
  step?: string;
  error?: string;
  placeholder?: string;
  adornment?: string;
}

const InputField: React.FC<InputFieldProps> = ({ label, id, value, onChange, type = 'number', step = "1", error, placeholder, adornment }) => (
  <div className="flex flex-col">
    <label htmlFor={id} className="mb-1 font-semibold text-gray-700">{label}</label>
    <div className="relative">
      <input
        id={id}
        name={id}
        type={type}
        value={value}
        onChange={onChange}
        step={step}
        placeholder={placeholder}
        className={`w-full px-3 py-2 border rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 transition duration-150 ${error ? 'border-red-500' : 'border-gray-300'} ${adornment ? 'pr-12' : ''}`}
      />
      {adornment && <span className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-500">{adornment}</span>}
    </div>
    {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
  </div>
);

interface SelectFieldProps {
  label: string;
  id: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  children: React.ReactNode;
}

const SelectField: React.FC<SelectFieldProps> = ({ label, id, value, onChange, children }) => (
  <div className="flex flex-col">
    <label htmlFor={id} className="mb-1 font-semibold text-gray-700">{label}</label>
    <select
      id={id}
      name={id}
      value={value}
      onChange={onChange}
      className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 transition duration-150"
    >
      {children}
    </select>
  </div>
);

// --- Child Components for LoanScheduleCalculator ---

const SummaryCard: React.FC<{ summary: LoanSummary }> = ({ summary }) => (
  <div className="bg-blue-50 p-6 rounded-lg border border-blue-200 mb-6">
    <h3 className="text-xl font-bold text-blue-800 mb-4 text-center">Tóm Tắt Khoản Vay</h3>
    <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm md:text-base">
      <div className="p-3 bg-white rounded shadow-sm">
        <p className="font-semibold text-gray-600">Tổng Vay</p>
        <p className="font-bold text-blue-700">{formatVND(summary.totalLoanAmount)}</p>
      </div>
       <div className="p-3 bg-white rounded shadow-sm">
        <p className="font-semibold text-gray-600">Tổng Gốc Trả</p>
        <p className="font-bold text-blue-700">{formatVND(summary.totalPrincipal)}</p>
      </div>
      <div className="p-3 bg-white rounded shadow-sm">
        <p className="font-semibold text-gray-600">Tổng Lãi Trả</p>
        <p className="font-bold text-red-600">{formatVND(summary.totalInterest)}</p>
      </div>
      <div className="p-3 bg-white rounded shadow-sm">
        <p className="font-semibold text-gray-600">Tổng Thanh Toán</p>
        <p className="font-bold text-green-700">{formatVND(summary.totalPayment)}</p>
      </div>
      <div className="p-3 bg-white rounded shadow-sm">
        <p className="font-semibold text-gray-600">Số Kỳ Trả</p>
        <p className="font-bold text-gray-800">{summary.termInMonths} tháng</p>
      </div>
      <div className="p-3 bg-white rounded shadow-sm">
        <p className="font-semibold text-gray-600">Trả Hàng Tháng (TB)</p>
        <p className="font-bold text-gray-800">{formatVND(summary.averageMonthlyPayment)}</p>
      </div>
    </div>
  </div>
);

const ScheduleTable: React.FC<{ schedule: ScheduleEntry[] }> = ({ schedule }) => (
  <div className="overflow-x-auto max-h-[500px] border border-gray-200 rounded-lg shadow-sm">
    <table className="min-w-full divide-y divide-gray-200 bg-white">
      <thead className="bg-gray-50 sticky top-0">
        <tr>
          {['Kỳ', 'Ngày Trả', 'Dư Nợ Đầu Kỳ', 'Gốc', 'Lãi', 'Trả Thêm', 'Thanh Toán', 'Dư Nợ Cuối Kỳ', 'Lũy Kế Lãi'].map(h => (
            <th key={h} scope="col" className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider whitespace-nowrap">{h}</th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-gray-200">
        {schedule.map((row) => (
          <tr key={row.period} className="hover:bg-gray-50">
            <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-900">{row.period}</td>
            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">{row.paymentDate}</td>
            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">{formatVND(row.openingBalance)}</td>
            <td className="px-4 py-3 whitespace-nowrap text-sm text-blue-600">{formatVND(row.principal)}</td>
            <td className="px-4 py-3 whitespace-nowrap text-sm text-red-600">{formatVND(row.interest)}</td>
            <td className="px-4 py-3 whitespace-nowrap text-sm text-purple-600">{formatVND(row.extraPayment)}</td>
            <td className="px-4 py-3 whitespace-nowrap text-sm font-bold text-green-600">{formatVND(row.payment)}</td>
            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">{formatVND(row.closingBalance)}</td>
            <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">{formatVND(row.cumulativeInterest)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const LoanCharts: React.FC<{ schedule: ScheduleEntry[] }> = ({ schedule }) => {
    const Recharts = (window as any).Recharts;

    if (!Recharts) {
      return <div className="text-center p-8">Đang tải biểu đồ...</div>;
    }

    const { LineChart, Line, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } = Recharts;

    const chartData = useMemo(() => schedule.map(s => ({
        name: `Kỳ ${s.period}`,
        Gốc: s.principal,
        Lãi: s.interest,
        'Dư nợ': s.closingBalance
    })), [schedule]);

    const currencyFormatter = (value: number) => formatVND(value);

    return (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mt-8">
            <div>
                <h3 className="text-lg font-bold text-gray-700 mb-4 text-center">Cơ Cấu Gốc và Lãi</h3>
                <ResponsiveContainer width="100%" height={300}>
                    <AreaChart data={chartData} margin={{ top: 5, right: 20, left: 50, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="name" />
                        <YAxis tickFormatter={currencyFormatter}/>
                        <Tooltip formatter={currencyFormatter} />
                        <Legend />
                        <Area type="monotone" dataKey="Gốc" stackId="1" stroke="#3b82f6" fill="#60a5fa" />
                        <Area type="monotone" dataKey="Lãi" stackId="1" stroke="#ef4444" fill="#f87171" />
                    </AreaChart>
                </ResponsiveContainer>
            </div>
            <div>
                <h3 className="text-lg font-bold text-gray-700 mb-4 text-center">Dư Nợ Giảm Dần</h3>
                <ResponsiveContainer width="100%" height={300}>
                     <LineChart data={chartData} margin={{ top: 5, right: 20, left: 50, bottom: 5 }}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="name" />
                        <YAxis tickFormatter={currencyFormatter}/>
                        <Tooltip formatter={currencyFormatter}/>
                        <Legend />
                        <Line type="monotone" dataKey="Dư nợ" stroke="#10b981" strokeWidth={2} dot={false} />
                    </LineChart>
                </ResponsiveContainer>
            </div>
        </div>
    );
}

const ActionButtons: React.FC<{ schedule: ScheduleEntry[] }> = ({ schedule }) => (
    <div className="mt-8 flex flex-wrap gap-3 justify-center">
        <button onClick={() => exportToCSV(schedule)} className="px-4 py-2 bg-green-600 text-white font-semibold rounded-md hover:bg-green-700 transition-colors shadow">Xuất CSV</button>
        <button onClick={() => exportToXLSX(schedule)} className="px-4 py-2 bg-blue-600 text-white font-semibold rounded-md hover:bg-blue-700 transition-colors shadow">Xuất XLSX</button>
        <button onClick={() => printOrExportPDF(schedule)} className="px-4 py-2 bg-red-600 text-white font-semibold rounded-md hover:bg-red-700 transition-colors shadow">In/Xuất PDF</button>
        <button onClick={() => copyToClipboard(schedule)} className="px-4 py-2 bg-gray-600 text-white font-semibold rounded-md hover:bg-gray-700 transition-colors shadow">Sao Chép</button>
    </div>
);


// --- Main Component ---

const LoanScheduleCalculator: React.FC = () => {
    const today = new Date().toISOString().split('T')[0];
    const [inputs, setInputs] = useLocalStorage<LoanInputs>('loanScheduleInputs', {
        loanAmount: 1000000000,
        interestRate: 8.5,
        term: 120,
        termUnit: TermUnit.Months,
        repaymentMethod: RepaymentMethod.Annuity,
        disbursementDate: today,
        gracePeriod: 0,
        extraPayments: [],
        feeAmount: 0,
        feeType: FeeType.PayImmediately,
        rounding: RoundingOption.None,
    });
    
    const [errors, setErrors] = useState<Record<string, string>>({});

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
        const { name, value, type } = e.target;
        
        if (type === 'number') {
            let parsedValue = parseFloat(value);
            if(isNaN(parsedValue)) parsedValue = 0;
            
            setInputs(prev => ({ ...prev, [name]: parsedValue }));

            if(parsedValue < 0) {
                setErrors(prev => ({...prev, [name]: 'Giá trị không được âm.'}))
            } else if (['loanAmount', 'term'].includes(name) && parsedValue === 0) {
                setErrors(prev => ({...prev, [name]: 'Giá trị phải lớn hơn 0.'}))
            } else {
                 setErrors(prev => {
                     const newErrors = {...prev};
                     delete newErrors[name];
                     return newErrors;
                 })
            }
        } else {
            setInputs(prev => ({ ...prev, [name]: value }));
            setErrors(prev => {
                const newErrors = {...prev};
                delete newErrors[name];
                return newErrors;
            });
        }
    };
    
    const handleAddExtraPayment = () => {
        setInputs(prev => ({
            ...prev,
            extraPayments: [...prev.extraPayments, {id: Date.now().toString(), period: 1, amount: 0}]
        }));
    };
    
    const handleExtraPaymentChange = (id: string, field: 'period' | 'amount', value: string) => {
        const numValue = parseInt(value, 10);
        if (isNaN(numValue) || numValue < 0) return;

        setInputs(prev => ({
            ...prev,
            extraPayments: prev.extraPayments.map(p => p.id === id ? {...p, [field]: numValue} : p)
        }));
    };

    const handleRemoveExtraPayment = (id: string) => {
        setInputs(prev => ({
            ...prev,
            extraPayments: prev.extraPayments.filter(p => p.id !== id)
        }));
    };
    
    const { schedule, summary } = useLoanCalculator(inputs);

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 p-4 border rounded-lg bg-gray-50">
          <InputField label="Số tiền vay" id="loanAmount" value={inputs.loanAmount} onChange={handleInputChange} error={errors.loanAmount} adornment="VND" />
          <InputField label="Lãi suất năm" id="interestRate" value={inputs.interestRate} onChange={handleInputChange} type="number" step="0.1" error={errors.interestRate} adornment="%" />
          <div className="grid grid-cols-2 gap-2">
            <InputField label="Kỳ hạn" id="term" value={inputs.term} onChange={handleInputChange} error={errors.term} />
            <SelectField label="Đơn vị" id="termUnit" value={inputs.termUnit} onChange={handleInputChange}>
                <option value={TermUnit.Months}>Tháng</option>
                <option value={TermUnit.Years}>Năm</option>
            </SelectField>
          </div>
          <SelectField label="Phương thức trả nợ" id="repaymentMethod" value={inputs.repaymentMethod} onChange={handleInputChange}>
              <option value={RepaymentMethod.Annuity}>Annuit (Gốc & Lãi gần cố định)</option>
              <option value={RepaymentMethod.FixedPrincipal}>Gốc cố định (Lãi giảm dần)</option>
              <option value={RepaymentMethod.InterestOnly}>Chỉ trả lãi (trong thời gian ân hạn)</option>
          </SelectField>
          <InputField label="Ngày giải ngân" id="disbursementDate" value={inputs.disbursementDate} onChange={handleInputChange} type="date" />
          <InputField label="Ân hạn gốc" id="gracePeriod" value={inputs.gracePeriod} onChange={handleInputChange} error={errors.gracePeriod} adornment="Tháng" />
          
          <div className="lg:col-span-2 grid grid-cols-2 gap-2">
             <InputField label="Số tiền phí" id="feeAmount" value={inputs.feeAmount} onChange={handleInputChange} error={errors.feeAmount} adornment="VND"/>
             <div className="flex flex-col">
                 <label className="mb-1 font-semibold text-gray-700">Loại phí</label>
                 <div className="flex items-center space-x-4 h-full">
                     <label className="flex items-center"><input type="radio" name="feeType" value={FeeType.AddToLoan} checked={inputs.feeType === FeeType.AddToLoan} onChange={handleInputChange} className="mr-1"/> Cộng vào vay</label>
                     <label className="flex items-center"><input type="radio" name="feeType" value={FeeType.PayImmediately} checked={inputs.feeType === FeeType.PayImmediately} onChange={handleInputChange} className="mr-1"/> Trả ngay</label>
                 </div>
             </div>
          </div>

          <SelectField label="Làm tròn" id="rounding" value={inputs.rounding} onChange={handleInputChange}>
              <option value={RoundingOption.None}>Không làm tròn</option>
              <option value={RoundingOption.Hundreds}>Hàng trăm</option>
              <option value={RoundingOption.Thousands}>Hàng nghìn</option>
          </SelectField>
      </div>

      <div className="p-4 border rounded-lg bg-gray-50">
        <h3 className="text-lg font-bold text-gray-700 mb-2">Trả thêm trước hạn</h3>
        <div className="space-y-2">
            {inputs.extraPayments.map(p => (
                <div key={p.id} className="grid grid-cols-1 md:grid-cols-3 gap-2 items-center">
                    <InputField label="Kỳ trả thêm" id={`ep_period_${p.id}`} value={p.period} onChange={(e) => handleExtraPaymentChange(p.id, 'period', e.target.value)} />
                    <InputField label="Số tiền trả thêm" id={`ep_amount_${p.id}`} value={p.amount} onChange={(e) => handleExtraPaymentChange(p.id, 'amount', e.target.value)} adornment="VND" />
                    <button onClick={() => handleRemoveExtraPayment(p.id)} className="mt-7 h-10 px-3 bg-red-500 text-white rounded hover:bg-red-600 transition-colors">Xóa</button>
                </div>
            ))}
        </div>
        <button onClick={handleAddExtraPayment} className="mt-4 px-4 py-2 bg-blue-500 text-white font-semibold rounded-md hover:bg-blue-600 transition-colors shadow">Thêm lần trả trước hạn</button>
      </div>

      {summary.totalLoanAmount > 0 && (
          <div>
            <SummaryCard summary={summary} />
            <h3 className="text-xl font-bold text-gray-800 mb-4 mt-8">Bảng Lịch Trả Nợ Chi Tiết</h3>
            <ScheduleTable schedule={schedule} />
            <ActionButtons schedule={schedule} />
            <LoanCharts schedule={schedule}/>
          </div>
      )}
    </div>
  );
};

export default LoanScheduleCalculator;
