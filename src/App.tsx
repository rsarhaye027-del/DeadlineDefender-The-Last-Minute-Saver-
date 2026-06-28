import React, { useState, useEffect, useRef } from 'react';
import { 
  Sparkles, ShieldCheck, Flame, Calendar, Timer, 
  BrainCircuit, LayoutDashboard, Menu, X, CheckSquare,
  HelpCircle, FileSpreadsheet, ShieldAlert, AlertCircle, ExternalLink
} from 'lucide-react';
import { Toaster, toast } from 'sonner';
import { useFirebase } from './hooks/useFirebase';
import { useAuth } from './hooks/useAuth';
import { exportTrackerToSheets } from './utils/googleSheets';
import Dashboard from './components/Dashboard';
import TaskPlanner from './components/TaskPlanner';
import HabitTracker from './components/HabitTracker';
import CalendarView from './components/CalendarView';
import AICoach from './components/AICoach';

export default function App() {
  const { 
    user, 
    loading: authLoading, 
    loginWithEmail, 
    registerWithEmail, 
    loginWithGoogle,
    connectGoogle,
    loginAsGuest, 
    logout, 
    requireGoogleToken,
    hasGoogleToken
  } = useAuth();
  const [activeTab, setActiveTab] = useState<'dashboard' | 'planner' | 'habits' | 'calendar' | 'coach'>('dashboard');
  const [focusedTaskId, setFocusedTaskId] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  
  // Custom auth credential states
  const [authTab, setAuthTab] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [authErrorLocal, setAuthErrorLocal] = useState<string | null>(null);
  const [geminiStatus, setGeminiStatus] = useState<{ status: string; message: string } | null>(null);

  useEffect(() => {
    async function checkGeminiStatus() {
      try {
        const res = await fetch('/api/gemini/status');
        if (res.ok) {
          const data = await res.json();
          if (data.status !== 'ok') {
            setGeminiStatus(data);
          } else {
            setGeminiStatus(null);
          }
        }
      } catch (err) {
        console.error('Failed to check Gemini status:', err);
      }
    }
    if (user) {
      checkGeminiStatus();
    }
  }, [user]);

  const isInIframe = typeof window !== 'undefined' && window.self !== window.top;

  const handleCustomLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password) {
      toast.error('Validation Error', { description: 'Please enter both email and password.' });
      return;
    }
    setIsSigningIn(true);
    setAuthErrorLocal(null);
    try {
      await loginWithEmail(email, password);
      toast.success('Welcome back!', {
        description: 'Successfully authenticated. Synchronizing your active defense schedule.'
      });
    } catch (err: any) {
      setAuthErrorLocal(err.message || 'Login failed. Please check your credentials.');
      toast.error('Login Failed', { description: err.message || 'Check your credentials and try again.' });
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleCustomRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !password || !displayName) {
      toast.error('Validation Error', { description: 'All fields are required.' });
      return;
    }
    setIsSigningIn(true);
    setAuthErrorLocal(null);
    try {
      await registerWithEmail(email, password, displayName);
      toast.success('Account established!', {
        description: 'Your profile has been created successfully.'
      });
    } catch (err: any) {
      setAuthErrorLocal(err.message || 'Registration failed.');
      toast.error('Registration Failed', { description: err.message || 'Try a different email address.' });
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleGoogleLogin = async () => {
    setIsSigningIn(true);
    setAuthErrorLocal(null);
    try {
      await loginWithGoogle();
      toast.success('Signed in successfully!', {
        description: 'Successfully authenticated with your Google account. Google workspace resources (Sheets and Calendar) are now accessible.'
      });
    } catch (error: any) {
      console.error('Sign-in error caught in App:', error);
      const errMsg = error?.message || String(error);
      const isPopupClosed = error?.code === 'auth/popup-closed-by-user' || 
                            error?.message?.includes('closed-by-user') || 
                            error?.message?.includes('cancelled-by-user');
      
      if (isPopupClosed) {
        toast.error('Authentication Cancelled or Blocked', {
          description: 'If you are in the AI Studio preview, browsers block cross-origin popups. Please click "Open in a new tab" at the top of the preview panel and sign in there!',
          duration: 10000,
        });
      } else {
        setAuthErrorLocal(errMsg || 'Google Sign-In failed.');
        toast.error('Sign-In Failed', {
          description: errMsg || 'There was an issue authenticating with your Google Account.'
        });
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  // Load custom Firebase sync hook
  const {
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
  } = useFirebase(user?.uid);

  const handleFocusTask = (taskId: string) => {
    setFocusedTaskId(taskId);
    setActiveTab('planner');
  };

  const handleExport = async () => {
    try {
      setIsExporting(true);
      let token = await requireGoogleToken();
      if (!token) {
        toast.info('Connecting Google Account...', {
          description: 'Exporting to Google Sheets requires connecting your Google Workspace. Initiating login popup...'
        });
        try {
          token = await connectGoogle();
        } catch (authErr: any) {
          toast.error('Google Connection Failed', {
            description: 'Could not connect to Google Account. Make sure popups are enabled and try again.'
          });
          return;
        }
      }
      if (!token) {
        toast.error('Authentication Failed', {
          description: 'Could not obtain Google credentials for export.'
        });
        return;
      }
      toast.info('Exporting Data...', {
        description: 'Creating backup in Google Sheets...'
      });
      const url = await exportTrackerToSheets(token, tasks, habits);
      toast.success('Export Successful', {
        description: 'Your tracker has been backed up to Google Sheets.',
        action: {
          label: 'Open Sheet',
          onClick: () => window.open(url, '_blank')
        }
      });
    } catch (err) {
      toast.error('Export Failed', {
        description: 'There was a problem exporting your data.'
      });
      console.error(err);
    } finally {
      setIsExporting(false);
    }
  };

  const notifiedTasksRef = useRef(new Set<string>());

  useEffect(() => {
    if (!tasks || tasks.length === 0) return;

    const checkDeadlines = () => {
      const now = Date.now();
      tasks.forEach(task => {
        if (!task.completed && task.priority === 'high') {
          const diffMs = new Date(task.deadline).getTime() - now;
          const diffMinutes = diffMs / (1000 * 60);
          
          if (diffMinutes > 0 && diffMinutes <= 60) {
            if (!notifiedTasksRef.current.has(task.id)) {
              toast.error('High Priority Deadline', {
                description: `"${task.title}" is due in ${Math.round(diffMinutes)} minutes!`,
                duration: 10000,
                position: 'top-right',
              });
              notifiedTasksRef.current.add(task.id);
            }
          }
        }
      });
    };

    checkDeadlines(); // Check immediately
    const interval = setInterval(checkDeadlines, 60000); // Check every minute

    return () => clearInterval(interval);
  }, [tasks]);

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-[#09090B] flex flex-col items-center justify-center p-4 font-sans">
        <div className="text-center space-y-4 max-w-sm">
          <div className="relative">
            <div className="w-12 h-12 border-4 border-zinc-900 border-t-rose-500 rounded-full animate-spin mx-auto" />
            <Sparkles className="w-5 h-5 text-rose-500 animate-pulse absolute top-3.5 left-[155px]" />
          </div>
          <h3 className="text-sm font-bold text-zinc-100 uppercase tracking-widest">
            Deadline Defender
          </h3>
          <p className="text-[10px] text-rose-400 font-bold uppercase tracking-wider">
            The Last-Minute Life Saver
          </p>
          <p className="text-xs text-zinc-500">
            {authLoading ? 'Verifying identity...' : 'Syncing with secure Firestore database and mapping active deadline risks...'}
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#09090B] flex flex-col items-center justify-center p-4 font-sans text-zinc-300">
        <div className="max-w-md w-full p-8 border border-zinc-900 rounded-2xl bg-zinc-950 shadow-2xl space-y-6">
          <div className="text-center space-y-2">
            <div className="mx-auto w-16 h-16 bg-rose-500/10 rounded-2xl flex items-center justify-center shadow-lg shadow-rose-500/5 mb-3">
              <ShieldAlert className="w-8 h-8 text-rose-500" />
            </div>
            <h1 className="text-xl font-bold text-white tracking-tight">Deadline Defender</h1>
            <p className="text-xs text-rose-400/80 font-semibold tracking-wider uppercase">The Last-Minute Life Saver</p>
            <p className="text-sm text-zinc-400 mt-2">
              Secure, fully persistent AI defense system to sync and handle your looms.
            </p>
          </div>

          {/* Tab Selector */}
          <div className="flex border-b border-zinc-900 p-1 bg-zinc-950/40 rounded-lg">
            <button
              onClick={() => { setAuthTab('signin'); setAuthErrorLocal(null); }}
              className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                authTab === 'signin' ? 'bg-zinc-900 text-white' : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              Sign In
            </button>
            <button
              onClick={() => { setAuthTab('signup'); setAuthErrorLocal(null); }}
              className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                authTab === 'signup' ? 'bg-zinc-900 text-white' : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              Create Account
            </button>
          </div>

          {/* Form */}
          <form onSubmit={authTab === 'signin' ? handleCustomLogin : handleCustomRegister} className="space-y-4">
            {authTab === 'signup' && (
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">Your Name</label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Commander Sarah"
                  className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-sm text-white placeholder-zinc-600 focus:outline-none focus:border-rose-500 transition-colors"
                  required
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">Email Address</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="e.g. pilot@defenders.co"
                className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-sm text-white placeholder-zinc-600 focus:outline-none focus:border-rose-500 transition-colors"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3 py-2 bg-zinc-900 border border-zinc-800 rounded-lg text-sm text-white placeholder-zinc-600 focus:outline-none focus:border-rose-500 transition-colors"
                required
              />
            </div>

            {authErrorLocal && (
              <div className="p-3 bg-rose-950/20 border border-rose-900/40 rounded-lg text-rose-400 text-xs text-left flex items-start gap-2 animate-pulse">
                <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{authErrorLocal}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isSigningIn}
              className="w-full flex items-center justify-center gap-2 py-2.5 bg-white text-black font-semibold rounded-lg hover:bg-zinc-200 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed text-xs"
            >
              {isSigningIn ? (
                <div className="w-4 h-4 border-2 border-zinc-950 border-t-zinc-400 rounded-full animate-spin" />
              ) : null}
              {authTab === 'signin' ? 'Sign In to Defense Desk' : 'Establish Coordinates'}
            </button>
          </form>

          <button
            onClick={handleGoogleLogin}
            disabled={isSigningIn}
            className="w-full flex items-center justify-center gap-2 py-2.5 bg-zinc-900 border border-zinc-800 hover:bg-zinc-850 text-white font-semibold rounded-lg transition-colors cursor-pointer text-xs shadow-lg disabled:opacity-50 flex items-center justify-center gap-2"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path fill="currentColor" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
            </svg>
            Sign in with Google
          </button>

          <div className="flex items-center my-4">
            <div className="border-t border-zinc-900 flex-grow" />
            <span className="px-3 text-[10px] text-zinc-600 font-bold uppercase tracking-widest">or</span>
            <div className="border-t border-zinc-900 flex-grow" />
          </div>

          <button
            onClick={loginAsGuest}
            className="w-full flex items-center justify-center gap-2 py-2.5 bg-zinc-950 hover:bg-zinc-900 text-zinc-200 font-semibold rounded-lg transition-colors border border-zinc-800 cursor-pointer text-xs shadow-lg"
          >
            <Sparkles className="w-4 h-4 text-rose-400" />
            Launch Instant Mission as Guest (No Login)
          </button>
        </div>
      </div>
    );
  }

  // Sidebar link items definition
  const navigationItems = [
    { id: 'dashboard', label: 'Mission Dashboard', icon: LayoutDashboard },
    { id: 'planner', label: 'Deadline Action Desk', icon: CheckSquare },
    { id: 'habits', label: 'Consistency Builder', icon: Flame },
    { id: 'calendar', label: 'Focus Time-Blocker', icon: Calendar },
    { id: 'coach', label: 'AI Emergency Coordinator', icon: BrainCircuit },
  ] as const;

  return (
    <div className="min-h-screen bg-[#09090B] flex flex-col md:flex-row text-zinc-300 antialiased font-sans">
      <Toaster theme="dark" toastOptions={{ className: 'bg-zinc-950 border border-zinc-800 text-zinc-100' }} />
      {/* 1. Mobile Top Navigation Bar */}
      <header className="md:hidden bg-zinc-950/80 backdrop-blur-md border-b border-zinc-900 px-4 py-3 flex items-center justify-between sticky top-0 z-50">
        <div className="flex items-center gap-2">
          <div className="p-1 bg-rose-500 rounded-lg text-white">
            <ShieldAlert className="w-5 h-5 text-white" />
          </div>
          <div className="flex flex-col">
            <span className="font-extrabold text-xs tracking-tight text-zinc-100 leading-none">
              Deadline Defender
            </span>
            <span className="text-[8px] text-rose-400 font-bold block uppercase tracking-wider mt-0.5">
              The Last-Minute Life Saver
            </span>
          </div>
        </div>
        <button 
          onClick={() => setIsSidebarOpen(!isSidebarOpen)}
          className="p-1 text-zinc-400 hover:text-zinc-100 focus:outline-hidden"
        >
          {isSidebarOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </header>

      {/* 2. Desktop Navigation Sidebar */}
      <aside className={`
        fixed inset-y-0 left-0 z-40 w-64 bg-zinc-950/90 border-r border-zinc-900/80 p-5 transform transition-transform duration-200 ease-in-out md:translate-x-0 md:static md:block backdrop-blur-md
        ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        <div className="flex flex-col h-full justify-between">
          
          <div className="space-y-6">
            {/* Sidebar Branding Header */}
            <div className="hidden md:flex items-center gap-2.5 border-b border-zinc-900 pb-5">
              <div className="p-1.5 bg-rose-500 rounded-xl text-white shadow-lg shadow-rose-500/20">
                <ShieldAlert className="w-5.5 h-5.5 text-white animate-pulse" />
              </div>
              <div>
                <h2 className="font-black text-xs uppercase tracking-widest text-zinc-100 leading-none">
                  Deadline Defender
                </h2>
                <span className="text-[9px] text-rose-400 font-bold block uppercase tracking-wider mt-1">
                  The Last-Minute Life Saver
                </span>
              </div>
            </div>

            {/* Sidebar Navigation Links */}
            <nav className="space-y-1">
              {navigationItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;

                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveTab(item.id);
                      setIsSidebarOpen(false);
                    }}
                    className={`
                      w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-semibold tracking-wide transition-all cursor-pointer border
                      ${isActive 
                        ? 'bg-zinc-900/80 border-zinc-800 text-rose-400 shadow-xs shadow-rose-500/5' 
                        : 'border-transparent text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900/40'
                      }
                    `}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-rose-500' : 'text-zinc-500'}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Footer of Sidebar */}
          <div className="border-t border-zinc-900 pt-4 space-y-2">
            <button
              onClick={handleExport}
              disabled={isExporting}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 bg-zinc-900 text-emerald-400 text-xs font-semibold rounded-lg hover:bg-zinc-800 hover:text-emerald-300 transition-colors cursor-pointer border border-emerald-900/50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <FileSpreadsheet className={`w-4 h-4 ${isExporting ? 'animate-pulse' : ''}`} />
              {isExporting ? 'Exporting...' : 'Export to Sheets'}
            </button>
            <button
              onClick={logout}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 bg-zinc-900 text-zinc-400 text-xs font-semibold rounded-lg hover:bg-zinc-800 hover:text-white transition-colors cursor-pointer border border-zinc-800"
            >
              Sign out
            </button>
            <div className="bg-zinc-900/40 border border-zinc-800/80 rounded-xl p-3.5 space-y-1 mt-2">
              <span className="text-[8px] font-bold text-rose-400 uppercase tracking-wider block">
                Security Shield
              </span>
              <p className="text-[10px] text-zinc-400 leading-relaxed font-medium">
                All client assets are processed through server-side proxies, preventing browser leakage.
              </p>
            </div>
            <div className="text-[9px] text-zinc-600 font-mono text-center">
              v2.0 • Production Ready
            </div>
          </div>

        </div>
      </aside>

      {/* Background Mask for Mobile Overlay when Sidebar is open */}
      {isSidebarOpen && (
        <div 
          onClick={() => setIsSidebarOpen(false)}
          className="fixed inset-0 bg-black/60 z-30 md:hidden"
        />
      )}

      {/* 3. Main Content Container Panel */}
      <main className="flex-1 p-4 md:p-8 max-w-5xl mx-auto w-full space-y-6 overflow-y-auto">
        
        {/* Dynamic active view renderer */}
        <div className="animate-fadeIn">
          {activeTab === 'dashboard' && (
            <Dashboard
              tasks={tasks}
              habits={habits}
              recommendations={recommendations}
              loadingRecs={loadingRecs}
              onSelectTab={setActiveTab}
              onFocusTask={handleFocusTask}
            />
          )}

          {activeTab === 'planner' && (
            <TaskPlanner
              tasks={tasks}
              generatingPlanId={generatingPlanId}
              addTask={addTask}
              updateTask={updateTask}
              deleteTask={deleteTask}
              triggerAIPlan={triggerAIPlan}
            />
          )}

          {activeTab === 'habits' && (
            <HabitTracker
              habits={habits}
              addHabit={addHabit}
              toggleHabit={toggleHabit}
              deleteHabit={deleteHabit}
            />
          )}

          {activeTab === 'calendar' && (
            <CalendarView
              tasks={tasks}
              updateTask={updateTask}
            />
          )}

          {activeTab === 'coach' && (
            <AICoach
              tasks={tasks}
              habits={habits}
              recommendations={recommendations}
              loadingRecs={loadingRecs}
              addTask={addTask}
              onSelectTab={setActiveTab}
              onFocusTask={handleFocusTask}
              geminiStatus={geminiStatus}
            />
          )}
        </div>

      </main>

    </div>
  );
}
