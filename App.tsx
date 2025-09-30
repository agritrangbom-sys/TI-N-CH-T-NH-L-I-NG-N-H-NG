
import React, { useState } from 'react';
import LoanScheduleCalculator from './components/LoanScheduleCalculator';
import SimpleInterestCalculator from './components/SimpleInterestCalculator';

const Header: React.FC = () => (
  <header className="bg-blue-600 text-white shadow-md">
    <div className="container mx-auto px-4 py-4">
      <h1 className="text-2xl md:text-3xl font-bold text-center">
        TIỆN ÍCH NGÂN HÀNG
      </h1>
    </div>
  </header>
);

const Footer: React.FC = () => (
  <footer className="bg-gray-800 text-white text-center p-4 mt-8">
    <p>&copy; {new Date().getFullYear()} - Được tạo bởi TrungDev</p>
  </footer>
);

type Tab = 'schedule' | 'interest';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<Tab>('schedule');

  const getTabClass = (tabName: Tab) =>
    `px-4 py-2 font-semibold rounded-t-lg transition-colors duration-300 focus:outline-none ${
      activeTab === tabName
        ? 'bg-white text-blue-600 border-b-2 border-blue-600'
        : 'bg-gray-200 text-gray-600 hover:bg-gray-300'
    }`;

  return (
    <div className="flex flex-col min-h-screen font-sans">
      <Header />
      <main className="flex-grow container mx-auto px-4 py-6">
        <div className="w-full max-w-7xl mx-auto">
          <div className="flex border-b border-gray-300 mb-6">
            <button
              onClick={() => setActiveTab('schedule')}
              className={getTabClass('schedule')}
            >
              Lịch Trả Nợ
            </button>
            <button
              onClick={() => setActiveTab('interest')}
              className={getTabClass('interest')}
            >
              Máy Tính Lãi Vay Đơn Lẻ
            </button>
          </div>

          <div className="bg-white p-6 rounded-b-lg rounded-r-lg shadow-lg">
            {activeTab === 'schedule' && <LoanScheduleCalculator />}
            {activeTab === 'interest' && <SimpleInterestCalculator />}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default App;
