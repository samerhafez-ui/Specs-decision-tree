import React from 'react';

const Header: React.FC = () => {
  return (
    <header className="bg-white shadow-md p-4 flex items-center space-x-4 border-b-2 border-slate-200 z-10">
      <div className="text-blue-600">
        <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
            <line x1="12" y1="9" x2="12" y2="13"></line>
            <line x1="12" y1="17" x2="12.01" y2="17"></line>
        </svg>
      </div>
      <div>
        <h1 className="text-2xl font-bold text-slate-800">SpecSam AI</h1>
        <p className="text-sm text-slate-500">Expert Guidance on Pharmaceutical Raw Materials</p>
      </div>
    </header>
  );
};

export default Header;