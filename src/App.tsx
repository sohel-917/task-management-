import React, { useState } from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { Dashboard } from './pages/Dashboard';
import { CreateTask } from './pages/CreateTask';
import { EditTask } from './pages/EditTask';
import { Laptop } from 'lucide-react';

const RootAppContent: React.FC = () => {
  const { user, loading } = useAuth();
  const [currentView, setCurrentView] = useState<'login' | 'register'>('login');
  const [authenticatedView, setAuthenticatedView] = useState<'dashboard' | 'create-task' | 'edit-task'>('dashboard');
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);

  // Loading indicator for authorization check lifecycle
  if (loading) {
    return (
      <div id="full-app-loader" className="min-h-screen bg-slate-50 flex flex-col items-center justify-center space-y-4">
        <div className="relative flex items-center justify-center">
          <div className="absolute w-12 h-12 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin" />
          <div className="p-2.5 bg-white text-slate-800 rounded-xl shadow-xs">
            <Laptop className="h-5 w-5" />
          </div>
        </div>
        <div className="text-center space-y-1">
          <p className="text-sm font-bold text-slate-700 animate-pulse">Syncing Workspace Session</p>
          <p className="text-[10px] text-slate-400 font-semibold tracking-wider uppercase">Loading database permissions</p>
        </div>
      </div>
    );
  }

  // Active Session Protector
  if (user) {
    if (authenticatedView === 'create-task') {
      return <CreateTask onBack={() => setAuthenticatedView('dashboard')} />;
    }
    if (authenticatedView === 'edit-task' && editingTaskId) {
      return <EditTask taskId={editingTaskId} onBack={() => setAuthenticatedView('dashboard')} />;
    }
    return (
      <Dashboard 
        onViewCreateTask={() => setAuthenticatedView('create-task')} 
        onViewEditTask={(taskId) => {
          setEditingTaskId(taskId);
          setAuthenticatedView('edit-task');
        }}
      />
    );
  }

  // De-authenticated flow
  if (currentView === 'register') {
    return (
      <Register onNavigateToLogin={() => setCurrentView('login')} />
    );
  }

  return (
    <Login onNavigateToRegister={() => setCurrentView('register')} />
  );
};

export default function App() {
  return (
    <AuthProvider>
      <RootAppContent />
    </AuthProvider>
  );
}
