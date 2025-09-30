
import React, { useState, useMemo } from 'react';
import { InterestCalculationStandard } from '../types';
import { useLocalStorage, formatVND } from '../services/loanService';

interface InputFieldProps {
  label: string;
  id: string;
  // FIX: Added 'name' property to align with component usage and fix type errors.
  name: string;
  value: number | string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  type?: 'number' | 'text' | 'date';
  step?: string;
  error?: string;
  adornment?: string;
}

const InputField: React.FC<InputFieldProps> = ({ label, id, name, value, onChange, type = 'number', step = "1", error, adornment }) => (
  <div className="flex flex-col">
    <label htmlFor={id} className="mb-1 font-semibold text-gray-700">{label}</label>
    <div className="relative">
      <input
        id={id}
        // FIX: Used the 'name' prop for the input's name attribute.
        name={name}
        type={type}
        value={value}
        onChange={onChange}
        className={`w-full px-3 py-2 border rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 transition duration-150 ${error ? 'border-red-500' : 'border-gray-300'} ${adornment ? 'pr-12' : ''}`}
        step={step}
      />
      {adornment && <span className="absolute inset-y-0 right-0 flex items-center pr-3 text-gray-500">{adornment}</span>}
    </div>
    {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
  </div>
);


const SimpleInterestCalculator: React.FC = () => {
    const today = new Date().toISOString().split('T')[0];
    const [principal, setPrincipal] = useLocalStorage('sic_principal', 100000000);
    const [annualRate, setAnnualRate] = useLocalStorage('sic_annualRate', 7.5);
    const [days, setDays] = useLocalStorage('sic_days', 30);
    const [standard, setStandard] = useLocalStorage('sic_standard', InterestCalculationStandard.StandardMonth);
    const [startDate, setStartDate] = useLocalStorage('sic_startDate', today);
    const [errors, setErrors] = useState<Record<string, string>>({});

    const handleNumberChange = (setter: React.Dispatch<React.SetStateAction<number>>, e: React.ChangeEvent<HTMLInputElement>) => {
        const value = parseFloat(e.target.value);
        const name = e.target.name;
        if (!isNaN(value)) {
            setter(value);
            if (value < 0) {
                setErrors(prev => ({...prev, [name]: "Giá trị không thể là số âm."}));
            } else {
                setErrors(prev => {
                    const newErrors = {...prev};
                    delete newErrors[name];
                    return newErrors;
                });
            }
        }
    };

    const { interest, endDate } = useMemo(() => {
        let calculatedInterest = 0;
        if (principal > 0 && annualRate >= 0 && days > 0) {
            switch (standard) {
                case InterestCalculationStandard.StandardMonth:
                    calculatedInterest = principal * (annualRate / 12 / 100);
                    break;
                case InterestCalculationStandard.Actual365:
                    calculatedInterest = principal * (annualRate / 100 / 365) * days;
                    break;
                case InterestCalculationStandard.Actual360:
                    calculatedInterest = principal * (annualRate / 100 / 360) * days;
                    break;
            }
        }

        let calculatedEndDate = '';
        if (startDate) {
            const date = new Date(startDate);
            date.setDate(date.getDate() + days);
            calculatedEndDate = date.toLocaleDateString('vi-VN');
        }

        return { interest: calculatedInterest, endDate: calculatedEndDate };
    }, [principal, annualRate, days, standard, startDate]);


    return (
        <div className="max-w-2xl mx-auto">
            <h2 className="text-2xl font-bold text-gray-800 mb-6 text-center">Máy Tính Lãi Vay Đơn Lẻ</h2>
            <div className="space-y-4 bg-gray-50 p-6 rounded-lg border">
                <InputField 
                    label="Dư nợ hiện tại" 
                    id="principal"
                    name="principal"
                    value={principal}
                    onChange={(e) => handleNumberChange(setPrincipal, e)}
                    error={errors.principal}
                    adornment="VND"
                />
                <InputField 
                    label="Lãi suất năm"
                    id="annualRate"
                    name="annualRate"
                    value={annualRate}
                    onChange={(e) => handleNumberChange(setAnnualRate, e)}
                    step="0.1"
                    error={errors.annualRate}
                    adornment="%"
                />
                <InputField 
                    label="Số ngày tính lãi"
                    id="days"
                    name="days"
                    value={days}
                    onChange={(e) => handleNumberChange(setDays, e)}
                    error={errors.days}
                />
                <div className="flex flex-col">
                    <label htmlFor="standard" className="mb-1 font-semibold text-gray-700">Chuẩn tính lãi</label>
                    <select id="standard" value={standard} onChange={e => setStandard(e.target.value as InterestCalculationStandard)} className="w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500">
                        <option value={InterestCalculationStandard.StandardMonth}>Chuẩn tháng (Lãi suất năm / 12)</option>
                        <option value={InterestCalculationStandard.Actual365}>Actual/365</option>
                        <option value={InterestCalculationStandard.Actual360}>Actual/360</option>
                    </select>
                </div>
                 <InputField 
                    label="Ngày bắt đầu tính lãi (tùy chọn)"
                    id="startDate"
                    name="startDate"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                />
            </div>
            <div className="mt-6 bg-blue-100 border-l-4 border-blue-500 text-blue-700 p-4 rounded-r-lg" role="alert">
                <p className="font-bold text-lg">Tiền lãi phải trả</p>
                <p className="text-2xl">{formatVND(interest)}</p>
                {endDate && (
                     <p className="mt-2 text-sm">Ngày kết thúc tính lãi: <strong>{endDate}</strong></p>
                )}
            </div>
        </div>
    );
};

export default SimpleInterestCalculator;
