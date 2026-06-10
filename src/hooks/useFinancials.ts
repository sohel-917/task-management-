import { useEffect, useState, useMemo } from 'react';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  doc, 
  setDoc, 
  updateDoc, 
  deleteDoc, 
  serverTimestamp 
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase/config';
import { useAuth } from '../context/AuthContext';
import { Transaction, BudgetLimit, SavingsGoal, BehavioralHealthScore, TransactionType } from '../types';

export const useFinancials = () => {
  const { user } = useAuth();
  
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [budgets, setBudgets] = useState<BudgetLimit[]>([]);
  const [goals, setGoals] = useState<SavingsGoal[]>([]);
  
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // 1. Listen for Transactions
  useEffect(() => {
    if (!user) {
      setTransactions([]);
      return;
    }

    const path = 'transactions';
    const q = query(
      collection(db, path),
      where('userId', '==', user.uid)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items: Transaction[] = [];
        snapshot.forEach((doc) => {
          const data = doc.data();
          items.push({
            id: doc.id,
            title: data.title || '',
            merchant: data.merchant || '',
            amount: Number(data.amount) || 0,
            category: data.category || 'Uncategorized',
            type: (data.type as TransactionType) || 'expense',
            date: data.date || '',
            isImpulsive: !!data.isImpulsive,
            userId: data.userId || '',
            createdAt: data.createdAt?.toDate?.()?.toISOString() || new Date().toISOString(),
            updatedAt: data.updatedAt?.toDate?.()?.toISOString() || new Date().toISOString(),
          });
        });

        // Default sort transactions by date desc, then by createdAt desc
        items.sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
        setTransactions(items);
        setError(null);
      },
      (err) => {
        console.error('Transactions stream fail:', err);
        handleFirestoreError(err, OperationType.LIST, path);
      }
    );

    return () => unsubscribe();
  }, [user]);

  // 2. Listen for Budgets
  useEffect(() => {
    if (!user) {
      setBudgets([]);
      return;
    }

    const path = 'budgets';
    const q = query(
      collection(db, path),
      where('userId', '==', user.uid)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items: BudgetLimit[] = [];
        snapshot.forEach((doc) => {
          const data = doc.data();
          items.push({
            id: doc.id,
            category: data.category || '',
            limit: Number(data.limit) || 0,
            userId: data.userId || '',
            createdAt: data.createdAt?.toDate?.()?.toISOString() || new Date().toISOString(),
          });
        });
        setBudgets(items);
      },
      (err) => {
        console.error('Budgets stream fail:', err);
        handleFirestoreError(err, OperationType.LIST, path);
      }
    );

    return () => unsubscribe();
  }, [user]);

  // 3. Listen for Savings Goals
  useEffect(() => {
    if (!user) {
      setGoals([]);
      setLoading(false);
      return;
    }

    const path = 'savingsGoals';
    const q = query(
      collection(db, path),
      where('userId', '==', user.uid)
    );

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items: SavingsGoal[] = [];
        snapshot.forEach((doc) => {
          const data = doc.data();
          items.push({
            id: doc.id,
            title: data.title || '',
            target: Number(data.target) || 0,
            current: Number(data.current) || 0,
            deadline: data.deadline || '',
            userId: data.userId || '',
            createdAt: data.createdAt?.toDate?.()?.toISOString() || new Date().toISOString(),
          });
        });
        setGoals(items);
        setLoading(false);
      },
      (err) => {
        console.error('Goals stream fail:', err);
        setLoading(false);
        handleFirestoreError(err, OperationType.LIST, path);
      }
    );

    return () => unsubscribe();
  }, [user]);

  // CRUD Operations for Transactions
  const addTransaction = async (tx: Omit<Transaction, 'id' | 'userId' | 'createdAt' | 'updatedAt'>) => {
    if (!user) throw new Error('User required.');
    const colRef = collection(db, 'transactions');
    const newDoc = doc(colRef);
    const path = `transactions/${newDoc.id}`;

    try {
      await setDoc(newDoc, {
        id: newDoc.id,
        ...tx,
        amount: Number(tx.amount),
        userId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const updateTransaction = async (id: string, fields: Partial<Omit<Transaction, 'id' | 'userId' | 'createdAt' | 'updatedAt'>>) => {
    if (!user) throw new Error('User required.');
    const path = `transactions/${id}`;
    const docRef = doc(db, 'transactions', id);

    try {
      await updateDoc(docRef, {
        ...fields,
        amount: fields.amount !== undefined ? Number(fields.amount) : undefined,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const deleteTransaction = async (id: string) => {
    if (!user) throw new Error('User required.');
    const path = `transactions/${id}`;
    const docRef = doc(db, 'transactions', id);

    try {
      await deleteDoc(docRef);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  // CRUD Operations for Budgets
  const saveBudget = async (category: string, limit: number) => {
    if (!user) throw new Error('User required.');
    
    // Check if category budget already exists
    const existingBudget = budgets.find(b => b.category.toLowerCase() === category.toLowerCase());
    
    if (existingBudget) {
      const path = `budgets/${existingBudget.id}`;
      const docRef = doc(db, 'budgets', existingBudget.id);
      try {
        await updateDoc(docRef, {
          limit: Number(limit)
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    } else {
      const colRef = collection(db, 'budgets');
      const newDoc = doc(colRef);
      const path = `budgets/${newDoc.id}`;
      try {
        await setDoc(newDoc, {
          id: newDoc.id,
          category,
          limit: Number(limit),
          userId: user.uid,
          createdAt: serverTimestamp()
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    }
  };

  const deleteBudget = async (id: string) => {
    if (!user) throw new Error('User required.');
    const path = `budgets/${id}`;
    const docRef = doc(db, 'budgets', id);

    try {
      await deleteDoc(docRef);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  // CRUD Operations for Savings Goals
  const addSavingsGoal = async (goal: Omit<SavingsGoal, 'id' | 'userId' | 'createdAt'>) => {
    if (!user) throw new Error('User required.');
    const colRef = collection(db, 'savingsGoals');
    const newDoc = doc(colRef);
    const path = `savingsGoals/${newDoc.id}`;

    try {
      await setDoc(newDoc, {
        id: newDoc.id,
        ...goal,
        target: Number(goal.target),
        current: Number(goal.current),
        userId: user.uid,
        createdAt: serverTimestamp()
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const updateSavingsGoal = async (id: string, fields: Partial<Omit<SavingsGoal, 'id' | 'userId' | 'createdAt'>>) => {
    if (!user) throw new Error('User required.');
    const path = `savingsGoals/${id}`;
    const docRef = doc(db, 'savingsGoals', id);

    try {
      await updateDoc(docRef, {
        ...fields,
        target: fields.target !== undefined ? Number(fields.target) : undefined,
        current: fields.current !== undefined ? Number(fields.current) : undefined,
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const deleteSavingsGoal = async (id: string) => {
    if (!user) throw new Error('User required.');
    const path = `savingsGoals/${id}`;
    const docRef = doc(db, 'savingsGoals', id);

    try {
      await deleteDoc(docRef);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  // 4. Calculate Financial Metrics & Score
  const scoreMetrics = useMemo((): BehavioralHealthScore => {
    const totalIncome = transactions
      .filter(t => t.type === 'income')
      .reduce((sum, t) => sum + t.amount, 0);

    const totalExpense = transactions
      .filter(t => t.type === 'expense')
      .reduce((sum, t) => sum + t.amount, 0);

    // a. Savings Consistency
    // SavingsRate = (Income - Expense) / Income
    let savingsRateScore = 50; // default
    if (totalIncome > 0) {
      const rate = (totalIncome - totalExpense) / totalIncome;
      if (rate >= 0.20) {
        savingsRateScore = 100;
      } else if (rate <= 0) {
        savingsRateScore = 10;
      } else {
        savingsRateScore = Math.round(10 + (rate / 0.20) * 90);
      }
    } else if (totalExpense > 0) {
      savingsRateScore = 5;
    }

    // b. Budget Compliance
    // Group spending by category
    const categorySpending: Record<string, number> = {};
    transactions
      .filter(t => t.type === 'expense')
      .forEach(t => {
        const cat = t.category.toLowerCase();
        categorySpending[cat] = (categorySpending[cat] || 0) + t.amount;
      });

    let budgetComplianceScore = 100;
    if (budgets.length > 0) {
      let overspendTotal = 0;
      let totalBudgetLimit = 0;

      budgets.forEach(b => {
        const spent = categorySpending[b.category.toLowerCase()] || 0;
        totalBudgetLimit += b.limit;
        if (spent > b.limit) {
          overspendTotal += spent - b.limit;
        }
      });

      if (totalBudgetLimit > 0) {
        const overspendRatio = overspendTotal / totalBudgetLimit;
        budgetComplianceScore = Math.max(0, Math.min(100, Math.round(100 - overspendRatio * 150)));
      }
    } else {
      budgetComplianceScore = 70; // moderate without budget limits defined
    }

    // c. Debt / Leverage Control (how close they are to deficit)
    let debtControlScore = 100;
    if (totalIncome > 0) {
      const burnRate = totalExpense / totalIncome;
      if (burnRate > 1.0) {
        debtControlScore = Math.max(0, Math.round(100 - (burnRate - 1.0) * 150));
      } else if (burnRate > 0.8) {
        debtControlScore = Math.round(50 + ((1.0 - burnRate) / 0.2) * 40);
      } else {
        debtControlScore = 100;
      }
    } else if (totalExpense > 0) {
      debtControlScore = 10;
    }

    // d. Impulse Control
    const impulseSpend = transactions
      .filter(t => t.type === 'expense' && t.isImpulsive)
      .reduce((sum, t) => sum + t.amount, 0);

    let impulseControlScore = 100;
    if (totalExpense > 0) {
      const impulseRatio = impulseSpend / totalExpense;
      if (impulseRatio > 0.3) {
        impulseControlScore = Math.max(0, Math.round(100 - impulseRatio * 250));
      } else {
        impulseControlScore = Math.round(100 - impulseRatio * 200);
      }
    }

    // e. Liquid Padding (Based on Savings Goals current level vs target)
    let billTimelinessScore = 100;
    if (goals.length > 0) {
      const totalTarget = goals.reduce((sum, g) => sum + g.target, 0);
      const totalSaved = goals.reduce((sum, g) => sum + g.current, 0);
      if (totalTarget > 0) {
        billTimelinessScore = Math.round((totalSaved / totalTarget) * 100);
      }
    } else {
      billTimelinessScore = 50; // room to establish goals
    }

    // Calculate aggregated weighted score
    const score = Math.round(
      savingsRateScore * 0.25 +
      budgetComplianceScore * 0.25 +
      debtControlScore * 0.20 +
      impulseControlScore * 0.15 +
      billTimelinessScore * 0.15
    );

    let grade: 'A+' | 'A' | 'B' | 'C' | 'D' | 'F' = 'C';
    let feedback = '';

    if (score >= 90) {
      grade = 'A+';
      feedback = 'Outstanding! You demonstrate exceptional discipline, optimized budget controls, and systematic capital building.';
    } else if (score >= 80) {
      grade = 'A';
      feedback = 'Excellent financial behavior. You maintain steady capital accumulation and high budget compliance.';
    } else if (score >= 70) {
      grade = 'B';
      feedback = 'Healthy status. Solid control of main priorities, though impulse purchases or low padding could be optimized.';
    } else if (score >= 60) {
      grade = 'C';
      feedback = 'Action needed. Your budget leaks capital periodically. Enforce stricter category spending targets.';
    } else if (score >= 50) {
      grade = 'D';
      feedback = 'High risk. Persistent deficit spending, elevated impulse ratio, or high category leakage detected.';
    } else {
      grade = 'F';
      feedback = 'Critical alert. Deep deficit, zero savings rate, and lack of budget controls. Revamp spending immediately.';
    }

    return {
      score,
      savingsConsistency: savingsRateScore,
      budgetCompliance: budgetComplianceScore,
      debtControl: debtControlScore,
      impulseControl: impulseControlScore,
      billTimeliness: billTimelinessScore,
      grade,
      feedback
    };
  }, [transactions, budgets, goals]);

  return {
    transactions,
    budgets,
    goals,
    loading,
    error,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    saveBudget,
    deleteBudget,
    addSavingsGoal,
    updateSavingsGoal,
    deleteSavingsGoal,
    scoreMetrics,
  };
};
