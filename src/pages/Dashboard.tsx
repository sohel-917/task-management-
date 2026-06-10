import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext';
import { db, handleFirestoreError, OperationType } from '../firebase/config';
import { Task } from '../types';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  setDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  serverTimestamp 
} from 'firebase/firestore';
import { 
  LogOut, 
  Plus, 
  Search, 
  CheckCircle2, 
  Circle, 
  Calendar, 
  Trash2, 
  Edit2, 
  X, 
  Filter, 
  Clock, 
  CheckSquare, 
  ListTodo,
  Sparkles,
  AlertCircle,
  TrendingUp,
  User,
  Power,
  ChevronRight,
  ClipboardList
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface DashboardProps {
  onViewCreateTask: () => void;
  onViewEditTask: (taskId: string) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ onViewCreateTask, onViewEditTask }) => {
  const { user, userProfile, logout } = useAuth();
  
  // Real-time tasks state
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'completed' | 'pending' | 'dueSoon'>('all');

  // Modal control states
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);

  // Deletion confirmation states
  const [taskToDelete, setTaskToDelete] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Task form fields
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDescription, setTaskDescription] = useState('');
  const [taskDueDate, setTaskDueDate] = useState('');

  // Editing state fields
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editDueDate, setEditDueDate] = useState('');
  const [editPriority, setEditPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [editStatus, setEditStatus] = useState<'pending' | 'completed'>('pending');

  // Firestore Snapshot Real-time connection
  useEffect(() => {
    if (!user) {
      setTasks([]);
      return;
    }

    const path = 'tasks';
    const q = query(
      collection(db, path),
      where('userId', '==', user.uid)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items: Task[] = [];
        snapshot.forEach((doc) => {
          const data = doc.data();
          items.push({
            id: doc.id,
            title: data.title || '',
            description: data.description || '',
            completed: !!data.completed,
            priority: data.priority || 'medium',
            status: data.status || (data.completed ? 'completed' : 'pending'),
            dueDate: data.dueDate || null,
            userId: data.userId || '',
            createdAt: data.createdAt?.toDate?.()?.toISOString() || new Date().toISOString(),
            updatedAt: data.updatedAt?.toDate?.()?.toISOString() || new Date().toISOString(),
          });
        });

        // Default Sort: Incomplete first, soonest deadlines, followed by newest created.
        items.sort((a, b) => {
          if (a.completed !== b.completed) {
            return a.completed ? 1 : -1;
          }
          if (a.dueDate && b.dueDate) {
            return a.dueDate.localeCompare(b.dueDate);
          }
          if (a.dueDate) return -1;
          if (b.dueDate) return 1;
          return b.createdAt.localeCompare(a.createdAt);
        });

        setTasks(items);
        setLoading(false);
        setError(null);
      },
      (err) => {
        console.error('Tasks stream fail:', err);
        setError('Unable to sync tasks in real-time. Check permissions.');
        handleFirestoreError(err, OperationType.LIST, path);
      }
    );

    return () => unsubscribe();
  }, [user]);

  // Statistics calculation helpers
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter(t => t.completed).length;
  const pendingTasks = totalTasks - completedTasks;
  const completionPercentage = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  // Filter & Search Logic
  const filteredTasks = useMemo(() => {
    return tasks.filter((task) => {
      const matchSearch = 
        task.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (task.description && task.description.toLowerCase().includes(searchQuery.toLowerCase()));

      let matchFilter = true;
      if (filter === 'completed') {
        matchFilter = task.completed;
      } else if (filter === 'pending') {
        matchFilter = !task.completed;
      } else if (filter === 'dueSoon') {
        if (!task.dueDate || task.completed) {
          matchFilter = false;
        } else {
          // Check if task is due within the next 3 days
          const diffTime = new Date(task.dueDate).getTime() - new Date().getTime();
          const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
          matchFilter = diffDays >= 0 && diffDays <= 3;
        }
      }

      return matchSearch && matchFilter;
    });
  }, [tasks, searchQuery, filter]);

  // Add a task handler
  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskTitle.trim() || !user) return;

    try {
      const tasksCollection = collection(db, 'tasks');
      const newTaskDocRef = doc(tasksCollection);
      const newTaskId = newTaskDocRef.id;

      await setDoc(newTaskDocRef, {
        id: newTaskId,
        title: taskTitle.trim(),
        description: taskDescription.trim() || null,
        completed: false,
        dueDate: taskDueDate || null,
        userId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      // Clear input fields
      setTaskTitle('');
      setTaskDescription('');
      setTaskDueDate('');
      setShowCreateModal(false);
    } catch (err) {
      console.error('Error creating task:', err);
    }
  };

  // Toggle checklist complete status
  const handleToggleComplete = async (task: Task) => {
    try {
      const taskDocRef = doc(db, 'tasks', task.id);
      const nextCompleted = !task.completed;
      await updateDoc(taskDocRef, {
        completed: nextCompleted,
        status: nextCompleted ? 'completed' : 'pending',
        updatedAt: serverTimestamp()
      });
    } catch (err) {
      console.error('Error updating task status:', err);
    }
  };

  // Trigger task editing popup
  const handleOpenEdit = (task: Task) => {
    setEditingTask(task);
    setEditTitle(task.title);
    setEditDescription(task.description || '');
    setEditDueDate(task.dueDate || '');
    setEditPriority(task.priority || 'medium');
    setEditStatus(task.status || (task.completed ? 'completed' : 'pending'));
    setShowEditModal(true);
  };

  // Edit action handler
  const handleUpdateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTask || !editTitle.trim()) return;

    try {
      const taskDocRef = doc(db, 'tasks', editingTask.id);
      await updateDoc(taskDocRef, {
        title: editTitle.trim(),
        description: editDescription.trim() || null,
        priority: editPriority,
        status: editStatus,
        completed: editStatus === 'completed',
        dueDate: editDueDate || null,
        updatedAt: serverTimestamp()
      });

      setEditingTask(null);
      setShowEditModal(false);
    } catch (err) {
      console.error('Error updating task:', err);
    }
  };

  // Delete task doc
  const handleDeleteTask = (taskId: string) => {
    setTaskToDelete(taskId);
  };

  const confirmDeleteTask = async () => {
    if (!taskToDelete) return;
    setIsDeleting(true);
    try {
      await deleteDoc(doc(db, 'tasks', taskToDelete));
      setTaskToDelete(null);
    } catch (err: any) {
      console.error('Error deleting task:', err);
      try {
        handleFirestoreError(err, OperationType.DELETE, `tasks/${taskToDelete}`);
      } catch (innerErr) {
        // Suppress or handle error visually
      }
    } finally {
      setIsDeleting(false);
    }
  };

  // Visual helper for overdue tag checks
  const getDueDateLabel = (task: Task) => {
    if (!task.dueDate) return null;
    const todayStr = new Date().toISOString().split('T')[0];
    const isOverdue = task.dueDate < todayStr && !task.completed;
    const isToday = task.dueDate === todayStr;

    if (isOverdue) {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 bg-rose-50 border border-rose-100 px-2 py-0.5 rounded-full select-none">
          <AlertCircle className="h-3 w-3" /> Overdue: {task.dueDate}
        </span>
      );
    } else if (isToday) {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-600 bg-amber-50 border border-amber-100 px-2 py-0.5 rounded-full select-none">
          <Clock className="h-3 w-3 animate-pulse" /> Today: {task.dueDate}
        </span>
      );
    } else {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-505 bg-slate-50 border border-slate-200 px-2 py-0.5 rounded-full select-none">
          <Calendar className="h-3 w-3" /> Due {task.dueDate}
        </span>
      );
    }
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-800 font-sans flex flex-col md:flex-row relative">
      
      {/* ERROR STATUS BAR */}
      {error && (
        <div className="fixed top-0 left-0 right-0 bg-rose-500 text-white text-center py-2 px-4 shadow-md z-50 text-xs font-bold flex items-center justify-center gap-2">
          <AlertCircle className="h-4 w-4 animate-bounce" />
          <span>{error}</span>
        </div>
      )}

      {/* LEFT NAVIGATION DRAWER / BAR */}
      <aside className="w-full md:w-80 bg-white border-r border-slate-200 p-6 flex flex-col justify-between shrink-0 md:h-screen md:sticky md:top-0">
        <div>
          {/* Logo Brand Header */}
          <div className="flex items-center gap-3 mb-8 select-none">
            <div className="p-2.5 bg-slate-900 text-white rounded-2xl shadow-md">
              <ClipboardList className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-extrabold text-lg text-slate-900 tracking-tight leading-none">TaskDesk</h1>
              <span className="text-[10px] text-slate-400 font-bold tracking-wider uppercase">Workspace Engine</span>
            </div>
          </div>

          {/* User Account Capsule */}
          <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4 mb-6">
            <div className="flex items-center gap-3.5">
              <div className="h-10 w-10 rounded-full bg-slate-900 text-white flex items-center justify-center text-sm font-black border border-slate-200">
                {userProfile?.displayName ? userProfile.displayName.slice(0, 2).toUpperCase() : 'US'}
              </div>
              <div className="overflow-hidden">
                <p className="text-xs font-bold text-slate-800 truncate">{userProfile?.displayName || 'Workspace Client'}</p>
                <p className="text-[10px] text-slate-400/90 font-medium truncate">{user?.email || 'Federated Guest'}</p>
              </div>
            </div>
          </div>

          {/* Productivity progress visualizer */}
          <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4.5 space-y-3">
            <div className="flex justify-between items-center">
              <h3 className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider">Completion Target</h3>
              <span className="text-xs font-extrabold text-slate-800">{completionPercentage}%</span>
            </div>
            <div className="w-full bg-slate-200 h-2 rounded-full overflow-hidden">
              <motion.div 
                className="bg-slate-900 h-full rounded-full" 
                layout 
                initial={{ width: 0 }}
                animate={{ width: `${completionPercentage}%` }}
                transition={{ duration: 0.5, ease: 'easeOut' }}
              />
            </div>
            <p className="text-[10px] text-slate-400 leading-relaxed">
              {completionPercentage === 100 
                ? '⭐ Incredible! All task items checked.' 
                : completionPercentage >= 50 
                ? '👍 Good pace! Over halfway completed.' 
                : '🎯 Start checking off items to build momentum.'}
            </p>
          </div>
        </div>

        {/* LOGOUT CAPSULE */}
        <div className="pt-4 border-t border-slate-100 mt-6 md:mt-0">
          <button 
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 border border-slate-200 rounded-xl text-xs font-bold text-slate-500 hover:text-rose-600 hover:bg-rose-50/50 hover:border-rose-100 transition-all cursor-pointer"
          >
            <Power className="w-4 h-4" />
            Terminate Session
          </button>
        </div>
      </aside>

      {/* MAIN LAYOUT CANVAS */}
      <main className="flex-1 p-4 sm:p-8 space-y-6 md:h-screen md:overflow-y-auto">
        
        {/* HEADING SECTION */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-2xl font-black text-slate-900 tracking-tight">
              Hello, {userProfile?.displayName || 'User'}! 👋
            </h2>
            <p className="text-sm text-slate-400 font-medium">
              Let's organize and tackle your goals for today.
            </p>
          </div>

          <button 
            onClick={onViewCreateTask}
            className="px-5 py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md hover:shadow-lg transition-all cursor-pointer active:scale-98"
          >
            <Plus className="h-4 w-4" />
            Create Task
          </button>
        </div>

        {/* STATS COUNT CARDS GRID */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          {/* Card 1: Total Tasks */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200/60 shadow-sm flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Total Tasks</p>
              <h3 className="text-2xl font-black text-slate-900">{totalTasks}</h3>
            </div>
            <div className="p-3 bg-indigo-50 border border-indigo-100 rounded-2xl text-indigo-500">
              <ListTodo className="h-5 w-5" />
            </div>
          </div>

          {/* Card 2: Completed Tasks */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200/60 shadow-sm flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Completed Tasks</p>
              <h3 className="text-2xl font-black text-emerald-600">{completedTasks}</h3>
            </div>
            <div className="p-3 bg-emerald-50 border border-emerald-100 rounded-2xl text-emerald-500">
              <CheckSquare className="h-5 w-5" />
            </div>
          </div>

          {/* Card 3: Pending Tasks */}
          <div className="bg-white rounded-2xl p-5 border border-slate-200/60 shadow-sm flex items-center justify-between">
            <div className="space-y-1">
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Pending Tasks</p>
              <h3 className="text-2xl font-black text-amber-600">{pendingTasks}</h3>
            </div>
            <div className="p-3 bg-amber-50 border border-amber-100 rounded-2xl text-amber-500">
              <Clock className="h-5 w-5" />
            </div>
          </div>
        </div>

        {/* FILTER & INTEGRATED SEARCH BAR */}
        <div className="bg-white rounded-2xl border border-slate-200/60 p-4 shadow-sm flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
          {/* Action search input */}
          <div className="relative flex-1">
            <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
              <Search className="h-4 w-4" />
            </span>
            <input 
              type="text"
              placeholder="Search tasks by title or details..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 hover:border-slate-350 focus:border-slate-900 rounded-xl py-2.5 pl-10 pr-4 text-xs font-medium placeholder:text-slate-400/90 text-slate-800 outline-none focus:bg-white transition-all"
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery('')}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 focus:outline-none"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Filtering Dropdown Group */}
          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {(['all', 'pending', 'completed', 'dueSoon'] as const).map((opt) => (
              <button
                key={opt}
                onClick={() => setFilter(opt)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold leading-none capitalize transition-all cursor-pointer ${
                  filter === opt 
                    ? 'bg-slate-900 text-white shadow-xs' 
                    : 'bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-500 hover:text-slate-800'
                }`}
              >
                {opt === 'dueSoon' ? '⏰ Due Soon' : opt}
              </button>
            ))}
          </div>
        </div>

        {/* LOADING HANDLER */}
        {loading ? (
          <div className="flex flex-col items-center justify-center p-20 space-y-4">
            <div className="w-10 h-10 border-4 border-slate-200 border-t-slate-900 rounded-full animate-spin" />
            <p className="text-xs font-semibold text-slate-400 animate-pulse uppercase tracking-widest">Loading secure database</p>
          </div>
        ) : (
          <div className="space-y-4">
            
            {/* TASKS LIST */}
            <AnimatePresence mode="popLayout">
              {filteredTasks.length === 0 ? (
                <motion.div 
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  className="bg-white border border-dashed border-slate-250 rounded-2xl p-16 text-center space-y-4"
                >
                  <div className="w-12 h-12 bg-slate-50 rounded-2xl flex items-center justify-center mx-auto text-slate-350 border border-slate-100">
                    <ClipboardList className="h-5 w-5" />
                  </div>
                  <div className="space-y-1">
                    <h3 className="text-sm font-bold text-slate-800">No matching tasks found</h3>
                    <p className="text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
                      {searchQuery || filter !== 'all' 
                        ? 'Try clearing searches or dynamic filters to see existing items.' 
                        : 'Create a new task to start organizing your schedule instantly.'}
                    </p>
                  </div>
                  {(!searchQuery && filter === 'all') && (
                    <button 
                      onClick={onViewCreateTask}
                      className="px-4 py-2 border border-slate-250 hover:bg-slate-50 rounded-xl text-xs font-bold text-slate-600 transition-all cursor-pointer mx-auto inline-flex items-center gap-1.5"
                    >
                      <Plus className="h-3.5 w-3.5" /> Start First Task
                    </button>
                  )}
                </motion.div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {filteredTasks.map((task) => (
                    <motion.div
                      key={task.id}
                      layout
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      transition={{ duration: 0.2 }}
                      className={`bg-white border rounded-2xl p-5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between space-y-4 ${
                        task.completed 
                          ? 'border-emerald-200/80 bg-emerald-50/10' 
                          : 'border-slate-205'
                      }`}
                    >
                      <div className="space-y-2">
                        {/* Header Checkbox + Title */}
                        <div className="flex items-start gap-3">
                          <button 
                            type="button" 
                            onClick={() => handleToggleComplete(task)}
                            className="text-slate-400 hover:text-emerald-500 transition-colors focus:outline-none shrink-0"
                          >
                            {task.completed ? (
                              <CheckCircle2 className="h-5 w-5 text-emerald-500 fill-emerald-50" />
                            ) : (
                              <Circle className="h-5 w-5 text-slate-300" />
                            )}
                          </button>
                          
                          <div className="overflow-hidden space-y-1">
                            <h4 className={`text-sm font-bold tracking-tight break-words ${
                              task.completed 
                                ? 'text-slate-400 line-through decoration-slate-350' 
                                : 'text-slate-800'
                            }`}>
                              {task.title}
                            </h4>
                            
                            {task.description && (
                              <p className={`text-xs leading-relaxed break-all ${
                                task.completed ? 'text-slate-400/85' : 'text-slate-505 font-medium'
                              }`}>
                                {task.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Footer tags and CRUD actions */}
                      <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {getDueDateLabel(task)}
                          {task.priority && (
                            <span className={`px-2 py-0.5 text-[9px] font-black tracking-wider uppercase rounded-md border select-none ${
                              task.priority === 'high' 
                                ? 'text-rose-750 bg-rose-50 border-rose-100' 
                                : task.priority === 'medium'
                                ? 'text-amber-700 bg-amber-50 border-amber-100'
                                : 'text-slate-500 bg-slate-50 border-slate-200'
                            }`}>
                              {task.priority}
                            </span>
                          )}
                          {task.status && (
                            <span className={`px-2 py-0.5 text-[9px] font-black tracking-wider uppercase rounded-md border select-none ${
                              task.status === 'completed' 
                                ? 'text-emerald-700 bg-emerald-50 border-emerald-100' 
                                : 'text-amber-600 bg-amber-50/50 border-amber-100/50'
                            }`}>
                              {task.status}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <button 
                            onClick={() => onViewEditTask(task.id)}
                            title="Edit task items"
                            className="p-2 text-slate-400 hover:text-slate-700 bg-slate-50 hover:bg-slate-100 rounded-xl transition-all cursor-pointer"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                          
                          <button 
                            onClick={() => handleDeleteTask(task.id)}
                            title="Delete task item"
                            className="p-2 text-slate-400 hover:text-rose-500 bg-rose-50/20 hover:bg-rose-50 hover:border-rose-100 rounded-xl transition-all cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  ))}
                </div>
              )}
            </AnimatePresence>

          </div>
        )}

      </main>

      {/* CREATE DIALOG MODAL (POPUP AT THE OVERLAY) */}
      <AnimatePresence>
        {showCreateModal && (
          <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="bg-white rounded-3xl border border-slate-100 p-6 w-full max-w-lg shadow-xl relative"
            >
              <button 
                onClick={() => setShowCreateModal(false)}
                className="absolute top-5 right-5 p-1 text-slate-400 hover:text-slate-750 hover:bg-slate-100 rounded-lg cursor-pointer transition-all"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="space-y-1 mb-5">
                <h3 className="text-base font-black text-slate-900">Create Workspace Task</h3>
                <p className="text-xs text-slate-400 font-medium">Add task details to track productivity benchmarks.</p>
              </div>

              <form onSubmit={handleCreateTask} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Task Title</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Schedule visual design audit..."
                    value={taskTitle}
                    onChange={(e) => setTaskTitle(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 hover:border-slate-300 focus:border-slate-900 rounded-xl px-4 py-2.5 text-xs font-semibold text-slate-800 outline-none transition-colors"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Detailed Description</label>
                  <textarea
                    rows={3}
                    placeholder="e.g. Refine sidebar margin densities for pristine Swiss visual structures..."
                    value={taskDescription}
                    onChange={(e) => setTaskDescription(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 hover:border-slate-300 focus:border-slate-900 rounded-xl px-4 py-2.5 text-xs font-semibold text-slate-800 outline-none transition-colors resize-none"
                  />
                </div>

                <div className="space-y-1.5 bg-slate-50 border border-slate-100 p-4 rounded-2xl flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Due Date deadline</label>
                    <span className="text-[10px] text-slate-404">Optional objective timeline</span>
                  </div>
                  <input
                    type="date"
                    value={taskDueDate}
                    onChange={(e) => setTaskDueDate(e.target.value)}
                    className="bg-white border border-slate-200/80 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-700 focus:border-slate-900 outline-none"
                  />
                </div>

                <div className="pt-4 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-500 hover:text-slate-700 font-bold text-xs cursor-pointer transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs cursor-pointer shadow-md transition-all active:scale-98"
                  >
                    Confirm Task
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* EDITING DIALOG MODAL */}
      <AnimatePresence>
        {showEditModal && (
          <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="bg-white rounded-3xl border border-slate-100 p-6 w-full max-w-lg shadow-xl relative"
            >
              <button 
                onClick={() => setShowEditModal(false)}
                className="absolute top-5 right-5 p-1 text-slate-400 hover:text-slate-750 hover:bg-slate-100 rounded-lg cursor-pointer transition-all"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="space-y-1 mb-5">
                <h3 className="text-base font-black text-slate-900">Update Task Details</h3>
                <p className="text-xs text-slate-400 font-medium">Modify this workspace item details.</p>
              </div>

              <form onSubmit={handleUpdateTask} className="space-y-4">
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Task Title</label>
                  <input
                    type="text"
                    required
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 hover:border-slate-300 focus:border-slate-900 rounded-xl px-4 py-2.5 text-xs font-semibold text-slate-800 outline-none transition-colors"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Detailed Description</label>
                  <textarea
                    rows={3}
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 hover:border-slate-300 focus:border-slate-900 rounded-xl px-4 py-2.5 text-xs font-semibold text-slate-800 outline-none transition-colors resize-none"
                  />
                </div>

                {/* Edit Priority & Status */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Priority</label>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['low', 'medium', 'high'] as const).map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => setEditPriority(lvl)}
                          className={`py-2 px-1 text-[11px] font-extrabold capitalize rounded-xl border text-center transition-all cursor-pointer ${
                            editPriority === lvl 
                              ? 'bg-slate-900 text-white border-slate-900' 
                              : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {lvl}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Status</label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(['pending', 'completed'] as const).map((stat) => (
                        <button
                          key={stat}
                          type="button"
                          onClick={() => setEditStatus(stat)}
                          className={`py-2 px-1 text-[11px] font-extrabold capitalize rounded-xl border text-center transition-all cursor-pointer ${
                            editStatus === stat 
                              ? 'bg-slate-900 text-white border-slate-900' 
                              : 'bg-slate-50 text-slate-650 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          {stat === 'pending' ? 'Pending' : 'Completed'}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5 bg-slate-50 border border-slate-100 p-4 rounded-2xl flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                  <div>
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">Due Date deadline</label>
                    <span className="text-[10px] text-slate-404">Optional timeline update</span>
                  </div>
                  <input
                    type="date"
                    value={editDueDate}
                    onChange={(e) => setEditDueDate(e.target.value)}
                    className="bg-white border border-slate-200/80 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-700 focus:border-slate-900 outline-none"
                  />
                </div>

                <div className="pt-4 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowEditModal(false)}
                    className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-500 hover:text-slate-700 font-bold text-xs cursor-pointer transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs cursor-pointer shadow-md transition-all active:scale-98"
                  >
                    Save Changes
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* DELETE CONFIRMATION MODAL */}
      <AnimatePresence>
        {taskToDelete && (
          <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              className="bg-white rounded-3xl border border-slate-100 p-6 w-full max-w-md shadow-xl relative animate-in fade-in zoom-in-95 duration-200"
            >
              <button
                onClick={() => setTaskToDelete(null)}
                disabled={isDeleting}
                className="absolute top-5 right-5 p-1 text-slate-400 hover:text-slate-750 hover:bg-slate-100 rounded-lg cursor-pointer transition-all disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>

              <div className="flex items-start gap-4 mb-5">
                <div className="p-3 bg-rose-50 text-rose-600 rounded-2xl shrink-0">
                  <AlertCircle className="h-6 w-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-black text-slate-900">Delete Task</h3>
                  <p className="text-xs text-slate-500 font-medium leading-relaxed">
                    Are you sure you want to permanently delete this task? This action cannot be undone and will immediately sync across your workspace.
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setTaskToDelete(null)}
                  disabled={isDeleting}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-500 hover:text-emerald-800 font-bold text-xs cursor-pointer transition-colors disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={confirmDeleteTask}
                  disabled={isDeleting}
                  className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs cursor-pointer shadow-md hover:shadow-lg transition-all active:scale-98 flex items-center gap-1.5 disabled:opacity-50"
                >
                  {isDeleting ? 'Deleting...' : 'Yes, Delete Task'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
};
