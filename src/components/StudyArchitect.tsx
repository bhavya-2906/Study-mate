import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Calendar as CalendarIcon, 
  Clock, 
  BookOpen, 
  AlertTriangle, 
  Sparkles, 
  ChevronRight, 
  ChevronLeft,
  CheckCircle2,
  CalendarDays,
  Target,
  ListTodo,
  Brain
} from 'lucide-react';
import { 
  collection, 
  addDoc, 
  query, 
  where, 
  getDocs, 
  orderBy,
  limit
} from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import { ai, MODELS } from '../lib/gemini';
import CreativeIcon from './CreativeIcon';

interface StudyPlan {
  id?: string;
  userId: string;
  subjects: string;
  examDate: string;
  dateSheet: string;
  weakTopics: string;
  availableHours: number;
  planData: any;
  createdAt: string;
}

const StudyArchitect: React.FC = () => {
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({
    subjects: '',
    examDate: '',
    dateSheet: '',
    weakTopics: '',
    availableHours: 2
  });
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedPlan, setGeneratedPlan] = useState<any>(null);
  const [history, setHistory] = useState<StudyPlan[]>([]);
  const [showHistory, setShowHistory] = useState(false);

  useEffect(() => {
    fetchPlans();
  }, []);

  const fetchPlans = async () => {
    if (!auth.currentUser) return;
    try {
      const q = query(
        collection(db, `users/${auth.currentUser.uid}/studyPlans`),
        orderBy('createdAt', 'desc'),
        limit(5)
      );
      const snapshot = await getDocs(q);
      setHistory(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as StudyPlan)));
    } catch (err) {
      console.error("Fetch plans failed:", err);
    }
  };

  const generatePlan = async () => {
    setIsGenerating(true);
    try {
      const model = ai.getGenerativeModel({ model: MODELS.flash });
      const today = new Date().toLocaleDateString();
      const prompt = `
        As an AI Study Architect, create a highly optimized, high-score strategic study plan.
        
        INPUT DATA:
        Today's Date: ${today}
        Subjects: ${formData.subjects}
        Primary Deadline: ${formData.examDate}
        Date Sheet / Schedule: ${formData.dateSheet || "Use primary deadline"}
        Weak Topics: ${formData.weakTopics}
        Available Daily Hours: ${formData.availableHours} hours

        OBJECTIVE:
        Generate a routine to "Excel and Score Good Marks". Prioritize subjects in the date sheet, calculate remaining days, and use active recall strategies.

        Provide a structured JSON response with exactly these keys:
        - dailyTimetable: [ { time: string, activity: string } ] (A sample day schedule)
        - revisionSchedule: [ { day: string, subjects: string[], focus: string, intensity: string } ] (A roadmap until the last exam)
        - quizPlan: [ { phase: string, frequency: string, goal: string } ] (Strategy for testing)
        - aiInsights: string (Motivating strategic advice)

        Return ONLY the JSON.
      `;

      const result = await model.generateContent(prompt);
      const text = result.response.text();
      const cleaned = text.replace(/```json/g, '').replace(/```/g, '').trim();
      const plan = JSON.parse(cleaned);
      
      setGeneratedPlan(plan);
      setStep(4);

      if (auth.currentUser) {
        await addDoc(collection(db, `users/${auth.currentUser.uid}/studyPlans`), {
          userId: auth.currentUser.uid,
          ...formData,
          planData: plan,
          createdAt: new Date().toISOString()
        });
        fetchPlans();
      }
    } catch (err) {
      console.error("Generation failed:", err);
      alert("Knowledge synthesis failed. Please try again.");
    } finally {
      setIsGenerating(false);
    }
  };

  const reset = () => {
    setStep(1);
    setGeneratedPlan(null);
    setFormData({
      subjects: '',
      examDate: '',
      dateSheet: '',
      weakTopics: '',
      availableHours: 2
    });
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-700">
      <div className="flex items-center justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
             <CreativeIcon icon={Sparkles} active size="sm" />
             <span className="text-[7px] font-black text-brand-accent uppercase tracking-[0.3em] font-mono">Study Architect AI</span>
          </div>
          <h1 className="text-2xl font-display font-medium text-white tracking-tighter">AI Study Architect</h1>
        </div>
        <button 
          onClick={() => setShowHistory(!showHistory)}
          className="px-4 py-2 bg-white/5 border border-white/10 rounded-xl text-[10px] font-black text-neutral-500 hover:text-white uppercase tracking-widest transition-all"
        >
          {showHistory ? 'New Architect' : 'Plan History'}
        </button>
      </div>

      {showHistory ? (
        <div className="space-y-4">
          {history.map((plan, i) => (
            <motion.div 
              key={i} 
              initial={{ opacity: 0, y: 10 }} 
              animate={{ opacity: 1, y: 0 }}
              className="p-6 glass-panel border border-white/5 rounded-2xl hover:border-brand-accent/30 transition-all cursor-pointer group"
              onClick={() => {
                setGeneratedPlan(plan.planData);
                setFormData({
                  subjects: plan.subjects,
                  examDate: plan.examDate,
                  dateSheet: plan.dateSheet || '',
                  weakTopics: plan.weakTopics,
                  availableHours: plan.availableHours
                });
                setStep(4);
                setShowHistory(false);
              }}
            >
              <div className="flex items-center justify-between">
                <div className="space-y-1">
                  <h3 className="text-white font-bold text-sm tracking-tight">{plan.subjects}</h3>
                  <p className="text-[10px] text-neutral-500 font-mono uppercase">Target: {new Date(plan.examDate).toLocaleDateString()}</p>
                </div>
                <ChevronRight className="w-4 h-4 text-neutral-700 group-hover:text-brand-accent transition-colors" />
              </div>
            </motion.div>
          ))}
          {history.length === 0 && (
             <div className="text-center py-20 text-neutral-600 font-black text-[10px] uppercase tracking-widest">No previous blueprints indexed</div>
          )}
        </div>
      ) : (
        <div className="max-w-xl mx-auto space-y-8">
           {/* Progress Steps */}
           {step < 4 && (
             <div className="flex items-center justify-center gap-4">
               {[1, 2, 3].map(s => (
                 <div key={s} className="flex items-center gap-4">
                   <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-black text-xs transition-all ${step >= s ? 'bg-brand-accent text-white' : 'bg-white/5 text-neutral-500'}`}>
                     {s}
                   </div>
                   {s < 3 && <div className={`w-8 h-0.5 rounded-full ${step > s ? 'bg-brand-accent' : 'bg-white/5'}`} />}
                 </div>
               ))}
             </div>
           )}

           <AnimatePresence mode="wait">
             {step === 1 && (
               <motion.div 
                 key="step1"
                 initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
                 className="space-y-6 glass-panel border border-white/10 rounded-[2.5rem] p-10"
               >
                 <div className="space-y-2 text-center">
                   <Target className="w-8 h-8 text-brand-accent mx-auto mb-4" />
                   <h2 className="text-xl font-display font-black text-white uppercase tracking-tight">Scope & Timeline</h2>
                   <p className="text-neutral-500 text-xs font-medium">Define your target objectives and deadline.</p>
                 </div>
                 
                 <div className="space-y-4">
                   <div className="space-y-2">
                     <label className="text-[10px] font-black text-neutral-500 uppercase tracking-widest pl-1">Subjects to Index</label>
                     <input 
                       type="text" 
                       value={formData.subjects}
                       onChange={e => setFormData(prev => ({ ...prev, subjects: e.target.value }))}
                       placeholder="e.g. Advanced Calculus, Quantum Physics"
                       className="w-full bg-white/5 border border-white/10 rounded-xl p-4 text-white text-sm focus:outline-none focus:border-brand-accent transition-all"
                     />
                   </div>
                   <div className="space-y-2">
                     <label className="text-[10px] font-black text-neutral-500 uppercase tracking-widest pl-1">Full Date Sheet / Schedule (Optional)</label>
                     <textarea 
                       rows={3}
                       value={formData.dateSheet}
                       onChange={e => setFormData(prev => ({ ...prev, dateSheet: e.target.value }))}
                       placeholder="e.g. May 15: Math, May 18: Physics..."
                       className="w-full bg-white/5 border border-white/10 rounded-xl p-4 text-white text-sm focus:outline-none focus:border-brand-accent transition-all resize-none"
                     />
                   </div>
                   <div className="space-y-2">
                     <label className="text-[10px] font-black text-neutral-500 uppercase tracking-widest pl-1">Primary Deadline (Last Exam)</label>
                     <input 
                       type="date" 
                       value={formData.examDate}
                       onChange={e => setFormData(prev => ({ ...prev, examDate: e.target.value }))}
                       className="w-full bg-white/5 border border-white/10 rounded-xl p-4 text-white text-sm focus:outline-none focus:border-brand-accent transition-all"
                     />
                   </div>
                   <button 
                     disabled={!formData.subjects || !formData.examDate}
                     onClick={() => setStep(2)}
                     className="w-full py-4 bg-brand-accent text-white rounded-xl font-black uppercase tracking-[0.25em] text-[10px] mt-6 disabled:opacity-30 disabled:grayscale transition-all shadow-2xl shadow-brand-accent/20"
                   >
                     Next Deployment
                   </button>
                 </div>
               </motion.div>
             )}

             {step === 2 && (
               <motion.div 
                 key="step2"
                 initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
                 className="space-y-6 glass-panel border border-white/10 rounded-[2.5rem] p-10"
               >
                 <div className="space-y-2 text-center">
                   <AlertTriangle className="w-8 h-8 text-brand-accent mx-auto mb-4" />
                   <h2 className="text-xl font-display font-black text-white uppercase tracking-tight">Vulnerability Mapping</h2>
                   <p className="text-neutral-500 text-xs font-medium">Identify topics requiring maximum neural reinforcement.</p>
                 </div>
                 
                 <div className="space-y-4">
                   <div className="space-y-2">
                     <label className="text-[10px] font-black text-neutral-500 uppercase tracking-widest pl-1">Weakest Knowledge Links (Topics)</label>
                     <textarea 
                       rows={4}
                       value={formData.weakTopics}
                       onChange={e => setFormData(prev => ({ ...prev, weakTopics: e.target.value }))}
                       placeholder="e.g. Integration by parts, Schrodinger's equation derivation..."
                       className="w-full bg-white/5 border border-white/10 rounded-xl p-4 text-white text-sm focus:outline-none focus:border-brand-accent transition-all resize-none"
                     />
                   </div>
                   <div className="flex gap-4">
                     <button onClick={() => setStep(1)} className="flex-1 py-4 bg-white/5 text-white rounded-xl font-black uppercase tracking-[0.2em] text-[10px]">Back</button>
                     <button 
                       disabled={!formData.weakTopics}
                       onClick={() => setStep(3)}
                       className="flex-[2] py-4 bg-brand-accent text-white rounded-xl font-black uppercase tracking-[0.25em] text-[10px] shadow-2xl shadow-brand-accent/20"
                     >
                       Next Deployment
                     </button>
                   </div>
                 </div>
               </motion.div>
             )}

             {step === 3 && (
               <motion.div 
                 key="step3"
                 initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}
                 className="space-y-6 glass-panel border border-white/10 rounded-[2.5rem] p-10"
               >
                 <div className="space-y-2 text-center">
                   <Clock className="w-8 h-8 text-brand-accent mx-auto mb-4" />
                   <h2 className="text-xl font-display font-black text-white uppercase tracking-tight">Capacity Index</h2>
                   <p className="text-neutral-500 text-xs font-medium">Define your daily operational study window.</p>
                 </div>
                 
                 <div className="space-y-8 py-6">
                   <div className="space-y-4">
                     <div className="flex justify-between items-center text-[10px] font-black text-neutral-500 uppercase tracking-widest">
                       <span>Intensity Level</span>
                       <span className="text-brand-accent">{formData.availableHours} HR / DAY</span>
                     </div>
                     <input 
                       type="range" min="1" max="12" step="0.5"
                       value={formData.availableHours}
                       onChange={e => setFormData(prev => ({ ...prev, availableHours: parseFloat(e.target.value) }))}
                       className="w-full accent-brand-accent"
                     />
                     <div className="flex justify-between text-[8px] font-bold text-neutral-700">
                       <span>CASUAL</span>
                       <span>INTENSE</span>
                       <span>ELITE</span>
                     </div>
                   </div>

                   <button 
                     disabled={isGenerating}
                     onClick={generatePlan}
                     className="w-full py-5 bg-brand-accent text-white rounded-xl font-black uppercase tracking-[0.3em] text-[10px] shadow-2xl shadow-brand-accent/40 flex items-center justify-center gap-3 transition-all hover:scale-105 active:scale-95 group"
                   >
                     {isGenerating ? (
                       <>
                         <div className="w-4 h-4 border-2 border-white/20 border-t-white rounded-full animate-spin" />
                         <span>Synthesizing...</span>
                       </>
                     ) : (
                       <>
                         <Sparkles className="w-4 h-4 group-hover:rotate-12 transition-transform" />
                         <span>Deploy Architect</span>
                       </>
                     )}
                   </button>
                 </div>
               </motion.div>
             )}

             {step === 4 && generatedPlan && (
               <motion.div 
                 key="step4"
                 initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
                 className="space-y-8"
               >
                 {/* Daily Timetable */}
                 <section className="glass-panel border border-white/10 rounded-[2.5rem] p-8 space-y-6">
                   <div className="flex items-center gap-4">
                     <CreativeIcon icon={Clock} active size="md" />
                     <div>
                       <h2 className="text-sm font-black text-white uppercase tracking-widest">Daily Protocol</h2>
                       <p className="text-[8px] font-black text-neutral-500 uppercase tracking-widest font-mono">Concept Slotting</p>
                     </div>
                   </div>
                   <div className="grid gap-3">
                     {generatedPlan.dailyTimetable.map((slot: any, i: number) => (
                       <div key={i} className="flex items-center justify-between p-4 bg-white/[0.03] border border-white/5 rounded-2xl group hover:bg-white/[0.06] transition-all">
                         <span className="text-[10px] font-mono font-black text-brand-accent uppercase tracking-widest">{slot.time}</span>
                         <span className="text-xs font-medium text-white">{slot.activity}</span>
                       </div>
                     ))}
                   </div>
                 </section>

                 {/* Revision Roadmap */}
                 <section className="glass-panel border border-white/10 rounded-[2.5rem] p-8 space-y-6">
                   <div className="flex items-center gap-4">
                     <CreativeIcon icon={CalendarDays} active size="md" />
                     <div>
                       <h2 className="text-sm font-black text-white uppercase tracking-widest">Mastery Roadmap</h2>
                       <p className="text-[8px] font-black text-neutral-500 uppercase tracking-widest font-mono">Execution Phase</p>
                     </div>
                   </div>
                   <div className="space-y-4">
                     {generatedPlan.revisionSchedule.map((phase: any, i: number) => (
                       <div key={i} className="p-5 bg-white/[0.03] border border-white/5 rounded-[1.5rem] space-y-3">
                         <div className="flex items-center justify-between">
                            <span className="text-[10px] font-black text-white uppercase tracking-widest">{phase.day}</span>
                            <div className="px-2 py-0.5 bg-brand-accent/20 rounded-md text-[7px] font-black text-brand-accent uppercase tracking-widest">Phase {i + 1}</div>
                         </div>
                         <div className="text-xs text-neutral-400 font-medium leading-relaxed">
                           Focus: <span className="text-brand-accent font-black uppercase italic">{phase.focus}</span>
                         </div>
                         <div className="flex flex-wrap gap-2">
                            {phase.subjects.map((sub: string, j: number) => (
                              <span key={j} className="text-[8px] font-black text-neutral-500 bg-white/5 px-2 py-1 rounded-md uppercase tracking-widest">{sub}</span>
                            ))}
                         </div>
                       </div>
                     ))}
                   </div>
                 </section>

                 <div className="grid lg:grid-cols-2 gap-8">
                   {/* Quiz Plan */}
                   <section className="glass-panel border border-white/10 rounded-[2.5rem] p-8 space-y-6">
                      <div className="flex items-center gap-4">
                        <CreativeIcon icon={ListTodo} active size="sm" />
                        <h2 className="text-[10px] font-black text-white uppercase tracking-widest">Testing Matrix</h2>
                      </div>
                      <div className="space-y-4">
                        {generatedPlan.quizPlan.map((q: any, i: number) => (
                          <div key={i} className="space-y-1">
                            <p className="text-[8px] font-black text-brand-accent uppercase tracking-[0.2em]">{q.phase}</p>
                            <p className="text-[11px] text-white font-bold leading-tight">{q.frequency}</p>
                            <p className="text-[9px] text-neutral-600 font-medium italic">{q.goal}</p>
                          </div>
                        ))}
                      </div>
                   </section>

                   {/* AI Insight */}
                   <section className="glass-panel border border-white/10 rounded-[2.5rem] p-8 space-y-6 bg-brand-accent/5">
                      <div className="flex items-center gap-4">
                        <CreativeIcon icon={Brain} active size="sm" />
                        <h2 className="text-[10px] font-black text-white uppercase tracking-widest">Growth Insight</h2>
                      </div>
                      <p className="text-xs text-neutral-300 font-medium leading-relaxed italic">
                        "{generatedPlan.aiInsights}"
                      </p>
                      <button 
                        onClick={reset}
                        className="w-full py-4 bg-white text-black rounded-xl font-black uppercase tracking-[0.25em] text-[8px] hover:bg-brand-accent hover:text-white transition-all active:scale-95 shadow-xl"
                      >
                        Construct New Plan
                      </button>
                   </section>
                 </div>
               </motion.div>
             )}
           </AnimatePresence>
        </div>
      )}
    </div>
  );
};

export default StudyArchitect;
