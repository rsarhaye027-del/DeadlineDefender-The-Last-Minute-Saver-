import React, { useState, useEffect, useRef } from 'react';
import { 
  Sparkles, Send, Mic, MicOff, Volume2, VolumeX, 
  Flame, Calendar, Play, FileText, CheckCircle, BrainCircuit,
  Info, AlertCircle
} from 'lucide-react';
import { Task, Habit, AIRecommendation, ChatMessage } from '../types';

interface AICoachProps {
  tasks: Task[];
  habits: Habit[];
  recommendations: AIRecommendation[];
  loadingRecs: boolean;
  addTask: (taskData: Omit<Task, 'id' | 'createdAt' | 'actionPlan' | 'riskLevel' | 'userId'>) => Promise<string | undefined>;
  onSelectTab: (tab: 'planner' | 'habits' | 'calendar') => void;
  onFocusTask: (taskId: string) => void;
  geminiStatus: { status: string; message: string } | null;
}

export default function AICoach({
  tasks,
  habits,
  recommendations,
  loadingRecs,
  addTask,
  onSelectTab,
  onFocusTask,
  geminiStatus
}: AICoachProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'ai',
      text: "Greetings! I'm your Last-Minute Life Saver assistant. Talk to me or type a message. For example, say: 'Log an interview scheduled for Tuesday 10 AM, takes 2 hours' and I will automatically compile your schedule.",
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);
  const [inputMsg, setInputMsg] = useState('');
  const [isSending, setIsSending] = useState(false);
  
  // Voice Synthesis (TTS) & Recognition (STT) State
  const [isListening, setIsListening] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const recognitionRef = useRef<any>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Initialize Speech Recognition
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      const rec = new SpeechRecognition();
      rec.continuous = false;
      rec.interimResults = false;
      rec.lang = 'en-US';

      rec.onstart = () => {
        setIsListening(true);
      };

      rec.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setInputMsg(transcript);
        // Automatically submit spoken messages
        handleSendMessage(transcript);
      };

      rec.onerror = (e: any) => {
        console.error("Speech Recognition Error:", e);
        setIsListening(false);
      };

      rec.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = rec;
    }
  }, []);

  // Auto scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Voice synthesis speaker
  const speakText = (text: string) => {
    if (!voiceEnabled) return;
    try {
      window.speechSynthesis.cancel(); // Stop active voices
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.0;
      utterance.pitch = 1.0;
      window.speechSynthesis.speak(utterance);
    } catch (e) {
      console.warn("Speech Synthesis blocked or not supported:", e);
    }
  };

  const handleSendMessage = async (customText?: string) => {
    const messageText = customText || inputMsg;
    if (!messageText.trim() || isSending) return;

    // 1. Append User Message
    const userMsg: ChatMessage = {
      id: Math.random().toString(),
      sender: 'user',
      text: messageText,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    
    setMessages(prev => [...prev, userMsg]);
    setInputMsg('');
    setIsSending(true);

    try {
      // 2. Query Gemini Assistant Proxy API
      const response = await fetch('/api/gemini/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: messageText,
          tasks,
          habits,
          currentTime: new Date().toISOString()
        })
      });

      if (!response.ok) {
        throw new Error("Assistant is offline. Please check developer credentials.");
      }

      const data = await response.json();

      // 3. Append AI Response
      const aiMsg: ChatMessage = {
        id: Math.random().toString(),
        sender: 'ai',
        text: data.text,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        actions: data.actions
      };

      setMessages(prev => [...prev, aiMsg]);

      // Speak AI response out loud if enabled
      speakText(data.text);

      // 4. Handle Autonomous Actions Returned by AI
      if (data.actions && data.actions.type !== 'none') {
        const { type, payload } = data.actions;
        
        if (type === 'create_task') {
          // Autonomous creation of task!
          const addedTaskId = await addTask({
            title: payload.title || "Spoken Deadline Task",
            category: payload.category || "other",
            deadline: payload.deadline || new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
            timeRequired: payload.timeRequired || 1,
            completed: false,
            priority: payload.priority || 'medium',
            description: `Autonomously generated via Voice Assistant command: "${messageText}"`
          });

          // Inform user in chat
          setMessages(prev => [
            ...prev,
            {
              id: Math.random().toString(),
              sender: 'ai',
              text: `✨ System Action: Autonomously compiled and added "${payload.title}" to your active deadlines! Scheduling algorithms are now mapping focus segments.`,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            }
          ]);
        }
      }

    } catch (error: any) {
      console.error(error);
      setMessages(prev => [
        ...prev,
        {
          id: Math.random().toString(),
          sender: 'ai',
          text: `Apologies, my synaptic sensors encountered a brief issue: ${error.message || 'connection error'}. Please try typing or double-checking your credentials.`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const toggleMic = () => {
    if (!recognitionRef.current) {
      alert("Voice Speech Recognition is not supported in this browser. Please use Google Chrome or Safari for speech input.");
      return;
    }
    if (isListening) {
      recognitionRef.current.stop();
    } else {
      recognitionRef.current.start();
    }
  };

  // Recommendation Card Handler
  const handleRecAction = (rec: AIRecommendation) => {
    if (rec.targetTaskId) {
      onFocusTask(rec.targetTaskId);
      onSelectTab('planner');
    } else if (rec.type === 'time_blocking') {
      onSelectTab('calendar');
    } else {
      onSelectTab('planner');
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      
      {/* 1. Assistant Chat Console (lg:col-span-7) */}
      <div className="lg:col-span-7 bg-zinc-900/40 rounded-xl border border-zinc-800/80 shadow-xs flex flex-col h-[520px]">
        {/* Chat Header */}
        <div className="p-4 border-b border-zinc-800/60 flex items-center justify-between bg-zinc-950/40 rounded-t-xl">
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 bg-rose-500 rounded-full animate-pulse" />
            <div>
              <h3 className="font-bold text-zinc-100 text-xs flex items-center gap-1">
                <BrainCircuit className="w-4 h-4 text-rose-400 animate-pulse" /> AI Emergency Coordinator
              </h3>
              <p className="text-[10px] text-zinc-500">Autonomous planning & spoken commands</p>
            </div>
          </div>

          <div className="flex items-center gap-1 bg-zinc-950 border border-zinc-800 rounded-md p-0.5">
            <button
              onClick={() => setVoiceEnabled(!voiceEnabled)}
              className={`p-1 rounded-md text-xs transition-colors cursor-pointer ${
                voiceEnabled ? 'bg-rose-950/40 text-rose-300 border border-rose-900/30' : 'text-zinc-500 hover:text-zinc-300'
              }`}
              title={voiceEnabled ? "Voice response enabled" : "Voice response muted"}
            >
              {voiceEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Gemini Status Alert (In-chat, clean, without Settings > Secrets references) */}
        {geminiStatus && (
          <div className="mx-4 mt-3 bg-amber-950/20 border border-amber-900/40 rounded-xl p-3 flex gap-3 text-amber-300 text-xs text-left animate-fadeIn shrink-0">
            <AlertCircle className="w-4 h-4 text-amber-500 mt-0.5 shrink-0" />
            <div className="space-y-0.5">
              <span className="font-bold uppercase tracking-wider block text-[10px] text-amber-400">Daily API Limit Reached</span>
              <p className="leading-relaxed text-zinc-300 font-medium">
                {geminiStatus.message || "Your daily Gemini API limit has been reached. The assistant is currently operating in offline mode. Let's continue tackling your milestones with local focus strategies!"}
              </p>
            </div>
          </div>
        )}

        {/* Chat Message Logs */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3 scrollbar-thin">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'} animate-fadeIn`}
            >
              <div
                className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-xs ${
                  msg.sender === 'user'
                    ? 'bg-rose-500 text-white rounded-br-none font-semibold shadow-xs'
                    : 'bg-zinc-900/60 text-zinc-200 rounded-bl-none border border-zinc-800/80'
                }`}
              >
                <p className="whitespace-pre-wrap">{msg.text}</p>
                <span className={`block text-[9px] mt-1 text-right ${msg.sender === 'user' ? 'text-rose-200' : 'text-zinc-500'}`}>
                  {msg.timestamp}
                </span>
              </div>
            </div>
          ))}
          {isSending && (
            <div className="flex justify-start">
              <div className="bg-zinc-900/60 border border-zinc-800 text-zinc-400 rounded-xl rounded-bl-none px-4 py-3 text-xs flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 animate-spin text-rose-400" />
                <span>AI is compiling and cross-referencing priority slots...</span>
              </div>
            </div>
          )}
          <div ref={chatEndRef} />
        </div>

        {/* Console Input Bar */}
        <div className="p-3 border-t border-zinc-800/60 flex items-center gap-2 bg-zinc-950/20">
          <button
            onClick={toggleMic}
            className={`p-2.5 rounded-lg transition-all border cursor-pointer ${
              isListening 
                ? 'bg-rose-500 border-rose-500 text-white animate-pulse' 
                : 'bg-zinc-950 hover:bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-100'
            }`}
            title={isListening ? "Listening... click to send" : "Speak a deadline or request"}
          >
            {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>

          <input
            type="text"
            value={inputMsg}
            onChange={(e) => setInputMsg(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
            placeholder={isListening ? "Listening to your speech..." : "Type custom command or request motivation..."}
            className="flex-1 text-xs px-3 py-2.5 rounded-lg border border-zinc-800 focus:outline-hidden focus:ring-1 focus:ring-rose-500/30 focus:border-rose-500/50 bg-zinc-950 text-zinc-100"
            disabled={isSending}
          />

          <button
            onClick={() => handleSendMessage()}
            disabled={!inputMsg.trim() || isSending}
            className="p-2.5 bg-rose-500 hover:bg-rose-600 text-white rounded-lg disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 2. Personalized recommendations Bento Board (lg:col-span-5) */}
      <div className="lg:col-span-5 space-y-4">
        <div className="bg-zinc-900 border border-zinc-800/80 text-white rounded-xl p-4 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-xs tracking-wider uppercase text-zinc-500">Survival Advisor</h3>
            <h4 className="text-sm font-bold text-zinc-100 mt-1">Smart Bento Analysis</h4>
          </div>
          <BrainCircuit className="w-5 h-5 text-rose-400 shrink-0" />
        </div>

        {loadingRecs ? (
          <div className="space-y-3">
            {[1, 2, 3].map(i => (
              <div key={i} className="bg-zinc-900/40 border border-zinc-800/80 rounded-xl p-4 space-y-2 animate-pulse">
                <div className="h-4 bg-zinc-800 rounded-md w-1/3" />
                <div className="h-3 bg-zinc-800/50 rounded-md w-full" />
                <div className="h-3 bg-zinc-800/50 rounded-md w-2/3" />
              </div>
            ))}
          </div>
        ) : recommendations.length === 0 ? (
          <div className="bg-zinc-900/30 border border-dashed border-zinc-800 rounded-xl p-6 text-center space-y-1">
            <Info className="w-6 h-6 text-zinc-500 mx-auto" />
            <h5 className="font-semibold text-zinc-400 text-xs">No analysis available</h5>
            <p className="text-[10px] text-zinc-500">Log deadlines or streaks to load real-time bento recommendations.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {recommendations.map((rec) => {
              const typeColor = 
                rec.type === 'urgent_focus' ? 'text-rose-400 bg-rose-950/40 border-rose-900/30' :
                rec.type === 'time_blocking' ? 'text-cyan-400 bg-cyan-950/40 border-cyan-900/30' :
                rec.type === 'hack' ? 'text-amber-400 bg-amber-950/40 border-amber-900/30' :
                'text-emerald-400 bg-emerald-950/40 border-emerald-900/30';

              return (
                <div 
                  key={rec.id} 
                  className="bg-zinc-900/40 border border-zinc-800/80 rounded-xl p-4 space-y-3 shadow-xs hover:border-zinc-700 transition-all flex flex-col justify-between"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className={`text-[9px] font-bold tracking-wider uppercase px-2 py-0.5 rounded-full border ${typeColor}`}>
                        {rec.type.replace('_', ' ')}
                      </span>
                    </div>
                    <h4 className="text-xs font-bold text-zinc-200">{rec.title}</h4>
                    <p className="text-[11px] text-zinc-400 leading-relaxed">{rec.description}</p>
                  </div>

                  <button
                    onClick={() => handleRecAction(rec)}
                    className="w-full text-center text-[10px] bg-zinc-950 hover:bg-zinc-900 text-zinc-200 font-semibold border border-zinc-800 py-1.5 rounded-lg transition-colors cursor-pointer"
                  >
                    {rec.actionLabel || 'Initiate Mitigation'}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

    </div>
  );
}
