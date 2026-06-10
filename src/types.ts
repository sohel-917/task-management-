export interface UserProfile {
  uid: string;
  email: string | null;
  displayName: string | null;
  monthlyIncome: number;
  createdAt: string;
}

export type TransactionType = 'income' | 'expense';

export interface Transaction {
  id: string;
  title: string;
  merchant?: string;
  amount: number;
  category: string;
  type: TransactionType;
  date: string;
  isImpulsive?: boolean;
  userId: string;
  createdAt: string;
  updatedAt: string;
}

export interface BudgetLimit {
  id: string;
  category: string;
  limit: number;
  userId: string;
  createdAt: string;
}

export interface SavingsGoal {
  id: string;
  title: string;
  target: number;
  current: number;
  deadline: string;
  userId: string;
  createdAt: string;
}

export interface BehavioralHealthScore {
  score: number; // 0 to 100
  savingsConsistency: number; // 0 to 100
  budgetCompliance: number; // 0 to 100
  debtControl: number; // 0 to 100
  impulseControl: number; // 0 to 100
  billTimeliness: number; // 0 to 100
  grade: 'A+' | 'A' | 'B' | 'C' | 'D' | 'F';
  feedback: string;
}

export interface Task {
  id: string;
  title: string;
  description?: string | null;
  completed: boolean;
  priority: 'low' | 'medium' | 'high';
  status: 'pending' | 'completed';
  dueDate?: string | null;
  userId: string;
  createdAt: string;
  updatedAt: string;
}
