import React, { useState } from 'react';
import { 
  Flame, Plus, Trash2, CheckCircle2, TrendingUp, Sparkles, 
  Smile, Activity, Award
} from 'lucide-react';
import { Habit } from '../types';

interface HabitTrackerProps {
  habits: Habit[];
  addHabit: (title: string, frequency: 'daily' | 'weekly') => Promise<void>;
  toggleHabit: (habit: Habit) => Promise<void>;
  deleteHabit: (id: string) => Promise<void>;
}

export default function HabitTracker({
  habits,
  addHabit,
  toggleHabit,
  deleteHabit
}: HabitTrackerProps) {
  const [newTitle, setNewTitle] = useState('');
  const [frequency, setFrequency] = useState<'daily' | 'weekly'>('daily');
  const [isAdding, setIsAdding] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    addHabit(newTitle, frequency);
    setNewTitle('');
    setIsAdding(false);
  };

  // Check if a habit is completed today (using YYYY-MM-DD date string)
  const isCompletedToday = (habit: Habit) => {
    const today = new Date().toLocaleDateString('en-CA');
    return habit.completedDates.includes(today);
  };

  // Recommended defensive habits to build
  const prebuiltHabits = [
    "Zero-Inbox Daily Sweep",
    "Pre-compile tomorrow's outlines",
    "Submit assignments 24h early",
    "30-Minute Focus Session"
  ];

  return (
    <div className="space-y-6">
      {/* 1. Header with Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-zinc-100 flex items-center gap-2">
            Defense Habit Builder
            <span className="text-xs bg-amber-950/50 text-amber-300 border border-amber-900/30 px-2.5 py-0.5 rounded-full font-medium flex items-center gap-1">
              <Flame className="w-3.5 h-3.5 fill-amber-500 text-amber-500 animate-pulse" /> Active Streaks
            </span>
          </h2>
          <p className="text-xs text-zinc-500">
            Build consistency. High streaks protect your schedule from ever hitting critical crisis points.
          </p>
        </div>

        <button
          onClick={() => setIsAdding(!isAdding)}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-500 hover:bg-rose-600 text-white rounded-lg text-xs font-semibold shadow-md cursor-pointer transition-colors"
        >
          <Plus className="w-4 h-4" /> Log New Habit
        </button>
      </div>

      {/* 2. Create Habit Form */}
      {isAdding && (
        <form onSubmit={handleSubmit} className="bg-zinc-900/50 border border-zinc-800/80 backdrop-blur-md rounded-xl p-5 shadow-xs space-y-4 animate-fadeIn">
          <div className="flex justify-between items-center border-b border-zinc-800/60 pb-2">
            <h3 className="font-semibold text-zinc-100 text-sm flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-amber-400 animate-spin" /> Start Defensive Ritual
            </h3>
            <button 
              type="button" 
              onClick={() => setIsAdding(false)}
              className="text-xs text-zinc-500 hover:text-zinc-200 font-medium cursor-pointer"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1 col-span-1 md:col-span-2">
              <label className="text-xs font-semibold text-zinc-400">Habit Name</label>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g., Read precompiled exam draft at morning"
                className="w-full text-xs rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-100 px-3 py-2.5 focus:outline-hidden focus:ring-1 focus:ring-rose-500/30 focus:border-rose-500/50"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-zinc-400">Frequency</label>
              <select
                value={frequency}
                onChange={(e: any) => setFrequency(e.target.value)}
                className="w-full text-xs rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-100 px-3 py-2 focus:outline-hidden focus:ring-1 focus:ring-rose-500/30 focus:border-rose-500/50"
              >
                <option value="daily">Every single day (Daily)</option>
                <option value="weekly">Once a week (Weekly)</option>
              </select>
            </div>

            {/* Quick Suggestions list */}
            <div className="space-y-1 md:col-span-1">
              <label className="text-xs font-semibold text-zinc-400">Suggestions:</label>
              <div className="flex flex-wrap gap-1.5">
                {prebuiltHabits.map((suggestion, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setNewTitle(suggestion)}
                    className="text-[10px] bg-zinc-950 hover:bg-zinc-900 text-zinc-300 px-2 py-1 rounded-md border border-zinc-800 transition-colors cursor-pointer"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800/80">
            <button
              type="submit"
              className="px-4 py-2 bg-rose-500 hover:bg-rose-600 text-white rounded-lg text-xs font-semibold shadow-xs cursor-pointer transition-colors"
            >
              Initiate Habit Loop
            </button>
          </div>
        </form>
      )}

      {/* 3. Stats Overview Widgets */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        
        <div className="bg-zinc-900/40 border border-zinc-800/80 rounded-xl p-4 flex items-center gap-3">
          <div className="p-2.5 bg-zinc-950 rounded-lg border border-zinc-800/60 shadow-xs">
            <Flame className="w-5 h-5 text-amber-400 fill-amber-950/25" />
          </div>
          <div>
            <h4 className="text-[10px] font-bold text-amber-400 uppercase tracking-wider">Top Streak</h4>
            <p className="text-lg font-extrabold text-zinc-100 mt-0.5">
              {Math.max(...habits.map(h => h.streak), 0)} Days
            </p>
          </div>
        </div>

        <div className="bg-zinc-900/40 border border-zinc-800/80 rounded-xl p-4 flex items-center gap-3">
          <div className="p-2.5 bg-zinc-950 rounded-lg border border-zinc-800/60 shadow-xs">
            <TrendingUp className="w-5 h-5 text-emerald-400" />
          </div>
          <div>
            <h4 className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider">Consistency Rate</h4>
            <p className="text-lg font-extrabold text-zinc-100 mt-0.5">
              {habits.length > 0 
                ? `${Math.round((habits.filter(h => h.streak > 0).length / habits.length) * 100)}%`
                : '0%'
              }
            </p>
          </div>
        </div>

        <div className="bg-zinc-900/40 border border-zinc-800/80 rounded-xl p-4 flex items-center gap-3">
          <div className="p-2.5 bg-zinc-950 rounded-lg border border-zinc-800/60 shadow-xs">
            <Award className="w-5 h-5 text-rose-400" />
          </div>
          <div>
            <h4 className="text-[10px] font-bold text-rose-400 uppercase tracking-wider">Level of Protection</h4>
            <p className="text-lg font-extrabold text-zinc-100 mt-0.5">
              {Math.max(...habits.map(h => h.streak), 0) > 5 ? 'High Shield' : 'Calibrating'}
            </p>
          </div>
        </div>

      </div>

      {/* 4. Habits List Grid */}
      {habits.length === 0 ? (
        <div className="bg-zinc-900/30 border border-dashed border-zinc-800 rounded-xl p-8 text-center space-y-2">
          <Activity className="w-8 h-8 text-zinc-500 mx-auto" />
          <h4 className="font-semibold text-zinc-300 text-sm">No active habits</h4>
          <p className="text-xs text-zinc-500 max-w-xs mx-auto">Build defensive routines to automatically prep for assignments, meetings, or interviews early.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {habits.map((habit) => {
            const completedToday = isCompletedToday(habit);

            return (
              <div 
                key={habit.id} 
                className={`bg-zinc-900/40 border rounded-xl p-4 flex items-center justify-between gap-4 transition-all hover:border-zinc-700 ${
                  completedToday ? 'border-zinc-900/60 bg-zinc-950/45 opacity-45' : 'border-zinc-800/80'
                }`}
              >
                <div className="flex items-center gap-3">
                  {/* Circle Completed Trigger Button */}
                  <button
                    onClick={() => toggleHabit(habit)}
                    className="cursor-pointer transition-transform duration-200 active:scale-95 text-zinc-500 hover:text-rose-400"
                  >
                    {completedToday ? (
                      <CheckCircle2 className="w-6 h-6 text-rose-500 fill-rose-950/20" />
                    ) : (
                      <div className="w-6 h-6 rounded-full border-2 border-zinc-800 hover:border-rose-500 bg-zinc-950" />
                    )}
                  </button>

                  <div>
                    <h3 className={`text-xs font-bold text-zinc-200 ${completedToday ? 'line-through text-zinc-500' : ''}`}>
                      {habit.title}
                    </h3>
                    <div className="flex items-center gap-1.5 mt-1.5">
                      <span className="text-[9px] uppercase font-bold text-zinc-400 bg-zinc-950 border border-zinc-850 px-1.5 py-0.5 rounded-sm">
                        {habit.frequency}
                      </span>

                      {habit.streak > 0 && (
                        <span className="text-[10px] text-amber-400 font-bold flex items-center gap-0.5">
                          <Flame className="w-3.5 h-3.5 fill-amber-500/20 text-amber-400" />
                          {habit.streak}d streak
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => deleteHabit(habit.id)}
                    className="p-1.5 hover:bg-zinc-800/40 text-zinc-500 hover:text-rose-400 rounded-lg transition-colors cursor-pointer"
                    title="Delete Habit"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
