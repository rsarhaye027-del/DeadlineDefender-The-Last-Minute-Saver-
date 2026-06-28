import { useState, useEffect } from 'react';
import { Task, Habit, AIRecommendation } from '../types';

export function useFirebase(userId: string | undefined) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [recommendations, setRecommendations] = useState<AIRecommendation[]>([]);
  const [loading, setLoading] = useState(true);
  const [generatingPlanId, setGeneratingPlanId] = useState<string | null>(null);
  const [loadingRecs, setLoadingRecs] = useState(false);

  // Load tasks and habits on mount or user change
  useEffect(() => {
    if (!userId) {
      setTasks([]);
      setHabits([]);
      setLoading(false);
      return;
    }

    if (userId === 'guest-user') {
      const localTasks = localStorage.getItem('life_saver_tasks');
      const parsedTasks = localTasks ? JSON.parse(localTasks) : [];
      parsedTasks.sort((a: Task, b: Task) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime());
      setTasks(parsedTasks);

      const localHabits = localStorage.getItem('life_saver_habits');
      setHabits(localHabits ? JSON.parse(localHabits) : []);
      setLoading(false);
      return;
    }

    // Fetch from custom server API
    const fetchData = async () => {
      setLoading(true);
      try {
        const [tasksRes, habitsRes] = await Promise.all([
          fetch(`/api/tasks?userId=${encodeURIComponent(userId)}`),
          fetch(`/api/habits?userId=${encodeURIComponent(userId)}`)
        ]);

        if (tasksRes.ok) {
          const tasksData = await tasksRes.json();
          tasksData.sort((a: Task, b: Task) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime());
          setTasks(tasksData);
        }
        if (habitsRes.ok) {
          const habitsData = await habitsRes.json();
          setHabits(habitsData);
        }
      } catch (err) {
        console.error("Error fetching user data from backend:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [userId]);

  // Generate dynamic Advisor recommendations from tasks and habits
  const generateRecommendations = async () => {
    if (tasks.length === 0 && habits.length === 0) return;
    setLoadingRecs(true);
    try {
      const response = await fetch('/api/gemini/recommendations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tasks: tasks,
          habits: habits,
          currentTime: new Date().toISOString()
        })
      });

      if (response.ok) {
        const data = await response.json();
        setRecommendations(data.recommendations || []);
      }
    } catch (error) {
      console.error("Error getting suggestions:", error);
    } finally {
      setLoadingRecs(false);
    }
  };

  useEffect(() => {
    if (tasks.length > 0 || habits.length > 0) {
      generateRecommendations();
    } else {
      setRecommendations([]);
    }
  }, [tasks.length, habits.length]);

  // Add a task
  const addTask = async (taskData: Omit<Task, 'id' | 'createdAt' | 'actionPlan' | 'riskLevel' | 'userId'>) => {
    if (!userId) return;
    
    const now = new Date().toISOString();
    const hoursRemaining = (new Date(taskData.deadline).getTime() - Date.now()) / (1000 * 60 * 60);
    let riskLevel: 'critical' | 'warning' | 'safe' = 'safe';
    if (hoursRemaining <= 0 || hoursRemaining < taskData.timeRequired) {
      riskLevel = 'critical';
    } else if (hoursRemaining < 36) {
      riskLevel = 'critical';
    } else if (hoursRemaining < 72) {
      riskLevel = 'warning';
    }

    if (userId === 'guest-user') {
      const generatedId = 'local_' + Date.now();
      const taskWithId: Task = {
        ...taskData,
        id: generatedId,
        userId,
        createdAt: now,
        riskLevel,
        actionPlan: [],
        aiStrategy: "Generating defensive action plan..."
      } as Task;

      setTasks(prev => {
        const updated = [...prev, taskWithId];
        localStorage.setItem('life_saver_tasks', JSON.stringify(updated));
        return updated;
      });

      // Automatically trigger planning
      triggerAIPlan(generatedId, taskWithId);
      return generatedId;
    }

    try {
      const response = await fetch('/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId,
          title: taskData.title,
          description: taskData.description,
          deadline: taskData.deadline,
          category: taskData.category,
          priority: taskData.priority,
          timeRequired: taskData.timeRequired
        })
      });

      if (!response.ok) {
        throw new Error("Failed to add task on server");
      }

      const createdTask = await response.json();
      setTasks(prev => {
        const updated = [...prev, createdTask];
        updated.sort((a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime());
        return updated;
      });

      // Automatically trigger planning for the new task
      triggerAIPlan(createdTask.id, createdTask);
      return createdTask.id;
    } catch (err) {
      console.error("Error adding task:", err);
    }
  };

  // Update a task
  const updateTask = async (id: string, updates: Partial<Task>) => {
    // Optimistic update
    setTasks(prev => {
      const updated = prev.map(t => t.id === id ? { ...t, ...updates } : t);
      if (userId === 'guest-user') {
        localStorage.setItem('life_saver_tasks', JSON.stringify(updated));
      }
      return updated;
    });

    if (userId === 'guest-user') return;

    try {
      await fetch(`/api/tasks/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates)
      });
    } catch (err) {
      console.error("Error updating task on backend:", err);
    }
  };

  // Delete a task
  const deleteTask = async (id: string) => {
    // Optimistic update
    setTasks(prev => {
      const updated = prev.filter(t => t.id !== id);
      if (userId === 'guest-user') {
        localStorage.setItem('life_saver_tasks', JSON.stringify(updated));
      }
      return updated;
    });

    if (userId === 'guest-user') return;

    try {
      await fetch(`/api/tasks/${id}`, {
        method: 'DELETE'
      });
    } catch (err) {
      console.error("Error deleting task on backend:", err);
    }
  };

  // Add a habit
  const addHabit = async (title: string, frequency: 'daily' | 'weekly') => {
    if (!userId) return;

    if (userId === 'guest-user') {
      const generatedId = 'local_habit_' + Date.now();
      const newHabit: Habit = {
        id: generatedId,
        userId,
        title,
        frequency,
        streak: 0,
        completedDates: [],
        createdAt: new Date().toISOString()
      };

      setHabits(prev => {
        const updated = [...prev, newHabit];
        localStorage.setItem('life_saver_habits', JSON.stringify(updated));
        return updated;
      });
      return;
    }

    try {
      const response = await fetch('/api/habits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, title, frequency })
      });

      if (response.ok) {
        const createdHabit = await response.json();
        setHabits(prev => [...prev, createdHabit]);
      }
    } catch (err) {
      console.error("Error creating habit:", err);
    }
  };

  // Toggle habit completion
  const toggleHabit = async (habit: Habit) => {
    const today = new Date().toLocaleDateString('en-CA');
    const completedDates = [...habit.completedDates];
    const isCompletedToday = completedDates.includes(today);

    let streak = habit.streak;
    if (isCompletedToday) {
      const index = completedDates.indexOf(today);
      if (index > -1) completedDates.splice(index, 1);
      streak = Math.max(0, streak - 1);
    } else {
      completedDates.push(today);
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      const yesterdayStr = yesterday.toLocaleDateString('en-CA');
      
      if (habit.lastCompleted === yesterdayStr || habit.streak === 0) {
        streak += 1;
      } else if (habit.lastCompleted !== today) {
        streak = 1;
      }
    }

    const updates = {
      completedDates,
      streak,
      lastCompleted: isCompletedToday ? (completedDates[completedDates.length - 1] || null) : today
    };

    // Optimistic update
    setHabits(prev => {
      const updated = prev.map(h => h.id === habit.id ? { ...h, ...updates } : h);
      if (userId === 'guest-user') {
        localStorage.setItem('life_saver_habits', JSON.stringify(updated));
      }
      return updated;
    });

    if (userId === 'guest-user') return;

    try {
      await fetch(`/api/habits/${habit.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updates)
      });
    } catch (err) {
      console.error("Error toggling habit:", err);
    }
  };

  // Delete a habit
  const deleteHabit = async (id: string) => {
    // Optimistic update
    setHabits(prev => {
      const updated = prev.filter(h => h.id !== id);
      if (userId === 'guest-user') {
        localStorage.setItem('life_saver_habits', JSON.stringify(updated));
      }
      return updated;
    });

    if (userId === 'guest-user') return;

    try {
      await fetch(`/api/habits/${id}`, {
        method: 'DELETE'
      });
    } catch (err) {
      console.error("Error deleting habit:", err);
    }
  };

  // Call the Gemini API backend proxy to generate a task Action Plan
  const triggerAIPlan = async (id: string, task: Task) => {
    setGeneratingPlanId(id);
    try {
      const response = await fetch('/api/gemini/plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: task.title,
          description: task.description,
          deadline: task.deadline,
          category: task.category,
          timeRequired: task.timeRequired
        })
      });

      if (!response.ok) {
        throw new Error("Failed to reach Gemini planning proxy.");
      }

      const planData = await response.json();
      const planUpdates = {
        actionPlan: planData.actionPlan || [],
        aiStrategy: planData.aiStrategy || "No survival strategy available.",
        riskLevel: planData.riskLevel || 'warning',
        preCompiledResources: planData.preCompiledResources || ""
      };

      setTasks(prev => {
        const updated = prev.map(t => t.id === id ? { ...t, ...planUpdates } : t);
        if (userId === 'guest-user') {
          localStorage.setItem('life_saver_tasks', JSON.stringify(updated));
        }
        return updated;
      });

      if (userId !== 'guest-user') {
        await fetch(`/api/tasks/${id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(planUpdates)
        });
      }
    } catch (error) {
      console.error("Error triggering AI Plan:", error);
    } finally {
      setGeneratingPlanId(null);
    }
  };

  return {
    tasks,
    habits,
    recommendations,
    loading,
    generatingPlanId,
    loadingRecs,
    addTask,
    updateTask,
    deleteTask,
    addHabit,
    toggleHabit,
    deleteHabit,
    triggerAIPlan
  };
}
