import express from 'express';
import path from 'path';
import fs from 'fs';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import dotenv from 'dotenv';

dotenv.config();

const PORT = 3000;
const app = express();

app.use(express.json({ limit: '10mb' }));

// Dedicated API: Get Gemini AI Behavioral Insights
app.post('/api/behavior-insights', async (req, res) => {
  const { monthlyIncome, transactions, budgets, scoreMetrics } = req.body;

  const apiKey = process.env.GEMINI_API_KEY;
  
  if (!apiKey) {
    // Elegant fallback if GEMINI_API_KEY is not defined, ensuring app doesn't crash
    console.warn('GEMINI_API_KEY is missing. Falling back to Local Heuristic Insights Engine.');
    
    // Compute local insights
    const topCategory = findTopCategory(transactions);
    const impulseTotal = transactions
      .filter((t: any) => t.type === 'expense' && t.isImpulsive)
      .reduce((sum: number, t: any) => sum + t.amount, 0);

    const anomalies: string[] = [];
    if (impulseTotal > (monthlyIncome * 0.15)) {
      anomalies.push(`Impulse spending ($${impulseTotal.toFixed(0)}) is over 15% of monthly income. High danger of capital leakage.`);
    }

    // Find any statistical outliers (> 2.5x of category average, or high absolute value)
    const categorySpending: Record<string, number[]> = {};
    transactions
      .filter((t: any) => t.type === 'expense')
      .forEach((t: any) => {
        categorySpending[t.category] = categorySpending[t.category] || [];
        categorySpending[t.category].push(t.amount);
      });

    Object.entries(categorySpending).forEach(([cat, amounts]) => {
      if (amounts.length >= 3) {
        const avg = amounts.reduce((s, a) => s + a, 0) / amounts.length;
        amounts.forEach(amt => {
          if (amt > avg * 2.2 && amt > 100) {
            anomalies.push(`Outlier transaction detected: $${amt} spent on ${cat}. This is significantly higher than your typical transactions in this category.`);
          }
        });
      }
    });

    const riskyBehaviors: string[] = [];
    const totalExpense = transactions
      .filter((t: any) => t.type === 'expense')
      .reduce((sum: number, t: any) => sum + t.amount, 0);

    if (totalExpense > monthlyIncome) {
      riskyBehaviors.push("Deficit spending: Your expenditures exceed your monthly base income. Savings are actively drying up.");
    }
    if (scoreMetrics.budgetCompliance < 60) {
      riskyBehaviors.push("Frequent budget breaches: Category spending limits are overridden regularly.");
    }
    if (impulseTotal > 0 && (impulseTotal / (totalExpense || 1)) > 0.25) {
      riskyBehaviors.push("Impulsive shopping pattern: Unplanned expenses account for more than 25% of absolute payments.");
    }

    const recommendations = [
      `Establish strict transaction approvals for ${topCategory || 'main category'} purchases. Consider a 48-hour cooling-off period on all items above $50.`,
      `Set up auto-savings transfers right at the begining of the month (e.g., 15% of your income) to pay yourself first before discretionary spending begins.`,
      `Review budget caps for categories where spending is consistently critical. Shift margins from secondary fields.`
    ];

    return res.json({
      engine: 'Local Expert Heuristic Engine',
      summary: `Your calculated Behavior Score is ${scoreMetrics.score}/100 (${scoreMetrics.grade}). ${scoreMetrics.feedback}`,
      anomalies: anomalies.length > 0 ? anomalies : ['No critical anomalies spotted currently. Keep checking back as you log more transactions.'],
      riskyBehaviors: riskyBehaviors.length > 0 ? riskyBehaviors : ['Discipline looks solid. Keep monitoring impulsive items and category budgets.'],
      recommendations
    });
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    // Strip down data to stay light on tokens
    const recentTx = transactions.slice(0, 40).map((t: any) => ({
      title: t.title,
      merchant: t.merchant,
      amount: t.amount,
      category: t.category,
      type: t.type,
      date: t.date,
      isImpulsive: t.isImpulsive
    }));

    const cleanBudgets = budgets.map((b: any) => ({
      category: b.category,
      limit: b.limit
    }));

    const prompt = `Analyze this simulated fintech financial behavior data for a user with monthly income $${monthlyIncome}.
Behavior health score details:
- Overall Score: ${scoreMetrics.score}/100
- Grade: ${scoreMetrics.grade}
- Savings Consistency: ${scoreMetrics.savingsConsistency}/100
- Budget Compliance: ${scoreMetrics.budgetCompliance}/100
- Debt/Spend Control: ${scoreMetrics.debtControl}/100
- Impulse Control: ${scoreMetrics.impulseControl}/100
- Goal Build-up: ${scoreMetrics.billTimeliness}/100

Configured Category Limits:
${JSON.stringify(cleanBudgets)}

Discretionary & Transaction History (recent 40 entries, sorted latest first):
${JSON.stringify(recentTx)}

Provide structured financial behavior analysis based strictly on the rules in the additional guidelines.
Detect overspending patterns, category-wise anomalies (e.g. outlier charges compared to standard averages), and risky financial behaviors (impulse triggers, deficit indicators, lack of emergency fund). Provide actionable non-generic recommendations.

Respond ONLY with a JSON object containing the exact properties:
{
  "summary": "Brief 2-sentence visual overview of the behavior.",
  "anomalies": ["Anomaly bullet 1", "Anomaly bullet 2"],
  "riskyBehaviors": ["Risk bullet 1", "Risk bullet 2"],
  "recommendations": ["Actionable recommendation 1", "Actionable recommendation 2", "Actionable recommendation 3"]
}

Strictly output raw valid JSON. Do not wrap in markdown \`\`\`json blocks. Do not add conversational text around it.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: prompt,
    });

    const textOutput = response.text?.trim() || '{}';
    // Parse to ensure it is valid JSON, fallback if model hallucinated format
    try {
      let parsed = JSON.parse(textOutput.replace(/```json/g, '').replace(/```/g, ''));
      return res.json({
        engine: 'Gemini 3.5 Flash',
        ...parsed
      });
    } catch (parseErr) {
      console.warn('Failed to parse Gemini output, sending raw or default. Raw was:', textOutput);
      return res.json({
        engine: 'Gemini 3.5 Flash (Raw Fallback)',
        summary: 'Your financial behavior has been computed. Let us organize the detailed statistics below.',
        anomalies: ['Review high-value transactions logged in recent weeks.'],
        riskyBehaviors: ['Ensure expenses do not breach established savings targets.'],
        recommendations: [
          'Enforce strict limits on categories showing elevated spending.',
          'Review all recurring payments and subscriptions to unlock liquid margins.',
          'Dedicate 15% of recurring base income directly into savings goals.'
        ]
      });
    }

  } catch (apiErr: any) {
    console.error('Gemini API call failed:', apiErr);
    return res.status(500).json({ error: apiErr.message || 'Call failed' });
  }
});

// Helper for local fallback
function findTopCategory(transactions: any[]) {
  const totals: Record<string, number> = {};
  transactions
    .filter(t => t.type === 'expense')
    .forEach(t => {
      totals[t.category] = (totals[t.category] || 0) + t.amount;
    });
  const sorted = Object.entries(totals).sort((a, b) => b[1] - a[1]);
  return sorted.length > 0 ? sorted[0][0] : '';
}

// Vite Server middleware integration
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Financial Behavior Analyzer server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
