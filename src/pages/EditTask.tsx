import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { db, handleFirestoreError, OperationType } from '../firebase/config';
import { doc, getDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { 
  ClipboardList, 
  ArrowLeft, 
  AlertCircle, 
  CheckCircle, 
  Save, 
  Sparkles,
  Loader2
} from 'lucide-react';

interface EditTaskProps {
  taskId: string;
  onBack: () => void;
}

export const EditTask: React.FC<EditTaskProps> = ({ taskId, onBack }) => {
  const { user } = useAuth();

  // Form Field States
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [status, setStatus] = useState<'pending' | 'completed'>('pending');
  const [dueDate, setDueDate] = useState('');

  // UI States
  const [isLoading, setIsLoading] = useState(true);
  const [errors, setErrors] = useState<{ [key: string]: string }>({});
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [generalError, setGeneralError] = useState<string | null>(null);

  // Fetch the task data on mount
  useEffect(() => {
    const fetchTask = async () => {
      if (!user) {
        setGeneralError('Your user session is invalid. Proceeding requires active authentication.');
        setIsLoading(false);
        return;
      }

      try {
        setIsLoading(true);
        setGeneralError(null);
        
        const docRef = doc(db, 'tasks', taskId);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
          const data = docSnap.data();
          
          // Verify ownership: users shouldn't edit another user's tasks
          if (data.userId !== user.uid) {
            setGeneralError('Access Denied. You do not have permission to edit this task.');
            setIsLoading(false);
            return;
          }

          setTitle(data.title || '');
          setDescription(data.description || '');
          setPriority(data.priority || 'medium');
          setStatus(data.status || (data.completed ? 'completed' : 'pending'));
          setDueDate(data.dueDate || '');
        } else {
          setGeneralError('Workspace task not found. It may have been deleted.');
        }
      } catch (err: any) {
        console.error('Error fetching task document:', err);
        setGeneralError('Failed to load task details from database.');
        try {
          handleFirestoreError(err, OperationType.GET, `tasks/${taskId}`);
        } catch (innerErr) {
          // Suppress error bubble
        }
      } finally {
        setIsLoading(false);
      }
    };

    fetchTask();
  }, [taskId, user]);

  // Validate form fields
  const validateForm = (): boolean => {
    const newErrors: { [key: string]: string } = {};

    // Title validation
    if (!title.trim()) {
      newErrors.title = 'Task title is required.';
    } else if (title.trim().length > 150) {
      newErrors.title = 'Title must be 150 characters or less.';
    }

    // Description validation
    if (!description.trim()) {
      newErrors.description = 'Detailed description is required.';
    } else if (description.trim().length > 1000) {
      newErrors.description = 'Description must be 1000 characters or less.';
    }

    // Priority validation
    if (!priority) {
      newErrors.priority = 'Please select a priority level.';
    } else if (!['low', 'medium', 'high'].includes(priority)) {
      newErrors.priority = 'Invalid priority level selected.';
    }

    // Status validation
    if (!status) {
      newErrors.status = 'Please select a task status.';
    } else if (!['pending', 'completed'].includes(status)) {
      newErrors.status = 'Invalid status selected.';
    }

    // Due Date validation
    if (!dueDate) {
      newErrors.dueDate = 'Please specify a due date deadline.';
    } else {
      const selectedDate = new Date(dueDate);
      if (isNaN(selectedDate.getTime())) {
        newErrors.dueDate = 'Please enter a valid format calendar date.';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneralError(null);

    if (!user) {
      setGeneralError('Your user session is invalid. Proceeding requires active authentication.');
      return;
    }

    if (!validateForm()) {
      return;
    }

    setIsSaving(true);

    try {
      const docRef = doc(db, 'tasks', taskId);
      await updateDoc(docRef, {
        title: title.trim(),
        description: description.trim(),
        priority,
        status,
        completed: status === 'completed',
        dueDate,
        updatedAt: serverTimestamp()
      });

      setSaveSuccess(true);
      
      // Auto-redirect back to dashboard view after brief feedback
      setTimeout(() => {
        onBack();
      }, 1000);

    } catch (err: any) {
      console.error('Error updating task in Firestore:', err);
      setGeneralError('Failed to record task updates. Please try again.');
      
      try {
        handleFirestoreError(err, OperationType.UPDATE, `tasks/${taskId}`);
      } catch (innerError) {
        // Suppress additional bubbles to handle visually
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-800 font-sans flex flex-col md:flex-row relative">
      
      {/* STATIC DECORATIVE ASIDE SIDEBAR */}
      <aside className="w-full md:w-80 bg-white border-r border-slate-200 p-6 flex flex-col justify-between shrink-0 md:h-screen md:sticky md:top-0">
        <div>
          {/* Logo brand header */}
          <div className="flex items-center gap-3 mb-8 select-none">
            <div className="p-2.5 bg-slate-900 text-white rounded-2xl shadow-md">
              <ClipboardList className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-extrabold text-lg text-slate-900 tracking-tight leading-none">TaskDesk</h1>
              <span className="text-[10px] text-slate-404 font-bold tracking-wider uppercase">Workspace Engine</span>
            </div>
          </div>

          <div className="space-y-4">
            <button 
              onClick={onBack}
              className="w-full flex items-center gap-2.5 px-4 py-3 border border-slate-200 rounded-xl text-xs font-bold text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-all cursor-pointer"
            >
              <ArrowLeft className="h-4 w-4" />
              Return to Dashboard
            </button>

            <div className="bg-slate-50 border border-slate-100 rounded-2xl p-4.5 space-y-3">
              <div className="flex items-center gap-2 text-slate-700">
                <Sparkles className="h-4 w-4 text-amber-500 animate-pulse" />
                <h3 className="text-xs font-black uppercase tracking-wider">Workspace Editor</h3>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed font-semibold">
                Revise properties of this objective. Changes are verified in real time before persisting to your account.
              </p>
            </div>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 mt-6 md:mt-0">
          <p className="text-[10px] text-slate-350 font-bold tracking-wider uppercase text-center select-none">
            Secure Relational Node
          </p>
        </div>
      </aside>

      {/* MAIN LAYOUT CANVAS */}
      <main className="flex-1 p-4 sm:p-8 space-y-6 md:h-screen md:overflow-y-auto">
        
        {/* TOP PATH HEADER */}
        <div className="flex items-center gap-2 text-xs font-bold text-slate-400 select-none">
          <span className="hover:text-slate-600 cursor-pointer" onClick={onBack}>Dashboard</span>
          <span>/</span>
          <span className="text-slate-800">Edit Task</span>
        </div>

        {/* HEADING SECTION */}
        <div className="space-y-1">
          <h2 className="text-2xl font-black text-slate-900 tracking-tight">
            Edit Workspace Task
          </h2>
          <p className="text-sm text-slate-405 font-medium">
            Update properties of your objective to maintain accurate workflow reports.
          </p>
        </div>

        {/* LOAD STATE */}
        {isLoading ? (
          <div className="bg-white rounded-3xl border border-slate-200/60 p-12 text-center flex flex-col items-center justify-center space-y-3 max-w-3xl min-h-[400px]">
            <Loader2 className="h-8 w-8 text-slate-950 animate-spin" />
            <p className="text-xs font-bold text-slate-605">Retrieving task blueprint...</p>
          </div>
        ) : (
          <>
            {/* ALERTS AND STATUS CAPSULES */}
            {generalError && (
              <div className="bg-rose-50 border border-rose-100 text-rose-700 text-xs rounded-2xl p-4 flex items-start gap-3 shadow-xs">
                <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">Execution Failed</p>
                  <p className="font-medium text-rose-504">{generalError}</p>
                </div>
              </div>
            )}

            {saveSuccess && (
              <div className="bg-emerald-50 border border-emerald-100 text-emerald-700 text-xs rounded-2xl p-4 flex items-start gap-3 shadow-xs">
                <CheckCircle className="h-5 w-5 shrink-0 mt-0.5 animate-bounce" />
                <div>
                  <p className="font-bold">Task successfully updated</p>
                  <p className="font-medium text-emerald-505">Redirecting to project workspace dashboard...</p>
                </div>
              </div>
            )}

            {/* EDIT FORM CARD */}
            {!generalError && (
              <div className="bg-white rounded-3xl border border-slate-200/60 shadow-sm overflow-hidden max-w-3xl">
                <form onSubmit={handleSave} className="p-6 sm:p-8 space-y-6">
                  
                  {/* Task Title Field */}
                  <div className="space-y-1.5">
                    <label htmlFor="task-title-input" className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">
                      Task Title
                    </label>
                    <input
                      id="task-title-input"
                      type="text"
                      placeholder="e.g. Implement visual design audit recommendations"
                      value={title}
                      onChange={(e) => {
                        setTitle(e.target.value);
                        if (errors.title) {
                          setErrors(prev => ({ ...prev, title: '' }));
                        }
                      }}
                      className={`w-full bg-slate-50 border rounded-xl px-4 py-3 text-xs font-semibold text-slate-800 outline-none transition-all ${
                        errors.title 
                          ? 'border-rose-300 focus:border-rose-500 bg-rose-50/10' 
                          : 'border-slate-200 hover:border-slate-300 focus:border-slate-900 focus:bg-white'
                      }`}
                    />
                    {errors.title && (
                      <p className="text-[11px] text-rose-600 font-semibold flex items-center gap-1.5 pt-1">
                        <AlertCircle className="h-3.5 w-3.5" />
                        {errors.title}
                      </p>
                    )}
                  </div>

                  {/* Detailed Description Field */}
                  <div className="space-y-1.5">
                    <label htmlFor="task-desc-input" className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">
                      Detailed Description
                    </label>
                    <textarea
                      id="task-desc-input"
                      rows={4}
                      placeholder="e.g. Refine sidebar margin densities for pristine Swiss visual structures, verify interactive checkbox micro-interactions, and compile all responsive visual components."
                      value={description}
                      onChange={(e) => {
                        setDescription(e.target.value);
                        if (errors.description) {
                          setErrors(prev => ({ ...prev, description: '' }));
                        }
                      }}
                      className={`w-full bg-slate-50 border rounded-xl px-4 py-3 text-xs font-semibold text-slate-800 outline-none transition-all resize-none ${
                        errors.description 
                          ? 'border-rose-300 focus:border-rose-500 bg-rose-50/10' 
                          : 'border-slate-200 hover:border-slate-300 focus:border-slate-900 focus:bg-white'
                      }`}
                    />
                    {errors.description && (
                      <p className="text-[11px] text-rose-600 font-semibold flex items-center gap-1.5 pt-1">
                        <AlertCircle className="h-3.5 w-3.5" />
                        {errors.description}
                      </p>
                    )}
                  </div>

                  {/* Row Layout: Priority & Status picker */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    
                    {/* Priority Radio Cards Selection */}
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">
                        Priority Rating
                      </label>
                      <div className="grid grid-cols-3 gap-2">
                        {(['low', 'medium', 'high'] as const).map((lvl) => {
                          const colorScheme = 
                            lvl === 'high' 
                              ? 'border-rose-200 hover:bg-rose-50/30 text-rose-700 bg-rose-50/10' 
                              : lvl === 'medium' 
                              ? 'border-amber-200 hover:bg-amber-50/30 text-amber-700 bg-amber-50/10' 
                              : 'border-slate-200 hover:bg-slate-50 text-slate-600';

                          const selectedScheme = 
                            lvl === 'high' 
                              ? 'bg-rose-500 text-white border-rose-500 shadow-sm' 
                              : lvl === 'medium' 
                              ? 'bg-amber-500 text-white border-amber-500 shadow-sm' 
                              : 'bg-slate-900 text-white border-slate-900 shadow-sm';

                          return (
                            <button
                              key={lvl}
                              type="button"
                              onClick={() => {
                                setPriority(lvl);
                                if (errors.priority) {
                                  setErrors(prev => ({ ...prev, priority: '' }));
                                }
                              }}
                              className={`py-3 px-2 border rounded-xl text-xs font-extrabold capitalize text-center transition-all cursor-pointer ${
                                priority === lvl ? selectedScheme : colorScheme
                              }`}
                            >
                              {lvl}
                            </button>
                          );
                        })}
                      </div>
                      {errors.priority && (
                        <p className="text-[11px] text-rose-600 font-semibold flex items-center gap-1.5 pt-1">
                          <AlertCircle className="h-3.5 w-3.5" />
                          {errors.priority}
                        </p>
                      )}
                    </div>

                    {/* Status Radio Cards Selection */}
                    <div className="space-y-2">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">
                        Current Status
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        {(['pending', 'completed'] as const).map((stat) => {
                          const selectedScheme = 
                            stat === 'completed' 
                              ? 'bg-emerald-500 text-white border-emerald-500 shadow-sm' 
                              : 'bg-slate-900 text-white border-slate-900 shadow-sm';

                          const colorScheme = 
                            stat === 'completed' 
                              ? 'border-emerald-200 hover:bg-emerald-50/30 text-emerald-700 bg-emerald-50/10' 
                              : 'border-slate-200 hover:bg-slate-50 text-slate-600';

                          return (
                            <button
                              key={stat}
                              type="button"
                              onClick={() => {
                                setStatus(stat);
                                if (errors.status) {
                                  setErrors(prev => ({ ...prev, status: '' }));
                                }
                              }}
                              className={`py-3 px-2 border rounded-xl text-xs font-extrabold capitalize text-center transition-all cursor-pointer ${
                                status === stat ? selectedScheme : colorScheme
                              }`}
                            >
                              {stat === 'pending' ? 'Pending' : 'Completed'}
                            </button>
                          );
                        })}
                      </div>
                      {errors.status && (
                        <p className="text-[11px] text-rose-600 font-semibold flex items-center gap-1.5 pt-1">
                          <AlertCircle className="h-3.5 w-3.5" />
                          {errors.status}
                        </p>
                      )}
                    </div>

                  </div>

                  {/* Target Due Date Field */}
                  <div className="space-y-1.5 bg-slate-50 border border-slate-100 p-5 rounded-2xl flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
                    <div className="space-y-0.5">
                      <label htmlFor="task-duedate-input" className="text-[10px] font-black text-slate-400 uppercase tracking-widest block">
                        Due Date Deadline
                      </label>
                      <p className="text-[10px] text-slate-400 font-semibold leading-normal">
                        Specify physical calendar timeline target.
                      </p>
                    </div>
                    
                    <div className="relative shrink-0">
                      <input
                        id="task-duedate-input"
                        type="date"
                        value={dueDate}
                        onChange={(e) => {
                          setDueDate(e.target.value);
                          if (errors.dueDate) {
                            setErrors(prev => ({ ...prev, dueDate: '' }));
                          }
                        }}
                        className={`bg-white border rounded-xl px-3.5 py-2 text-xs font-bold text-slate-705 focus:border-slate-900 outline-none transition-colors ${
                          errors.dueDate ? 'border-rose-300 bg-rose-50/20' : 'border-slate-200'
                        }`}
                      />
                    </div>
                  </div>
                  {errors.dueDate && (
                    <p className="text-[11px] text-rose-600 font-semibold flex items-center gap-1.5">
                      <AlertCircle className="h-3.5 w-3.5" />
                      {errors.dueDate}
                    </p>
                  )}

                  {/* Action Save/Cancel Buttons */}
                  <div className="pt-6 border-t border-slate-100 flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-3">
                    <button
                      type="button"
                      onClick={onBack}
                      disabled={isSaving}
                      className="px-5 py-3 rounded-2xl border border-slate-250 text-slate-500 hover:text-slate-800 hover:bg-slate-50 font-bold text-xs cursor-pointer transition-all disabled:opacity-50 select-none text-center"
                    >
                      Cancel
                    </button>
                    
                    <button
                      type="submit"
                      disabled={isSaving || saveSuccess}
                      className="px-6 py-3 rounded-2xl bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md hover:shadow-lg transition-all cursor-pointer active:scale-98 disabled:opacity-50 select-none"
                    >
                      <Save className="h-4 w-4" />
                      {isSaving ? 'Updating Task...' : 'Save Changes'}
                    </button>
                  </div>

                </form>
              </div>
            )}
          </>
        )}

      </main>

    </div>
  );
};
