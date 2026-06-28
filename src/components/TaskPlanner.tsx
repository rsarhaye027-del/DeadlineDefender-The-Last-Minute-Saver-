import React, { useState, useEffect } from 'react';
import { 
  Plus, Trash2, Calendar, Clock, AlertTriangle, CheckCircle, 
  Sparkles, FileText, Timer, Play, Pause, RotateCcw, 
  Volume2, VolumeX, Copy, Check, ExternalLink, RefreshCw,
  ChevronDown, ChevronUp
} from 'lucide-react';
import { Task, ActionStep } from '../types';

interface TaskPlannerProps {
  tasks: Task[];
  generatingPlanId: string | null;
  addTask: (taskData: Omit<Task, 'id' | 'createdAt' | 'actionPlan' | 'riskLevel' | 'userId'>) => Promise<string | undefined>;
  updateTask: (id: string, updates: Partial<Task>) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  triggerAIPlan: (id: string, task: Task) => Promise<void>;
}

export default function TaskPlanner({
  tasks,
  generatingPlanId,
  addTask,
  updateTask,
  deleteTask,
  triggerAIPlan
}: TaskPlannerProps) {
  // Filters & State
  const [filter, setFilter] = useState<'all' | 'pending' | 'completed' | 'critical'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [expandedTaskId, setExpandedTaskId] = useState<string | null>(null);

  // Quick Task Creation Form State
  const [isAdding, setIsAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [deadline, setDeadline] = useState('');
  const [category, setCategory] = useState<'assignment' | 'meeting' | 'bill' | 'interview' | 'commitment' | 'other'>('assignment');
  const [priority, setPriority] = useState<'high' | 'medium' | 'low'>('medium');
  const [timeRequired, setTimeRequired] = useState(1);

  // Copied state indicator
  const [copiedStepId, setCopiedStepId] = useState<string | null>(null);

  // Pomodoro Focus Timer State
  const [activeTimerTask, setActiveTimerTask] = useState<Task | null>(null);
  const [activeTimerStep, setActiveTimerStep] = useState<ActionStep | null>(null);
  const [timeLeft, setTimeLeft] = useState(25 * 60); // Default to 25 minutes
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerMode, setTimerMode] = useState<'work' | 'break'>('work');
  const [muteSound, setMuteSound] = useState(false);

  // Synthesize custom audio feedback (No external asset dependency)
  const playBeep = (freq: number, duration: number) => {
    if (muteSound) return;
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = audioCtx.createOscillator();
      const gainNode = audioCtx.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(audioCtx.destination);

      oscillator.type = 'sine';
      oscillator.frequency.value = freq;
      gainNode.gain.setValueAtTime(0.2, audioCtx.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration);

      oscillator.start();
      oscillator.stop(audioCtx.currentTime + duration);
    } catch (e) {
      console.warn("Web Audio not supported or blocked by user gesture:", e);
    }
  };

  // Run the countdown clock
  useEffect(() => {
    let interval: any = null;
    if (timerRunning) {
      interval = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            playBeep(timerMode === 'work' ? 880 : 520, 0.5);
            setTimerRunning(false);
            if (timerMode === 'work') {
              // Automatically prompt user to complete step
              if (activeTimerTask && activeTimerStep) {
                toggleStepCompletion(activeTimerTask.id, activeTimerStep.id);
              }
              setTimerMode('break');
              return 5 * 60; // 5 min break
            } else {
              setTimerMode('work');
              return (activeTimerStep?.duration || 25) * 60;
            }
          }
          // Soft ticking sound on last 3 seconds
          if (prev <= 4) {
            playBeep(440, 0.05);
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      clearInterval(interval);
    }
    return () => clearInterval(interval);
  }, [timerRunning, timerMode, activeTimerStep, activeTimerTask]);

  const startFocusTimer = (task: Task, step: ActionStep) => {
    setActiveTimerTask(task);
    setActiveTimerStep(step);
    setTimeLeft((step.duration || 25) * 60);
    setTimerMode('work');
    setTimerRunning(true);
    playBeep(660, 0.2);
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !deadline) return;

    const addedId = await addTask({
      title,
      description,
      deadline,
      category,
      priority,
      timeRequired: Number(timeRequired),
      completed: false
    });

    if (addedId) {
      setExpandedTaskId(addedId);
    }

    // Reset Form
    setTitle('');
    setDescription('');
    setDeadline('');
    setCategory('assignment');
    setPriority('medium');
    setTimeRequired(1);
    setIsAdding(false);
  };

  // Toggle checklist sub-step
  const toggleStepCompletion = async (taskId: string, stepId: string) => {
    const task = tasks.find(t => t.id === taskId);
    if (!task) return;

    const updatedPlan = task.actionPlan.map(step => {
      if (step.id === stepId) {
        return { ...step, completed: !step.completed };
      }
      return step;
    });

    // Check if all sub-steps are complete to auto-suggest completing the entire task
    const allCompleted = updatedPlan.every(s => s.completed);

    await updateTask(taskId, { 
      actionPlan: updatedPlan,
      completed: allCompleted ? true : task.completed
    });
  };

  // Helper to format deadline countdown
  const getDeadlineText = (deadlineStr: string) => {
    const diffMs = new Date(deadlineStr).getTime() - Date.now();
    if (diffMs <= 0) return "LATE / DUE NOW";

    const diffHours = diffMs / (1000 * 60 * 60);
    if (diffHours < 1) {
      const mins = Math.round(diffMs / (1000 * 60));
      return `${mins} mins left!`;
    }
    if (diffHours < 24) {
      const hours = Math.floor(diffHours);
      const mins = Math.round((diffHours - hours) * 60);
      return `${hours}h ${mins}m left`;
    }
    const days = Math.floor(diffHours / 24);
    const remHours = Math.round(diffHours % 24);
    return `${days}d ${remHours}h left`;
  };

  // Risk Color Class Mapper
  const getRiskColor = (risk: string, completed: boolean) => {
    if (completed) return 'bg-zinc-100 text-zinc-500 border-zinc-200';
    switch (risk) {
      case 'critical':
        return 'bg-rose-50 text-rose-700 border-rose-200 animate-pulse';
      case 'warning':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'safe':
      default:
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    }
  };

  const copyToClipboard = (text: string, stepId: string) => {
    navigator.clipboard.writeText(text);
    setCopiedStepId(stepId);
    setTimeout(() => setCopiedStepId(null), 2000);
  };

  // Filter logic
  const filteredTasks = tasks.filter(task => {
    // 1. Status Filter
    if (filter === 'completed' && !task.completed) return false;
    if (filter === 'pending' && task.completed) return false;
    if (filter === 'critical' && (task.completed || task.riskLevel !== 'critical')) return false;

    // 2. Category Filter
    if (categoryFilter !== 'all' && task.category !== categoryFilter) return false;

    return true;
  }).sort((a, b) => {
    if (a.completed && !b.completed) return 1;
    if (!a.completed && b.completed) return -1;
    return new Date(a.deadline).getTime() - new Date(b.deadline).getTime();
  });

  return (
    <div className="space-y-6">
      {/* 1. Header with Add Button & Filter Chips */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-zinc-100 flex items-center gap-2">
            Deadline Action Desk
            <span className="text-xs bg-rose-950/50 text-rose-300 px-2 py-0.5 rounded-full font-medium border border-rose-900/30">
              {tasks.filter(t => !t.completed).length} active
            </span>
          </h2>
          <p className="text-xs text-zinc-500">Review, prioritize, and initiate deep-focus survival sessions.</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Quick Filter Selection */}
          <div className="inline-flex rounded-lg border border-zinc-800 bg-zinc-950 p-0.5 shadow-xs">
            {(['all', 'pending', 'completed', 'critical'] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => setFilter(mode)}
                className={`px-3 py-1 text-xs font-medium rounded-md capitalize transition-all cursor-pointer ${
                  filter === mode
                    ? 'bg-zinc-900 text-rose-400 border border-zinc-800 shadow-xs'
                    : 'text-zinc-500 hover:text-zinc-200 hover:bg-zinc-900/40'
                }`}
              >
                {mode === 'pending' ? 'Active' : mode}
              </button>
            ))}
          </div>

          <button
            onClick={() => setIsAdding(!isAdding)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-500 hover:bg-rose-600 text-white rounded-lg text-xs font-semibold shadow-md cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4" /> Add Deadline
          </button>
        </div>
      </div>

      {/* 2. Interactive Add Form */}
      {isAdding && (
        <form onSubmit={handleFormSubmit} className="bg-zinc-900/50 border border-zinc-800/80 backdrop-blur-md rounded-xl p-5 shadow-xs space-y-4 animate-fadeIn">
          <div className="flex justify-between items-center border-b border-zinc-800/60 pb-2">
            <h3 className="font-semibold text-zinc-100 text-sm flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-rose-400 animate-spin" /> Log Urgent Deadline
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
            <div className="space-y-1">
              <label className="text-xs font-semibold text-zinc-400">Task Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Submit Chemistry Lab Report"
                className="w-full text-xs rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-100 px-3 py-2 focus:outline-hidden focus:ring-1 focus:ring-rose-500/30 focus:border-rose-500/50"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-zinc-400">Due Date & Time</label>
              <input
                type="datetime-local"
                required
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="w-full text-xs rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-100 px-3 py-2 focus:outline-hidden focus:ring-1 focus:ring-rose-500/30 focus:border-rose-500/50"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-zinc-400">Category</label>
              <select
                value={category}
                onChange={(e: any) => setCategory(e.target.value)}
                className="w-full text-xs rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-100 px-3 py-2 focus:outline-hidden focus:ring-1 focus:ring-rose-500/30 focus:border-rose-500/50"
              >
                <option value="assignment">Assignment / Exam</option>
                <option value="meeting">Meeting / Sync</option>
                <option value="bill">Bill Payment</option>
                <option value="interview">Job Interview / Pitch</option>
                <option value="commitment">Family / Personal Commitment</option>
                <option value="other">Other Obligation</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-zinc-400">Estimated Effort (Hours)</label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min="0.5"
                  step="0.5"
                  value={timeRequired}
                  onChange={(e) => setTimeRequired(Number(e.target.value))}
                  className="w-20 text-xs rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-100 px-3 py-2 focus:outline-hidden focus:ring-1 focus:ring-rose-500/30 focus:border-rose-500/50"
                />
                <span className="text-xs text-zinc-500">hours needed to complete</span>
              </div>
            </div>

            <div className="col-span-1 md:col-span-2 space-y-1">
              <label className="text-xs font-semibold text-zinc-400">Contextual Details / Materials (AI uses this to draft answers!)</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Include key criteria, study guide topics, website URLs, or anything you need precompiled."
                rows={2}
                className="w-full text-xs rounded-lg border border-zinc-800 bg-zinc-950 text-zinc-100 px-3 py-2 focus:outline-hidden focus:ring-1 focus:ring-rose-500/30 focus:border-rose-500/50"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-zinc-800/80">
            <button
              type="submit"
              className="flex items-center gap-1.5 px-4 py-2 bg-rose-500 hover:bg-rose-600 text-white rounded-lg text-xs font-semibold shadow-xs cursor-pointer transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" /> Initialize AI Auto-Scheduler
            </button>
          </div>
        </form>
      )}

      {/* 3. Global Active Pomodoro Panel (Sticky top if running) */}
      {activeTimerStep && (
        <div className="bg-zinc-900 border border-rose-500/20 shadow-lg shadow-rose-500/5 text-zinc-100 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 animate-fadeIn backdrop-blur-md">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-rose-950/40 border border-rose-900/30 rounded-lg">
              <Timer className="w-5 h-5 text-rose-400 animate-pulse" />
            </div>
            <div>
              <p className="text-xs text-rose-400 font-bold tracking-wider uppercase">Active Focus Step ({timerMode})</p>
              <h4 className="text-sm font-bold text-white line-clamp-1">{activeTimerStep.title}</h4>
              {activeTimerTask && <p className="text-xs text-zinc-400">Parent Task: {activeTimerTask.title}</p>}
            </div>
          </div>

          <div className="flex items-center gap-6 self-center md:self-auto">
            {/* Countdown Text */}
            <div className="text-2xl font-mono font-bold tracking-widest text-rose-400">
              {Math.floor(timeLeft / 60).toString().padStart(2, '0')}:{(timeLeft % 60).toString().padStart(2, '0')}
            </div>

            {/* Controls */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => setTimerRunning(!timerRunning)}
                className="p-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-md transition-colors cursor-pointer"
                title={timerRunning ? "Pause" : "Play"}
              >
                {timerRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </button>
              <button
                onClick={() => setTimeLeft((activeTimerStep.duration || 25) * 60)}
                className="p-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-md transition-colors cursor-pointer"
                title="Reset"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                onClick={() => setMuteSound(!muteSound)}
                className="p-1.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 rounded-md transition-colors cursor-pointer"
                title={muteSound ? "Unmute sound" : "Mute sound"}
              >
                {muteSound ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <button
                onClick={() => {
                  setActiveTimerStep(null);
                  setTimerRunning(false);
                }}
                className="text-xs bg-zinc-950 hover:bg-zinc-800 hover:text-white px-2.5 py-1.5 rounded-md font-medium text-zinc-300 ml-2 cursor-pointer border border-zinc-800"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 4. Filter Options (Categories Filter Dropdown) */}
      <div className="flex items-center gap-2 text-xs text-zinc-500">
        <span>Category Filter:</span>
        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="border border-zinc-800 bg-zinc-950 rounded-md px-2 py-1 text-xs text-zinc-300 focus:outline-hidden"
        >
          <option value="all">All Categories</option>
          <option value="assignment">Assignments</option>
          <option value="meeting">Meetings</option>
          <option value="bill">Bills</option>
          <option value="interview">Interviews</option>
          <option value="commitment">Commitments</option>
          <option value="other">Other</option>
        </select>
      </div>

      {/* 5. Deadlines Grid */}
      {filteredTasks.length === 0 ? (
        <div className="bg-zinc-900/30 border border-dashed border-zinc-800 rounded-xl p-8 text-center space-y-2">
          <Clock className="w-8 h-8 text-zinc-500 mx-auto" />
          <h4 className="font-semibold text-zinc-300 text-sm">No deadlines match filters</h4>
          <p className="text-xs text-zinc-500 max-w-xs mx-auto">Create a new deadline card, and the AI advisor will compile an actionable layout for you.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredTasks.map((task) => {
            const isExpanded = expandedTaskId === task.id;
            const isGenerating = generatingPlanId === task.id;

            return (
              <div 
                key={task.id} 
                className={`bg-zinc-900/40 rounded-xl border transition-all ${
                  isExpanded ? 'border-zinc-800 shadow-lg bg-zinc-900/60 ring-1 ring-rose-500/10' : 'border-zinc-800/80 hover:border-zinc-750'
                }`}
              >
                {/* Task Accordion Header */}
                <div 
                  onClick={() => setExpandedTaskId(isExpanded ? null : task.id)}
                  className="p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 cursor-pointer select-none"
                >
                  <div className="flex items-center gap-3 w-full sm:w-auto">
                    {/* Status Checkbox */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        updateTask(task.id, { completed: !task.completed });
                      }}
                      className="text-zinc-500 hover:text-rose-400 transition-colors cursor-pointer"
                    >
                      {task.completed ? (
                        <CheckCircle className="w-5 h-5 text-rose-500 fill-rose-955/20" />
                      ) : (
                        <div className="w-5 h-5 rounded-full border-2 border-zinc-800 hover:border-rose-500" />
                      )}
                    </button>

                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`text-[10px] font-bold tracking-wider uppercase px-2 py-0.5 rounded-full border ${getRiskColor(task.riskLevel, task.completed)}`}>
                          {task.completed ? 'Completed' : `${task.riskLevel} risk`}
                        </span>
                        <span className="text-[10px] bg-zinc-950 text-zinc-400 border border-zinc-800/50 px-2 py-0.5 rounded-md font-medium capitalize">
                          {task.category}
                        </span>
                        {(() => {
                           if (task.completed) return null;
                           const diffHours = (new Date(task.deadline).getTime() - Date.now()) / (1000 * 60 * 60);
                           if (diffHours < 24) return <span className="text-[10px] bg-rose-950/40 border border-rose-900/30 text-rose-300 px-1.5 py-0.5 rounded-sm font-semibold">High Priority</span>;
                           if (diffHours < 72) return <span className="text-[10px] bg-amber-950/40 border border-amber-900/30 text-amber-300 px-1.5 py-0.5 rounded-sm font-semibold">Medium Priority</span>;
                           return <span className="text-[10px] bg-emerald-950/40 border border-emerald-900/30 text-emerald-300 px-1.5 py-0.5 rounded-sm font-semibold">Low Priority</span>;
                        })()}
                      </div>
                      <h3 className={`text-sm font-bold mt-1 text-zinc-100 ${task.completed ? 'line-through text-zinc-500' : ''}`}>
                        {task.title}
                      </h3>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 w-full sm:w-auto text-xs border-t border-zinc-800/85 sm:border-0 pt-2 sm:pt-0">
                    <div className="flex items-center gap-3 text-zinc-400">
                      <div className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-zinc-500" />
                        <span>{getDeadlineText(task.deadline)}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-zinc-500" />
                        <span>{task.timeRequired}h work</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteTask(task.id);
                        }}
                        className="p-1.5 hover:bg-zinc-800/40 text-zinc-500 hover:text-rose-400 rounded-lg transition-colors cursor-pointer"
                        title="Delete Deadline"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                      <div>
                        {isExpanded ? <ChevronUp className="w-4 h-4 text-zinc-500" /> : <ChevronDown className="w-4 h-4 text-zinc-500" />}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Expanded Details Panel */}
                {isExpanded && (
                  <div className="border-t border-zinc-800 p-4 bg-zinc-950/40 space-y-4 rounded-b-xl animate-fadeIn">
                    {/* Description */}
                    {task.description && (
                      <div className="text-xs text-zinc-300 bg-zinc-900 border border-zinc-800/60 rounded-lg p-3 leading-relaxed">
                        <span className="font-semibold text-zinc-400 block mb-1">Context / Goal Details:</span>
                        {task.description}
                      </div>
                    )}

                    {/* AI Strategy Advice Badge */}
                    <div className="bg-rose-950/10 border border-rose-900/30 rounded-lg p-3 flex items-start gap-2.5">
                      <Sparkles className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      <div>
                        <h4 className="text-xs font-bold text-rose-300 uppercase tracking-wide">AI Survival Strategy</h4>
                        <p className="text-xs text-zinc-300 mt-1 leading-relaxed">
                          {isGenerating ? "Deconstructing task criteria..." : (task.aiStrategy || "Generating an optimized checklist plan...")}
                        </p>
                      </div>
                    </div>

                    {/* Action Plan Steps */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold text-zinc-500 uppercase tracking-wider flex items-center gap-1">
                          Focus Plan checklist
                          {isGenerating && <RefreshCw className="w-3.5 h-3.5 text-rose-400 animate-spin" />}
                        </h4>

                        {!task.completed && (
                          <button
                            onClick={() => triggerAIPlan(task.id, task)}
                            className="text-[10px] text-rose-400 hover:text-rose-300 font-bold flex items-center gap-1 transition-colors cursor-pointer"
                            disabled={isGenerating}
                          >
                            <RefreshCw className={`w-3 h-3 ${isGenerating ? 'animate-spin' : ''}`} /> Regenerate Focus Roadmap
                          </button>
                        )}
                      </div>

                      {isGenerating ? (
                        <div className="space-y-2 py-4">
                          <div className="h-4 bg-zinc-800 rounded-md w-3/4 animate-pulse" />
                          <div className="h-4 bg-zinc-800 rounded-md w-5/6 animate-pulse" />
                          <div className="h-4 bg-zinc-800 rounded-md w-1/2 animate-pulse" />
                        </div>
                      ) : task.actionPlan && task.actionPlan.length > 0 ? (
                        <div className="space-y-1.5">
                          {task.actionPlan.map((step) => (
                            <div 
                              key={step.id} 
                              className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-2.5 rounded-lg border transition-all ${
                                step.completed 
                                  ? 'bg-zinc-950 border-zinc-900 opacity-45' 
                                  : 'bg-zinc-900 border-zinc-800/85 hover:border-zinc-750'
                              }`}
                            >
                              <div className="flex items-start gap-2">
                                <button
                                  onClick={() => toggleStepCompletion(task.id, step.id)}
                                  className="mt-0.5 text-zinc-500 hover:text-rose-400 transition-colors shrink-0 cursor-pointer"
                                >
                                  {step.completed ? (
                                    <CheckCircle className="w-4 h-4 text-rose-500" />
                                  ) : (
                                    <div className="w-4 h-4 rounded-full border border-zinc-700 hover:border-rose-500" />
                                  )}
                                </button>
                                <div>
                                  <span className={`text-xs text-zinc-200 font-medium ${step.completed ? 'line-through text-zinc-500' : ''}`}>
                                    {step.title}
                                  </span>
                                  {step.actionType && (
                                    <span className="text-[9px] uppercase font-semibold text-rose-400 bg-rose-950/40 border border-rose-900/30 px-1.5 py-0.2 rounded-sm ml-2">
                                      {step.actionType}
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-2 self-end sm:self-auto">
                                <span className="text-[10px] text-zinc-500 font-mono flex items-center gap-1">
                                  <Clock className="w-3 h-3" /> {step.duration || 25}m block
                                </span>

                                {!step.completed && (
                                  <button
                                    onClick={() => startFocusTimer(task, step)}
                                    className="flex items-center gap-1 text-[10px] bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 border border-rose-500/30 px-2.5 py-1 rounded-md font-semibold transition-colors shadow-xs cursor-pointer"
                                  >
                                    <Timer className="w-3.5 h-3.5" /> Focus
                                  </button>
                                )}

                                {step.actionContent && (
                                  <button
                                    onClick={() => copyToClipboard(step.actionContent!, step.id)}
                                    className="flex items-center gap-1 text-[10px] bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700 px-2 py-1 rounded-md font-medium transition-colors cursor-pointer"
                                    title="Copy AI Precompiled template/notes"
                                  >
                                    {copiedStepId === step.id ? (
                                      <>
                                        <Check className="w-3 h-3 text-emerald-500" /> Copied Draft
                                      </>
                                    ) : (
                                      <>
                                        <FileText className="w-3 h-3 text-zinc-400" /> Copy AI Template
                                      </>
                                    )}
                                  </button>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="text-center py-4 text-xs text-zinc-500">
                          No checklists generated yet. Click "Regenerate Focus Roadmap" to break this deadline down instantly.
                        </div>
                      )}
                    </div>

                    {/* Precompiled resources / notes */}
                    {task.preCompiledResources && (
                      <div className="bg-zinc-950 text-zinc-200 rounded-lg p-3 space-y-1.5 border border-zinc-800/85">
                        <div className="flex items-center justify-between text-[10px] font-bold text-zinc-500 uppercase tracking-wider">
                          <span className="flex items-center gap-1"><FileText className="w-3.5 h-3.5" /> AI Precompiled Research Draft / Cheat-Sheet</span>
                          <button
                            onClick={() => copyToClipboard(task.preCompiledResources!, 'resources')}
                            className="hover:text-zinc-100 cursor-pointer text-rose-400"
                          >
                            {copiedStepId === 'resources' ? 'Copied' : 'Copy Sheet'}
                          </button>
                        </div>
                        <div className="text-xs font-mono whitespace-pre-wrap max-h-48 overflow-y-auto text-zinc-300 border-t border-zinc-800/60 pt-1.5 scrollbar-thin">
                          {task.preCompiledResources}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
