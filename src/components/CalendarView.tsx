import React, { useState, useEffect } from 'react';
import { 
  Calendar, Clock, ShieldAlert, Sparkles, Check, 
  ChevronLeft, ChevronRight, Lock, Grid, Activity,
  Video, MessageSquare, AlertCircle, RefreshCw
} from 'lucide-react';
import { Task } from '../types';
import { useGoogleWorkspace } from '../hooks/useGoogleWorkspace';

interface CalendarViewProps {
  tasks: Task[];
  updateTask: (id: string, updates: Partial<Task>) => Promise<void>;
}

export default function CalendarView({ tasks, updateTask }: CalendarViewProps) {
  const [selectedDayOffset, setSelectedDayOffset] = useState(0);
  const [isScheduling, setIsScheduling] = useState(false);
  const [scheduleSuccess, setScheduleSuccess] = useState(false);
  const [actionPending, setActionPending] = useState<string | null>(null);

  const { events, loading, error, fetchUpcomingMeetings, rescheduleMeeting, sendLateMessage, hasToken } = useGoogleWorkspace();

  useEffect(() => {
    if (hasToken) {
      fetchUpcomingMeetings();
    }
  }, [hasToken, fetchUpcomingMeetings]);

  // Generate 7 days starting from today
  const getDays = () => {
    const list = [];
    const now = new Date();
    for (let i = 0; i < 7; i++) {
      const d = new Date(now);
      d.setDate(now.getDate() + i);
      list.push(d);
    }
    return list;
  };

  const days = getDays();
  const activeDay = days[(selectedDayOffset + 7) % 7];

  // Hours definition (8 AM to 9 PM)
  const hours = Array.from({ length: 14 }, (_, i) => i + 8);

  // Parse tasks scheduled on the active day
  const getTasksOnActiveDay = () => {
    return tasks.filter(task => {
      if (!task.timeBlockedSlot) return false;
      const startDay = new Date(task.timeBlockedSlot.start).toLocaleDateString('en-CA');
      const activeDayStr = activeDay.toLocaleDateString('en-CA');
      return startDay === activeDayStr;
    });
  };

  const activeDayTasks = getTasksOnActiveDay();

  // Trigger AI Auto Scheduling Block Allocator
  const handleAIScheduling = async () => {
    setIsScheduling(true);
    setScheduleSuccess(false);

    try {
      // Logic: Let's block time for each uncompleted task.
      // We will look at uncompleted tasks.
      const uncompletedTasks = tasks.filter(t => !t.completed);
      
      const now = new Date();
      let currentAllocOffsetDays = 0;
      let currentAllocHour = 9; // Start at 9 AM

      for (const task of uncompletedTasks) {
        // Find a slot: let's allocate task.timeRequired (bounded to max 3 hours per block)
        const durationHours = Math.min(task.timeRequired, 3);
        
        // Calculate block date
        const blockDate = new Date(now);
        blockDate.setDate(now.getDate() + currentAllocOffsetDays);
        blockDate.setHours(currentAllocHour, 0, 0, 0);

        const blockEndDate = new Date(blockDate);
        blockEndDate.setHours(currentAllocHour + Math.ceil(durationHours), 0, 0, 0);

        // Update task with the scheduled slot
        await updateTask(task.id, {
          timeBlockedSlot: {
            start: blockDate.toISOString(),
            end: blockEndDate.toISOString()
          }
        });

        // Increment scheduling index to avoid overlap
        currentAllocHour += Math.ceil(durationHours) + 1; // 1 hr break between blocks
        if (currentAllocHour >= 18) {
          currentAllocHour = 9; // Reset to morning
          currentAllocOffsetDays += 1; // Move to next day
        }
      }

      setScheduleSuccess(true);
      setTimeout(() => setScheduleSuccess(false), 3000);
    } catch (error) {
      console.error("AI Scheduling failed:", error);
    } finally {
      setIsScheduling(false);
    }
  };

  const formatHour = (hour: number) => {
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const displayHour = hour % 12 === 0 ? 12 : hour % 12;
    return `${displayHour} ${ampm}`;
  };

  return (
    <div className="space-y-6">
      {/* 1. Interactive Sub-header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-zinc-100 flex items-center gap-2">
            Focus Time-Blocker Calendar
            <span className="text-xs bg-rose-950/40 text-rose-300 border border-rose-900/30 px-2 py-0.5 rounded-full font-medium flex items-center gap-1">
              <Lock className="w-3 h-3" /> Defensive Mode
            </span>
          </h2>
          <p className="text-xs text-zinc-500">
            Secure dedicated focus blocks to work on critical deadlines. Prevent passive procrastination.
          </p>
        </div>

        {/* AI Auto Scheduler Trigger */}
        <button
          onClick={handleAIScheduling}
          disabled={isScheduling}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-500 hover:bg-rose-600 text-white rounded-lg text-xs font-semibold shadow-md cursor-pointer transition-colors disabled:opacity-50"
        >
          {isScheduling ? (
            <>
              <Sparkles className="w-4 h-4 animate-spin text-white" /> Mapping defense slots...
            </>
          ) : scheduleSuccess ? (
            <>
              <Check className="w-4 h-4 text-emerald-400" /> Schedule Shield Activated
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4 text-rose-200 animate-pulse" /> AI Defensive Timeblock
            </>
          )}
        </button>
      </div>

      {/* 2. Days Selector Strip */}
      <div className="flex items-center justify-between border-y border-zinc-800/80 py-3 bg-zinc-950/40 px-2 rounded-lg">
        <button 
          onClick={() => setSelectedDayOffset(prev => prev - 1)}
          className="p-1 hover:bg-zinc-900 border border-zinc-800 rounded-md text-zinc-400 transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div className="flex gap-2 overflow-x-auto py-1 scrollbar-none w-full max-w-[80%] justify-center">
          {days.map((day, idx) => {
            const isSelected = days[idx].toLocaleDateString() === activeDay.toLocaleDateString();
            const isToday = day.toLocaleDateString() === new Date().toLocaleDateString();

            return (
              <button
                key={idx}
                onClick={() => setSelectedDayOffset(idx)}
                className={`flex flex-col items-center px-3.5 py-1.5 rounded-lg text-xs transition-all cursor-pointer ${
                  isSelected 
                    ? 'bg-zinc-900 text-rose-400 border border-zinc-800 shadow-xs' 
                    : 'text-zinc-500 hover:text-zinc-200 hover:bg-zinc-900/40'
                }`}
              >
                <span className="text-[10px] uppercase tracking-wider font-semibold">
                  {day.toLocaleDateString('en-US', { weekday: 'short' })}
                </span>
                <span className="text-sm font-bold mt-0.5">{day.getDate()}</span>
                {isToday && (
                  <span className={`w-1 h-1 rounded-full mt-1 ${isSelected ? 'bg-rose-400' : 'bg-rose-500'}`} />
                )}
              </button>
            );
          })}
        </div>

        <button 
          onClick={() => setSelectedDayOffset(prev => prev + 1)}
          className="p-1 hover:bg-zinc-900 border border-zinc-800 rounded-md text-zinc-400 transition-colors cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* 3. Scheduling Layout Grid */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        
        {/* Day Agenda Slots (md:col-span-8) */}
        <div className="md:col-span-8 bg-zinc-900/40 border border-zinc-800/80 rounded-xl p-4 shadow-xs space-y-3">
          <div className="border-b border-zinc-800/60 pb-3 flex items-center justify-between">
            <h3 className="font-bold text-zinc-100 text-xs flex items-center gap-1">
              <Grid className="w-4 h-4 text-zinc-500" /> 
              Agenda for {activeDay.toLocaleDateString('en-US', { month: 'long', day: 'numeric', weekday: 'long' })}
            </h3>
            <span className="text-[10px] bg-zinc-950 text-zinc-400 border border-zinc-800/50 px-2 py-0.5 rounded-full font-medium">
              {activeDayTasks.length} protective blocks
            </span>
          </div>

          <div className="space-y-2 relative max-h-[420px] overflow-y-auto pr-1 scrollbar-thin">
            {hours.map((hour) => {
              // Find if any task overlaps this specific hour
              const taskAtHour = activeDayTasks.find(t => {
                if (!t.timeBlockedSlot) return false;
                const startHour = new Date(t.timeBlockedSlot.start).getHours();
                const endHour = new Date(t.timeBlockedSlot.end).getHours();
                return hour >= startHour && hour < endHour;
              });

              return (
                <div key={hour} className="flex items-start gap-4 p-2.5 hover:bg-zinc-900/20 rounded-lg group transition-colors">
                  {/* Time label */}
                  <div className="w-16 text-right font-mono text-[10px] text-zinc-500 font-medium py-1">
                    {formatHour(hour)}
                  </div>

                  {/* Allocation Card */}
                  <div className="flex-1 min-h-[44px]">
                    {taskAtHour ? (
                      <div className={`rounded-lg border p-3 flex flex-col md:flex-row md:items-center justify-between gap-3 animate-fadeIn ${
                        taskAtHour.completed
                          ? 'bg-zinc-950 border-zinc-900 opacity-45 text-zinc-500'
                          : 'bg-rose-950/10 border-rose-900/30 text-rose-300'
                      }`}>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[9px] uppercase font-bold tracking-wider text-rose-400">
                              Focused Pomodoro Shield
                            </span>
                            <span className="text-[9px] bg-zinc-950 border border-zinc-800 px-1.5 py-0.2 rounded-sm font-semibold capitalize text-zinc-400">
                              {taskAtHour.category}
                            </span>
                          </div>
                          <h4 className={`text-xs font-bold mt-1 ${taskAtHour.completed ? 'line-through text-zinc-500' : 'text-zinc-100'}`}>
                            {taskAtHour.title}
                          </h4>
                        </div>

                        {/* Unblock button */}
                        <button
                          onClick={() => updateTask(taskAtHour.id, { timeBlockedSlot: undefined })}
                          className="text-[10px] font-semibold text-zinc-500 hover:text-rose-400 transition-colors cursor-pointer"
                        >
                          Unlock Slot
                        </button>
                      </div>
                    ) : (
                      <div className="border border-dashed border-zinc-800/80 rounded-lg p-3 text-center text-[10px] text-zinc-500 font-medium py-4 group-hover:border-zinc-700 transition-colors">
                        Free Defensive Slot
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Floating Sidebar (md:col-span-4) */}
        <div className="md:col-span-4 space-y-4">
          
          {/* Workspace Integration Panel */}
          <div className="bg-zinc-900/40 border border-zinc-800/80 rounded-xl p-4 space-y-3">
            <div className="flex justify-between items-center border-b border-zinc-800/60 pb-2">
              <h4 className="font-bold text-emerald-400 text-xs flex items-center gap-1 uppercase tracking-wider">
                <Video className="w-3.5 h-3.5" /> Upcoming Meetings
              </h4>
              <button onClick={fetchUpcomingMeetings} className="text-zinc-400 hover:text-white transition-colors cursor-pointer">
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {error && (
              <div className="text-[10px] text-rose-400 bg-rose-950/20 p-2 rounded-lg flex items-start gap-1">
                <AlertCircle className="w-3 h-3 flex-shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {!hasToken && !events.length && !loading && (
              <div className="text-[11px] text-zinc-400 text-center py-4 border border-zinc-800/50 border-dashed rounded-lg">
                Connect Google Workspace to view meetings.
                <button onClick={fetchUpcomingMeetings} className="mt-2 px-3 py-1.5 bg-emerald-500/10 text-emerald-400 rounded-md font-semibold hover:bg-emerald-500/20 transition-colors mx-auto block cursor-pointer">
                  Sync Calendar
                </button>
              </div>
            )}

            <div className="space-y-2 max-h-[300px] overflow-y-auto scrollbar-thin">
              {events.map(event => {
                 const startTime = event.start.dateTime ? new Date(event.start.dateTime).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'}) : 'All Day';
                 return (
                   <div key={event.id} className="bg-zinc-950 border border-zinc-800 p-3 rounded-lg text-xs space-y-2 shadow-2xs">
                      <div className="flex items-center justify-between">
                        <span className="text-[9px] uppercase font-bold tracking-wider text-emerald-400 bg-emerald-500/10 px-1.5 py-0.5 rounded-sm">
                          {startTime}
                        </span>
                      </div>
                      <h5 className="font-bold text-zinc-200 line-clamp-1">{event.summary || 'Untitled Event'}</h5>
                      
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        <button
                          disabled={actionPending === `reschedule-${event.id}`}
                          onClick={async () => {
                             const confirmed = window.confirm(`Reschedule "${event.summary}" to start 5 minutes later?`);
                             if (!confirmed) return;
                             setActionPending(`reschedule-${event.id}`);
                             await rescheduleMeeting(event, 5);
                             setActionPending(null);
                          }}
                          className="flex items-center justify-center gap-1.5 py-1.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 rounded-md transition-colors cursor-pointer disabled:opacity-50 text-[10px] font-semibold uppercase tracking-wider"
                        >
                           <Clock className="w-3 h-3" />
                           {actionPending === `reschedule-${event.id}` ? '...' : '+5 Min'}
                        </button>
                        <button
                          disabled={actionPending === `msg-${event.id}`}
                          onClick={async () => {
                             const confirmed = window.confirm(`Send a Google Chat message saying you are running 5 minutes late?`);
                             if (!confirmed) return;
                             setActionPending(`msg-${event.id}`);
                             try {
                               await sendLateMessage(`Hi team, I'll be running 5 minutes late to "${event.summary}". See you soon!`);
                               alert('Message sent successfully via Google Chat!');
                             } catch (e: any) {
                               alert(e.message);
                             }
                             setActionPending(null);
                          }}
                          className="flex items-center justify-center gap-1.5 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 rounded-md transition-colors cursor-pointer disabled:opacity-50 text-[10px] font-semibold uppercase tracking-wider"
                        >
                           <MessageSquare className="w-3 h-3" />
                           {actionPending === `msg-${event.id}` ? '...' : 'Notify Late'}
                        </button>
                      </div>
                   </div>
                 );
              })}
            </div>
          </div>

          <div className="bg-zinc-900/40 border border-zinc-800/80 rounded-xl p-4 space-y-3">
            <h4 className="font-bold text-rose-400 text-xs flex items-center gap-1 uppercase tracking-wider">
              <ShieldAlert className="w-3.5 h-3.5 text-rose-400 animate-pulse" /> Unscheduled Deadlines
            </h4>

            <p className="text-[11px] text-zinc-400 leading-relaxed">
              These deadlines do not have structured time blocks secured yet. Click "AI Defensive Timeblock" above or schedule them immediately to avoid failure risks.
            </p>

            <div className="space-y-2 max-h-[280px] overflow-y-auto scrollbar-thin">
              {tasks.filter(t => !t.completed && !t.timeBlockedSlot).length === 0 ? (
                <div className="text-center py-6 text-zinc-500 text-xs bg-zinc-950/40 border border-zinc-800 border-dashed rounded-lg">
                  Excellent! Every task is protected.
                </div>
              ) : (
                tasks.filter(t => !t.completed && !t.timeBlockedSlot).map((task) => (
                  <div key={task.id} className="bg-zinc-950 border border-zinc-800/80 p-3 rounded-lg text-xs space-y-2 shadow-2xs">
                    <div>
                      <div className="flex items-center justify-between text-[9px] font-bold tracking-wider text-zinc-500 uppercase">
                        <span>{task.category}</span>
                        <span className="text-rose-400">{task.timeRequired} hrs needed</span>
                      </div>
                      <h5 className="font-bold text-zinc-200 mt-1 line-clamp-1">{task.title}</h5>
                    </div>

                    <button
                      onClick={async () => {
                        // Quick manual schedule: block today from 10 AM to 12 PM
                        const start = new Date();
                        start.setHours(10, 0, 0, 0);
                        const end = new Date(start);
                        end.setHours(12, 0, 0, 0);

                        await updateTask(task.id, {
                          timeBlockedSlot: {
                            start: start.toISOString(),
                            end: end.toISOString()
                          }
                        });
                      }}
                      className="w-full bg-rose-500 hover:bg-rose-600 text-white font-bold text-[9px] py-1.5 rounded-md transition-colors uppercase tracking-wider cursor-pointer text-center block"
                    >
                      Lock In Today 10 AM
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
