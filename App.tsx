
import React from 'react';
import Header from './components/Header';
import ChatInterface from './components/ChatInterface';

const App: React.FC = () => {
  return (
    <div className="flex flex-col h-screen font-sans text-slate-800">
      <Header />
      <main className="flex-grow overflow-hidden">
        <ChatInterface />
      </main>
    </div>
  );
};

export default App;
