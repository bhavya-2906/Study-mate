import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Timer as TimerIcon, 
  Play, 
  Pause, 
  Square, 
  History, 
  BarChart3, 
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Zap
} from 'lucide-react';
import { 
  collection, 
  query, 
  where, 
  getDocs, 
  addDoc, 
  orderBy,
  Timestamp,
  limit
} from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import CreativeIcon from './CreativeIcon';

interface StudySession {
  id?: string;
  userId: string;
  startTime: string;
  endTime: string;
  durationSeconds: number;
  date: string;
}

const StudyTimer: React.FC = () => {
  const [isRunning, setIsRunning] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [startTime, setStartTime] = useState<Date | null>(null);
  const [history, setHistory] = useState<StudySession[]>([]);
  const [loading, setLoading] = useState(true);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    fetchHistory();
    
    // Resume from localStorage if available (simple persistence)
    const savedStart = localStorage.getItem('study_timer_start');
    if (savedStart) {
      const start = new Date(savedStart);
      setStartTime(start);
      setIsRunning(true);
      const diff = Math.floor((new Date().getTime() - start.getTime()) / 1000);
      setElapsedSeconds(diff);
    }

    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (isRunning) {
      timerRef.current = window.setInterval(() => {
        setElapsedSeconds(prev => prev + 1);
      }, 1000);
    } else {
      if (timerRef.current) window.clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, [isRunning]);

  const fetchHistory = async () => {
    if (!auth.currentUser) return;
    setLoading(true);
    try {
      const q = query(
        collection(db, `users/${auth.currentUser.uid}/studySessions`),
        orderBy('startTime', 'desc'),
        limit(50)
      );
      const snapshot = await getDocs(q);
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as StudySession));
      setHistory(data);
    } catch (err) {
      console.error("Failed to fetch timer history:", err);
    } finally {
      setLoading(false);
    }
  };

  const startTimer = () => {
    const now = new Date();
    setStartTime(now);
    setIsRunning(true);
    setElapsedSeconds(0);
    localStorage.setItem('study_timer_start', now.toISOString());
  };

  const toggleTimer = () => {
    setIsRunning(!isRunning);
  };

  const stopTimer = async () => {
    if (!startTime || !auth.currentUser) return;
    
    const now = new Date();
    const duration = elapsedSeconds;
    
    const session: StudySession = {
      userId: auth.currentUser.uid,
      startTime: startTime.toISOString(),
      endTime: now.toISOString(),
      durationSeconds: duration,
      date: now.toISOString().split('T')[0]
    };

    try {
      await addDoc(collection(db, `users/${auth.currentUser.uid}/studySessions`), session);
      setHistory(prev => [session, ...prev]);
      // Reset
      setIsRunning(false);
      setElapsedSeconds(0);
      setStartTime(null);
      localStorage.removeItem('study_timer_start');
    } catch (err) {
      console.error("Failed to save study session:", err);
    }
  };

  const formatTime = (seconds: number) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const getDayStats = () => {
    const stats: { [date: string]: number } = {};
    history.forEach(s => {
      stats[s.date] = (stats[s.date] || 0) + s.durationSeconds;
    });
    return stats;
  };

  const stats = getDayStats();
  const todayDate = new Date().toISOString().split('T')[0];
  const todaySeconds = stats[todayDate] || 0;

  // Calculate weekly average
  const last7Days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - i);
    return d.toISOString().split('T')[0];
  });
  
  const weeklyTotalSeconds = last7Days.reduce((acc, date) => acc + (stats[date] || 0), 0);
  const weeklyAverageSeconds = weeklyTotalSeconds / 7;

  return (
    <div className="space-y-8 animate-in fade-in duration-700">
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
             <CreativeIcon icon={TimerIcon} active size="sm" />
             <span className="text-[7px] font-black text-brand-accent uppercase tracking-[0.3em] font-mono">Study Focus Protocol</span>
          </div>
          <h1 className="text-2xl font-display font-medium text-white tracking-tighter">Deep Study Control</h1>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-8">
        {/* Main Timer Display */}
        <section className="glass-panel border border-white/10 rounded-[2.5rem] p-10 flex flex-col items-center justify-center relative overflow-hidden group">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(129,140,248,0.1),transparent_70%)]" />
          
          <div className="relative z-10 space-y-10 w-full text-center">
            <div className="space-y-2">
              <p className="text-[10px] font-black text-neutral-500 uppercase tracking-[0.4em] font-mono italic">
                {isRunning ? 'TRANSMITTING FOCUS' : 'READY FOR UPLINK'}
              </p>
              <div className="text-8xl font-display font-black text-white tracking-tighter tabular-nums drop-shadow-2xl">
                {formatTime(elapsedSeconds)}
              </div>
            </div>

            <div className="flex items-center justify-center gap-6">
              {!startTime ? (
                <button 
                  onClick={startTimer}
                  className="w-20 h-20 bg-brand-accent text-white rounded-full flex items-center justify-center shadow-2xl shadow-brand-accent/40 hover:scale-110 active:scale-95 transition-all group"
                >
                  <Play className="w-8 h-8 ml-1 fill-current" />
                </button>
              ) : (
                <>
                  <button 
                    onClick={toggleTimer}
                    className={`w-16 h-16 rounded-full flex items-center justify-center border transition-all ${
                      isRunning 
                        ? 'bg-white/5 border-white/10 text-white hover:bg-white/10' 
                        : 'bg-brand-accent text-white border-transparent'
                    }`}
                  >
                    {isRunning ? <Pause className="w-6 h-6" /> : <Play className="w-6 h-6 ml-1" />}
                  </button>
                  <button 
                    onClick={stopTimer}
                    className="w-16 h-16 bg-red-500/20 border border-red-500/30 text-red-500 rounded-full flex items-center justify-center hover:bg-red-500/30 transition-all"
                  >
                    <Square className="w-6 h-6 fill-current" />
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Animated rings when running */}
          {isRunning && (
            <div className="absolute inset-0 pointer-events-none">
              <motion.div 
                animate={{ scale: [1, 1.5], opacity: [0.5, 0] }}
                transition={{ duration: 2, repeat: Infinity }}
                className="absolute inset-0 border border-brand-accent/20 rounded-full"
              />
            </div>
          )}
        </section>

        {/* Intensity Stats */}
        <div className="space-y-6">
          <section className="glass-panel border border-white/10 rounded-[2rem] p-8 space-y-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 bg-brand-accent/10 rounded-xl flex items-center justify-center text-brand-accent">
                  <BarChart3 className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm font-black text-white uppercase tracking-widest">Study Intensity</h2>
                  <p className="text-[8px] font-black text-neutral-500 uppercase tracking-[.2em] font-mono">Performance Analytics</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="p-6 bg-white/[0.03] border border-white/5 rounded-2xl space-y-2">
                <p className="text-[8px] font-black text-neutral-500 uppercase tracking-widest">Cycle: Today</p>
                <p className="text-2xl font-display font-black text-white">{Math.floor(todaySeconds / 3600)}h {Math.floor((todaySeconds % 3600) / 60)}m</p>
              </div>
              <div className="p-6 bg-white/[0.03] border border-white/5 rounded-2xl space-y-2">
                <p className="text-[8px] font-black text-neutral-500 uppercase tracking-widest">Weekly Avg</p>
                <p className="text-2xl font-display font-black text-white">{Math.floor(weeklyAverageSeconds / 3600)}h {Math.floor((weeklyAverageSeconds % 3600) / 60)}m</p>
              </div>
            </div>

            {/* Weekly Bar Chart (Mini) */}
            <div className="space-y-4">
              <div className="flex items-end justify-between h-20 gap-2 px-2">
                {last7Days.slice().reverse().map((date, i) => {
                  const daySeconds = stats[date] || 0;
                  const maxHeight = 80; // px
                  const height = Math.min((daySeconds / (4 * 3600)) * maxHeight, maxHeight); // relative to 4 hours
                  
                  return (
                    <div key={i} className="flex-1 flex flex-col items-center gap-2 group">
                      <div className="relative w-full">
                         <motion.div 
                           initial={{ height: 0 }}
                           animate={{ height }}
                           className={`w-full rounded-t-md transition-colors ${date === todayDate ? 'bg-brand-accent' : 'bg-white/10 group-hover:bg-white/20'}`}
                         />
                      </div>
                      <span className="text-[6px] font-black text-neutral-600 uppercase italic">
                        {new Date(date).toLocaleDateString('en-US', { weekday: 'short' })}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Quick Logs */}
          <section className="glass-panel border border-white/10 rounded-[2rem] p-8 space-y-6">
            <div className="flex items-center justify-between">
               <h2 className="text-[10px] font-black text-neutral-500 uppercase tracking-[0.3em]">Recent Chrono-Links</h2>
               <History className="w-3 h-3 text-neutral-700" />
            </div>
            <div className="space-y-3 max-h-[160px] overflow-y-auto pr-2 custom-scrollbar">
              {loading ? (
                <div className="text-center py-4 text-[10px] font-black animate-pulse uppercase tracking-widest text-neutral-600">Retrieving Logs...</div>
              ) : history.length === 0 ? (
                <div className="text-center py-4 text-[10px] font-black uppercase tracking-widest text-neutral-700">No session history detected</div>
              ) : (
                history.map((s, i) => (
                  <div key={i} className="flex items-center justify-between p-3 bg-white/[0.02] border border-white/5 rounded-xl">
                    <div className="flex items-center gap-3">
                       <div className="w-1.5 h-1.5 rounded-full bg-brand-accent/40" />
                       <div className="flex flex-col">
                          <span className="text-[10px] font-bold text-white">{new Date(s.startTime).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
                          <span className="text-[8px] font-mono text-neutral-600 uppercase">{new Date(s.startTime).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}</span>
                       </div>
                    </div>
                    <div className="text-[10px] font-black text-brand-accent font-mono">
                      +{Math.floor(s.durationSeconds / 60)} MIN
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};

export default StudyTimer;
