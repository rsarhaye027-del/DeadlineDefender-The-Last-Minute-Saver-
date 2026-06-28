import React from 'react';
import { 
  Clock, AlertTriangle, ShieldAlert, Sparkles, CheckCircle2, 
  Flame, Timer, TrendingUp, ChevronRight, Activity, Calendar
} from 'lucide-react';
import { Task, Habit, AIRecommendation } from '../types';

interface DashboardProps {
  tasks: Task[];
  habits: Habit[];
  recommendations: AIRecommendation[];
  loadingRecs: boolean;
  onSelectTab: (tab: 'planner' | 'habits' | 'calendar' | 'coach') => void;
  onFocusTask: (taskId: string) => void;
}

export default function Dashboard({
  tasks,
  habits,
  recommendations,
  loadingRecs,
  onSelectTab,
  onFocusTask
}: DashboardProps) {
  // Morning Brief State
  const [morningBrief, setMorningBrief] = React.useState<{ brief: string; topFocus: string } | null>(null);
  const [loadingBrief, setLoadingBrief] = React.useState(false);

  React.useEffect(() => {
    async function fetchMorningBrief() {
      setLoadingBrief(true);
      try {
        const response = await fetch('/api/gemini/morning-brief', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tasks,
            currentTime: new Date().toISOString()
          })
        });
        if (response.ok) {
          const data = await response.json();
          setMorningBrief(data);
        }
      } catch (err) {
        console.error('Failed to fetch morning brief', err);
      } finally {
        setLoadingBrief(false);
      }
    }
    fetchMorningBrief();
  }, [tasks]);

  // Statistics
  const pendingTasks = tasks.filter(t => !t.completed);
  const completedTasks = tasks.filter(t => t.completed);
  const criticalTasks = pendingTasks.filter(t => t.riskLevel === 'critical');
  const rankedPendingTasks = [...pendingTasks].sort((a, b) => new Date(a.deadline).getTime() - new Date(b.deadline).getTime());

  const totalSteps = tasks.reduce((sum, t) => sum + t.actionPlan.length, 0);
  const completedSteps = tasks.reduce((sum, t) => sum + t.actionPlan.filter(s => s.completed).length, 0);

  const activeStreak = habits.length > 0 ? Math.max(...habits.map(h => h.streak)) : 0;

  const handleRecommendationClick = (rec: AIRecommendation) => {
    if (rec.targetTaskId) {
      onFocusTask(rec.targetTaskId);
      onSelectTab('planner');
    } else if (rec.type === 'time_blocking') {
      onSelectTab('calendar');
    } else {
      onSelectTab('planner');
    }
  };

  // Format countdowns
  const getHoursLeft = (deadlineStr: string) => {
    const diff = new Date(deadlineStr).getTime() - Date.now();
    if (diff <= 0) return 0;
    return Math.round(diff / (1000 * 60 * 60));
  };

  const getPriorityInfo = (deadlineStr: string) => {
    const diffHours = (new Date(deadlineStr).getTime() - Date.now()) / (1000 * 60 * 60);
    if (diffHours < 24) return { label: 'High Priority', color: 'text-rose-400 bg-rose-950/40 border-rose-900/50' };
    if (diffHours < 72) return { label: 'Medium Priority', color: 'text-amber-400 bg-amber-950/40 border-amber-900/50' };
    return { label: 'Low Priority', color: 'text-emerald-400 bg-emerald-950/40 border-emerald-900/50' };
  };

  return (
    <div className="space-y-6">
      
      {/* 1. Hero Welcomer Greeting */}
      <div className="bg-gradient-to-br from-zinc-950 via-zinc-900 to-zinc-950 text-white rounded-2xl p-6 relative overflow-hidden border border-zinc-800/80 shadow-lg shadow-black/30">
        {/* Abstract background decor */}
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-radial-gradient from-rose-500/10 to-transparent pointer-events-none" />

        <div className="max-w-2xl space-y-4 relative z-10">
          <div className="space-y-2">
            <span className="text-[10px] font-bold tracking-wider text-rose-400 bg-rose-950/50 px-2.5 py-1 rounded-full border border-rose-900/50">
              🛡️ DEFENSIVE ACTION MODE
            </span>
            <h1 className="text-xl md:text-2xl font-extrabold tracking-tight mt-2 text-white">
              Deadline Defender
            </h1>
            <p className="text-xs text-rose-400/80 font-medium tracking-wide">The Last-Minute Life Saver</p>
          </div>

          <div className="bg-zinc-900/50 border border-zinc-800/80 rounded-xl p-4 mt-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5 mb-2">
              <Sparkles className="w-3.5 h-3.5" /> AI Morning Brief
            </h3>
            {loadingBrief ? (
              <p className="text-xs text-zinc-500 animate-pulse">Generating your customized morning brief...</p>
            ) : morningBrief ? (
              <div className="space-y-2">
                <p className="text-sm text-zinc-300 leading-relaxed">{morningBrief.brief}</p>
                <div className="bg-emerald-950/20 border border-emerald-900/30 rounded-lg p-2.5 flex items-start gap-2">
                  <Flame className="w-4 h-4 text-emerald-500 mt-0.5 flex-shrink-0" />
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block">Top Focus Today</span>
                    <span className="text-xs text-emerald-300 font-medium">{morningBrief.topFocus}</span>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-zinc-500">Failed to load morning brief.</p>
            )}
          </div>
        </div>
      </div>

      {/* 2. Visual Metric Cards Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        
        {/* Critical Alarm widget */}
        <div className="bg-zinc-900/50 border border-zinc-800/80 rounded-xl p-4 flex flex-col justify-between shadow-2xs">
          <div className="flex items-center justify-between text-zinc-500">
            <span className="text-[10px] font-bold uppercase tracking-wider">Fire Drills</span>
            <AlertTriangle className={`w-4 h-4 ${criticalTasks.length > 0 ? 'text-rose-500 animate-pulse' : 'text-zinc-400'}`} />
          </div>
          <div className="mt-2">
            <h4 className="text-2xl font-black text-white">{criticalTasks.length}</h4>
            <p className="text-[10px] text-zinc-400 mt-0.5">Critical risk deadlines</p>
          </div>
        </div>

        {/* Completion Progress widget */}
        <div className="bg-zinc-900/50 border border-zinc-800/80 rounded-xl p-4 flex flex-col justify-between shadow-2xs">
          <div className="flex items-center justify-between text-zinc-500">
            <span className="text-[10px] font-bold uppercase tracking-wider">Plan Progress</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="mt-2">
            <h4 className="text-2xl font-black text-white">
              {totalSteps > 0 ? `${Math.round((completedSteps / totalSteps) * 100)}%` : '0%'}
            </h4>
            <p className="text-[10px] text-zinc-400 mt-0.5">{completedSteps}/{totalSteps} steps completed</p>
          </div>
        </div>

        {/* Habit fire loop widget */}
        <div className="bg-zinc-900/50 border border-zinc-800/80 rounded-xl p-4 flex flex-col justify-between shadow-2xs">
          <div className="flex items-center justify-between text-zinc-500">
            <span className="text-[10px] font-bold uppercase tracking-wider">Consistency</span>
            <Flame className="w-4 h-4 text-amber-500 fill-amber-500" />
          </div>
          <div className="mt-2">
            <h4 className="text-2xl font-black text-white">{activeStreak}d</h4>
            <p className="text-[10px] text-zinc-400 mt-0.5">Highest habits streak</p>
          </div>
        </div>

        {/* Shield Rating widget */}
        <div className="bg-zinc-900/50 border border-zinc-800/80 rounded-xl p-4 flex flex-col justify-between shadow-2xs">
          <div className="flex items-center justify-between text-zinc-500">
            <span className="text-[10px] font-bold uppercase tracking-wider">Defense Rating</span>
            <TrendingUp className="w-4 h-4 text-rose-500" />
          </div>
          <div className="mt-2">
            <h4 className="text-2xl font-black text-white">
              {pendingTasks.length === 0 ? 'Safe Shield' : criticalTasks.length > 0 ? 'Exposed' : 'Defending'}
            </h4>
            <p className="text-[10px] text-zinc-400 mt-0.5">Automated schedule health</p>
          </div>
        </div>

      </div>

      {/* 3. Split Layout: Fire Drills vs Bento Recommendations */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* LEFT COLUMN: Fire Drills & urgent task items (lg:col-span-7) */}
        <div className="lg:col-span-7 bg-zinc-900/50 border border-zinc-800/80 rounded-xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-zinc-800/80 pb-3">
            <h3 className="font-bold text-zinc-100 text-xs uppercase tracking-wider flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-rose-500" /> Urgent Action List
            </h3>
            <button
              onClick={() => onSelectTab('planner')}
              className="text-[10px] text-rose-400 hover:text-rose-300 font-bold flex items-center gap-0.5 transition-colors cursor-pointer"
            >
              Action Desk <ChevronRight className="w-3 h-3" />
            </button>
          </div>

          {rankedPendingTasks.length === 0 ? (
            <div className="bg-zinc-900/30 border border-dashed border-zinc-800 rounded-xl p-8 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
              <h4 className="font-semibold text-zinc-300 text-xs">No active tasks</h4>
              <p className="text-[10px] text-zinc-500">All current deadlines are securely buffered. Excellent defensive management!</p>
            </div>
          ) : (
            <div className="space-y-3">
              {rankedPendingTasks.slice(0, 5).map((task) => {
                const hoursLeft = getHoursLeft(task.deadline);
                const priorityInfo = getPriorityInfo(task.deadline);
                return (
                  <div 
                    key={task.id} 
                    onClick={() => {
                      onFocusTask(task.id);
                      onSelectTab('planner');
                    }}
                    className="p-3.5 bg-zinc-900/40 hover:bg-zinc-900/60 border border-zinc-800/80 rounded-xl cursor-pointer transition-all flex items-center justify-between gap-3 group"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5">
                        <span className={`text-[9px] font-extrabold border px-2 py-0.5 rounded-full ${priorityInfo.color}`}>
                          {priorityInfo.label}
                        </span>
                        <span className="text-[9px] font-extrabold bg-rose-950/40 text-rose-300 border border-rose-900/50 px-2 py-0.5 rounded-full">
                          DUE IN {hoursLeft} HOURS
                        </span>
                        <span className="text-[9px] font-semibold text-zinc-500 uppercase tracking-wide">
                          {task.category}
                        </span>
                      </div>
                      <h4 className="text-xs font-bold text-zinc-100 group-hover:text-rose-400 transition-colors">
                        {task.title}
                      </h4>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-[10px] font-bold text-rose-400 flex items-center gap-0.5 justify-end">
                        <Timer className="w-3.5 h-3.5" /> {task.timeRequired}h needed
                      </span>
                      <span className="text-[9px] text-zinc-500 block mt-0.5">Click to view steps</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Bento Board Recommendations (lg:col-span-5) */}
        <div className="lg:col-span-5 bg-zinc-900/50 border border-zinc-800/80 rounded-xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-zinc-800/80 pb-3">
            <h3 className="font-bold text-zinc-100 text-xs uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-rose-400" /> AI Strategic Recommendations
            </h3>
            <button
              onClick={() => onSelectTab('coach')}
              className="text-[10px] text-rose-400 hover:text-rose-300 font-bold flex items-center gap-0.5 transition-colors cursor-pointer"
            >
              Consult Coach <ChevronRight className="w-3 h-3" />
            </button>
          </div>

          {loadingRecs ? (
            <div className="space-y-3">
              {[1, 2].map(i => (
                <div key={i} className="bg-zinc-900/40 p-4 border border-zinc-800 rounded-xl space-y-2 animate-pulse">
                  <div className="h-3 bg-zinc-700 rounded-md w-1/3" />
                  <div className="h-3 bg-zinc-800 rounded-md w-full" />
                </div>
              ))}
            </div>
          ) : recommendations.length === 0 ? (
            <div className="text-center py-8 text-zinc-500 text-xs bg-zinc-900/30 border border-dashed border-zinc-800 rounded-xl">
              No recommendations available. Please log deadlines or habits first.
            </div>
          ) : (
            <div className="space-y-3">
              {recommendations.slice(0, 2).map((rec) => {
                const typeColor = 
                  rec.type === 'urgent_focus' ? 'text-rose-400 bg-rose-950/40 border-rose-900/50' :
                  rec.type === 'time_blocking' ? 'text-rose-400 bg-rose-950/40 border-rose-900/50' :
                  'text-emerald-400 bg-emerald-950/40 border-emerald-900/50';

                return (
                  <div 
                    key={rec.id} 
                    className="p-3 bg-zinc-900/30 hover:bg-zinc-900/60 border border-zinc-800/80 rounded-xl transition-colors space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className={`text-[8px] font-bold uppercase tracking-wider px-1.5 py-0.2 rounded-full border ${typeColor}`}>
                        {rec.type.replace('_', ' ')}
                      </span>
                    </div>
                    <h4 className="text-xs font-bold text-zinc-100 line-clamp-1">{rec.title}</h4>
                    <p className="text-[10px] text-zinc-400 leading-relaxed line-clamp-2">{rec.description}</p>
                    <button
                      onClick={() => handleRecommendationClick(rec)}
                      className="text-[9px] text-rose-400 hover:text-rose-300 font-bold flex items-center gap-0.5 transition-colors cursor-pointer"
                    >
                      {rec.actionLabel || 'Fix Now'} →
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

      </div>

    </div>
  );
}
