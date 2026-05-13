import React from 'react';

interface AdminLayoutProps {
  children: React.ReactNode;
}

export function AdminLayout({ children }: AdminLayoutProps) {
  return (
    <div className="min-h-screen bg-white text-black font-mono">
      {/* Security Warning */}
      <div className="bg-red-600 text-white px-4 py-2 text-center font-bold">
        WARNING: DO NOT DEPLOY THIS PAGE PUBLICLY WITHOUT AUTHENTICATION
      </div>

      {/* Header */}
      <header className="border-b-2 border-black bg-black text-white">
        <div className="max-w-7xl mx-auto px-4 py-6">
          <h1 className="text-3xl font-bold">DIRIGO REPORT - ADMIN PREVIEW DASHBOARD</h1>
          <p className="text-sm mt-2 text-gray-300">
            Local debugging tool - Editorial decision transparency
          </p>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 py-6">
        {children}
      </main>

      {/* Footer */}
      <footer className="border-t-2 border-black mt-8 py-4 text-center text-sm text-gray-600">
        <p>Dirigo Report Admin Dashboard - Local Development Only</p>
      </footer>
    </div>
  );
}
