export interface ActionStep {
  id: string;
  title: string;
  completed: boolean;
  duration?: number; // Estimated minutes for this step
  actionType?: 'draft' | 'search' | 'write' | 'read' | 'review' | 'general';
  actionContent?: string; // If AI pre-drafted an email, compiled study notes, or drafted code
}

export interface Task {
  id: string;
  userId: string;
  title: string;
  description: string;
  deadline: string; // ISO string
  category: 'assignment' | 'meeting' | 'bill' | 'interview' | 'commitment' | 'other';
  priority: 'high' | 'medium' | 'low';
  completed: boolean;
  createdAt: string;
  timeRequired: number; // Estimated hours required to complete
  timeBlockedSlot?: {
    start: string; // ISO string
    end: string; // ISO string
  };
  riskLevel: 'critical' | 'warning' | 'safe'; // Calculated
  aiStrategy?: string; // AI generated concise survival strategy
  actionPlan: ActionStep[]; // AI generated actionable checklist
  preCompiledResources?: string; // Pre-drafted outlines, summaries or code drafts by Gemini
}

export interface Habit {
  id: string;
  userId: string;
  title: string;
  frequency: 'daily' | 'weekly';
  streak: number;
  lastCompleted?: string; // YYYY-MM-DD
  completedDates: string[]; // List of YYYY-MM-DD
  createdAt: string;
}

export interface AIRecommendation {
  id: string;
  title: string;
  description: string;
  type: 'urgent_focus' | 'time_blocking' | 'motivation' | 'hack';
  targetTaskId?: string;
  actionLabel?: string;
}

export interface ChatMessage {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  timestamp: string;
  actions?: {
    type: 'create_task' | 'block_time' | 'complete_step' | 'motivation';
    payload: any;
  };
}
