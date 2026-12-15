/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { 
  onAuthStateChanged, 
  signInWithPopup, 
  GoogleAuthProvider, 
  signOut,
  User,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile
} from 'firebase/auth';
import { 
  doc, 
  getDoc, 
  setDoc,
  getDocFromServer
} from 'firebase/firestore';
import { 
  LayoutDashboard, 
  MessageSquare, 
  BookOpen, 
  Layers, 
  BarChart3, 
  Zap,
  LogOut,
  BrainCircuit,
  GraduationCap,
  Calendar,
  LineChart,
  ClipboardList,
  Mail,
  Lock,
  User as UserIcon,
  ChevronRight,
  ArrowRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { auth, db } from './lib/firebase';
import { UserProfile } from './types';

// Feature Components
import Dashboard from './components/Dashboard';
import AITutor from './components/AITutor';
import Vault from './components/Vault';
import QuickLearn from './components/QuickLearn';
import StudyTimer from './components/StudyTimer';
import StudyArchitect from './components/StudyArchitect';
import StudyRoom from './components/StudyRoom';

import Logo from './components/Logo';
import CreativeIcon from './components/CreativeIcon';

import { Timer, Map, Users } from 'lucide-react';

type View = 'dashboard' | 'tutor' | 'vault' | 'quick-learn' | 'architect' | 'room';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<string>('dashboard');
  const [tutorContext, setTutorContext] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  
  // Auth Form State
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setUser(user);
      if (user) {
        const docRef = doc(db, 'users', user.uid);
        const docSnap = await getDoc(docRef);
        
        if (docSnap.exists()) {
          setProfile(docSnap.data() as UserProfile);
        } else {
          const newProfile: UserProfile = {
            uid: user.uid,
            email: user.email || '',
            displayName: user?.displayName || displayName || 'Student',
            photoURL: user.photoURL || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.uid}`,
            focusSubjects: [],
            totalQuizzesTaken: 0,
            averageScore: 0
          };
          await setDoc(docRef, newProfile);
          setProfile(newProfile);
        }
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const handleGoogleLogin = async () => {
    setAuthError(null);
    setAuthLoading(true);
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error: any) {
      handleAuthError(error);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthLoading(true);
    try {
      if (isSignUp) {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        await updateProfile(userCredential.user, { displayName });
      } else {
        await signInWithEmailAndPassword(auth, email, password);
      }
    } catch (error: any) {
      handleAuthError(error);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAuthError = (error: any) => {
    console.error("Auth failed:", error);
    const errorCode = error.code || (error.message?.includes('auth/email-already-in-use') ? 'auth/email-already-in-use' : null);
    
    if (errorCode === 'auth/popup-blocked') {
      setAuthError("Popup blocked! Please allow popups.");
    } else if (errorCode === 'auth/unauthorized-domain') {
      setAuthError("Domain not authorized.");
    } else if (errorCode === 'auth/email-already-in-use') {
      setAuthError("Email already exists. Try signing in instead.");
      setIsSignUp(false); // Automatically switch to sign in mode
    } else if (errorCode === 'auth/wrong-password' || errorCode === 'auth/user-not-found' || errorCode === 'auth/invalid-credential') {
      setAuthError("Invalid email or password.");
    } else {
      setAuthError(error.message || "Auth failed.");
    }
  };

  const handleLogout = () => signOut(auth);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-brand-bg" id="loading-screen">
        <motion.div 
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
          className="w-10 h-10 border-2 border-brand-accent border-t-transparent rounded-full"
        />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex bg-brand-bg relative overflow-hidden" id="login-screen">
        {/* Animated Background Elements */}
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-brand-accent/10 blur-[120px] rounded-full animate-pulse" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[30%] h-[30%] bg-indigo-500/5 blur-[120px] rounded-full" />

        <div className="flex-1 flex items-center justify-center p-6 lg:p-12 z-10">
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: "easeOut" }} className="max-w-md w-full space-y-12">
            <div className="text-center space-y-4">
              <Logo size="xl" className="mx-auto select-none" />
              <div className="space-y-1">
                <h1 className="text-4xl font-display font-black text-white tracking-tighter uppercase">Study<span className="text-brand-accent">Mate</span></h1>
                <p className="text-neutral-500 font-medium tracking-wide">Your AI-Powered Learning Companion</p>
              </div>
            </div>

            <div className="glass-panel rounded-[2.5rem] p-10 relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-brand-accent/40 to-transparent" />
              
              <div className="flex bg-white/5 p-1.5 rounded-2xl mb-10 border border-white/5">
                <button onClick={() => setIsSignUp(false)} className={`flex-1 py-3 text-xs font-black uppercase tracking-widest rounded-xl transition-all duration-300 ${!isSignUp ? 'bg-brand-accent text-white shadow-xl shadow-brand-accent/20' : 'text-neutral-500 hover:text-neutral-300'}`}>Sign In</button>
                <button onClick={() => setIsSignUp(true)} className={`flex-1 py-3 text-xs font-black uppercase tracking-widest rounded-xl transition-all duration-300 ${isSignUp ? 'bg-brand-accent text-white shadow-xl shadow-brand-accent/20' : 'text-neutral-500 hover:text-neutral-300'}`}>Sign Up</button>
              </div>

              <form onSubmit={handleEmailAuth} className="space-y-6">
                {isSignUp && (
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-neutral-500 uppercase tracking-[0.2em] pl-1">Identity</label>
                    <div className="relative group">
                      <UserIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-600 group-focus-within:text-brand-accent transition-colors" />
                      <input required value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder="Full Name" className="w-full bg-white/5 border border-white/5 rounded-2xl px-12 py-4 text-sm text-white placeholder:text-neutral-700 focus:ring-2 focus:ring-brand-accent/50 outline-none transition-all" />
                    </div>
                  </div>
                )}
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-neutral-500 uppercase tracking-[0.2em] pl-1">Academic Email</label>
                  <div className="relative group">
                    <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-600 group-focus-within:text-brand-accent transition-colors" />
                    <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@university.edu" className="w-full bg-white/5 border border-white/5 rounded-2xl px-12 py-4 text-sm text-white placeholder:text-neutral-700 focus:ring-2 focus:ring-brand-accent/50 outline-none transition-all" />
                  </div>
                </div>
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-neutral-500 uppercase tracking-[0.2em] pl-1">Credential</label>
                  <div className="relative group">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-600 group-focus-within:text-brand-accent transition-colors" />
                    <input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className="w-full bg-white/5 border border-white/5 rounded-2xl px-12 py-4 text-sm text-white placeholder:text-neutral-700 focus:ring-2 focus:ring-brand-accent/50 outline-none transition-all" />
                  </div>
                </div>

                {authError && <p className="text-xs text-red-400 font-bold bg-red-500/10 p-4 rounded-2xl border border-red-500/20 animate-in shake-in duration-300">{authError}</p>}

                <button type="submit" disabled={authLoading} className="w-full py-5 bg-brand-accent text-white rounded-2xl font-black uppercase tracking-[0.2em] shadow-2xl shadow-brand-accent/20 hover:shadow-brand-accent/40 active:scale-[0.97] transition-all flex items-center justify-center gap-3 group">
                  {authLoading ? <div className="w-5 h-5 border-[3px] border-white border-t-transparent rounded-full animate-spin" /> : (isSignUp ? 'Start Learning' : 'Sign In')}
                  {!authLoading && <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />}
                </button>
              </form>

              <div className="relative my-10">
                <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-white/5"></div></div>
                <div className="relative flex justify-center text-[10px] uppercase font-black"><span className="bg-[#14151c] px-6 text-neutral-600 tracking-[0.3em]">Study Connect</span></div>
              </div>

              <button onClick={handleGoogleLogin} className="w-full flex items-center justify-center gap-4 py-4 bg-white/5 border border-white/5 text-white rounded-2xl hover:bg-white/10 transition-all text-sm font-bold shadow-xl">
                <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-6 h-6" />
                University Google SSO
              </button>
            </div>
          </motion.div>
        </div>
        
        <div className="hidden lg:flex flex-1 glass-panel border border-brand-border m-8 rounded-[3.5rem] items-center justify-center p-20 relative overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(129,140,248,0.15),transparent_70%)]" />
          <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-5 pointer-events-none" />
          <div className="relative text-center space-y-8 max-w-lg">
            <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.5 }} className="flex justify-center mx-auto mb-10">
               <Logo size="xl" />
            </motion.div>
            <h2 className="text-6xl font-display font-black text-white leading-none tracking-tighter">REDESIGN YOUR <span className="text-transparent bg-clip-text bg-gradient-to-r from-brand-accent to-indigo-400">LEARNING</span> EXPERIENCE.</h2>
            <p className="text-neutral-500 leading-relaxed text-xl font-medium tracking-tight">Access advanced synthesis, visual analysis, and real-time tutoring in a revolutionary study environment.</p>
          </div>
        </div>
      </div>
    );
  }


  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'vault', label: 'My Vault', icon: Layers },
    { id: 'tutor', label: 'AI Tutor', icon: MessageSquare },
    { id: 'quick-learn', label: 'Quick Learn', icon: Zap },
    { id: 'architect', label: 'Study Architect', icon: Map },
    { id: 'room', label: 'Study Room', icon: Users },
  ];

  return (
    <div className="min-h-screen flex bg-brand-bg text-neutral-300 selection:bg-brand-accent/30 selection:text-white">
      {/* Sleek Compact Sidebar */}
      <aside className="w-20 glass-panel border-r border-white/5 flex flex-col hidden lg:flex relative z-40">
        <div className="p-4 flex flex-col items-center">
          <button 
            onClick={() => setView('dashboard')}
            className="w-10 h-10 flex items-center justify-center group active:scale-90 transition-transform"
          >
            <Logo size="md" />
          </button>
        </div>

        <nav className="flex-1 px-4 space-y-4 mt-8 flex flex-col items-center">
          {navItems.map((item) => (
            <button 
              key={item.id} 
              onClick={() => setView(item.id as View)} 
              title={item.label}
              className="group relative"
            >
              <CreativeIcon 
                icon={item.icon} 
                active={view === item.id} 
                className="transition-transform duration-500 group-hover:scale-105 active:scale-95" 
              />
              
              {/* Tooltip */}
              <div className="absolute left-[calc(100%+1rem)] px-3 py-1.5 bg-neutral-900 border border-white/10 rounded-lg text-[8px] font-black uppercase tracking-[0.1em] text-white opacity-0 group-hover:opacity-100 pointer-events-none transition-all translate-x-[-10px] group-hover:translate-x-0 whitespace-nowrap z-50 shadow-2xl">
                 {item.label}
                 <div className="absolute top-1/2 -left-1 -translate-y-1/2 w-2 h-2 bg-neutral-900 border-l border-t border-white/10 rotate-[-45deg]" />
              </div>

              {view === item.id && (
                <motion.div layoutId="sidebar-active-dot" className="absolute -left-4 w-1 h-5 bg-brand-accent rounded-full" />
              )}
            </button>
          ))}
        </nav>

        <div className="p-4 flex flex-col items-center gap-4">
          <button 
            onClick={handleLogout}
            title="Log Out"
            className="w-10 h-10 flex items-center justify-center text-neutral-600 hover:text-red-400 hover:bg-red-400/10 rounded-xl transition-all group"
          >
            <LogOut className="w-4 h-4 group-hover:scale-110 transition-transform" />
          </button>
          <div className="w-10 h-10 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center overflow-hidden hover:border-brand-accent/40 transition-all cursor-pointer group">
             <img src={profile?.photoURL || 'https://api.dicebear.com/7.x/avataaars/svg?seed=user'} className="w-full h-full object-cover opacity-60 group-hover:opacity-100 transition-opacity" referrerPolicy="no-referrer" alt="Profile" />
          </div>
        </div>
      </aside>

      <main className="flex-1 flex flex-col min-w-0 overflow-hidden relative">
        {view !== 'tutor' && (
          <header className="h-16 flex items-center justify-between px-8 md:px-10 bg-brand-bg/60 backdrop-blur-3xl border-b border-brand-border sticky top-0 z-30">
            <div className="flex flex-col">
              <h2 className="text-lg font-display font-black text-white capitalize tracking-tight flex items-center gap-2">
                {view.replace('-', ' ')}
                <span className="w-1.5 h-1.5 rounded-full bg-brand-accent animate-pulse" />
              </h2>
            </div>
            <div className="flex items-center gap-6">
              <div className="hidden md:flex flex-col items-right text-right">
                <span className="text-[9px] font-black text-white uppercase tracking-widest">{new Date().toLocaleDateString('en-US', { weekday: 'long' })}</span>
                <span className="text-[8px] font-black text-neutral-500 uppercase tracking-[0.1em]">{new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}</span>
              </div>
            </div>
          </header>
        )}

        <div className={`flex-1 overflow-y-auto relative ${view === 'tutor' ? 'p-0' : 'p-4 lg:p-8'}`}>
          {/* Subtle Glow Effects */}
          <div className="absolute top-1/4 right-[10%] w-[400px] h-[400px] bg-brand-accent/5 blur-[150px] rounded-full pointer-events-none" />
          <div className="absolute bottom-1/4 left-[5%] w-[300px] h-[300px] bg-indigo-500/5 blur-[120px] rounded-full pointer-events-none" />
          
          <AnimatePresence mode="wait">
            <motion.div 
               key={view} 
               initial={{ opacity: 0, y: 30, scale: 0.98 }} 
               animate={{ opacity: 1, y: 0, scale: 1 }} 
               exit={{ opacity: 0, y: -20, scale: 0.98 }} 
               transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
               className={`${view === 'tutor' ? 'w-full h-full' : 'w-full h-full'} text-neutral-300`}
            >
              {view === 'dashboard' && <Dashboard profile={profile} onNavigate={(v) => setView(v)} />}
              {view === 'vault' && (
                <Vault 
                  onSendToTutor={(content) => {
                    setTutorContext(content);
                    setView('tutor');
                  }} 
                />
              )}
              {view === 'tutor' && (
                <AITutor 
                  initialContext={tutorContext} 
                  onClearContext={() => setTutorContext(null)} 
                />
              )}
              {view === 'quick-learn' && <QuickLearn />}
              {view === 'architect' && <StudyArchitect />}
              {view === 'room' && <StudyRoom />}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Mobile Navigation */}
        <nav className="md:hidden glass-panel border-t border-white/5 flex justify-around p-4 pb-10 safe-bottom">
          {navItems.map((item) => (
            <button 
              key={item.id} 
              onClick={() => setView(item.id as View)} 
              className={`flex flex-col items-center p-3 rounded-2xl transition-all duration-300 ${view === item.id ? 'text-brand-accent bg-brand-accent/10 shadow-lg shadow-brand-accent/5' : 'text-neutral-600'}`}
            >
              <item.icon className="w-6 h-6" />
            </button>
          ))}
        </nav>
      </main>
    </div>
  );

}
