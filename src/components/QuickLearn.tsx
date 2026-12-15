import { useState } from 'react';
import { 
  Plus, 
  Search, 
  Zap,
  HelpCircle,
  CheckCircle2,
  XCircle,
  ListRestart,
  Sparkles,
  BookOpenCheck,
  CreditCard,
  RotateCw
} from 'lucide-react';
import { ai, MODELS } from '../lib/gemini';
import { motion, AnimatePresence } from 'motion/react';
import ReactMarkdown from 'react-markdown';

interface GeneratedKnowledge {
  importantQuestions: string;
  quiz: { 
    question: string; 
    options: string[]; 
    answer: number;
    explanation: string;
  }[];
  flashcards: { front: string; back: string }[];
}

export default function QuickLearn() {
  const [topic, setTopic] = useState('');
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<GeneratedKnowledge | null>(null);
  const [quizScore, setQuizScore] = useState(0);
  const [answeredQuestions, setAnsweredQuestions] = useState<Record<number, number>>({});
  const [activeTab, setActiveTab] = useState<'notes' | 'quiz' | 'flashcards'>('notes');
  const [flippedCardId, setFlippedCardId] = useState<number | null>(null);

  const handleGenerate = async () => {
    if (!topic.trim() || loading) return;

    setLoading(true);
    setQuizScore(0);
    setAnsweredQuestions({});
    setActiveTab('notes');
    
    try {
      const prompt = `You are an expert academic engine. Generate comprehensive study material for the topic: "${topic}".
      Provide:
      1. A list of 10-15 "Important Questions" with detailed answers (Markdown).
      2. A 5-question multiple choice quiz. For each question, provide 4 options, the index of the correct answer (0-3), and a friendly, encouraging explanation.
      3. A set of 5 key terminology flashcards.
      
      Return the response in JSON format:
      {
        "importantQuestions": "string (Markdown format)",
        "quiz": [
          { 
            "question": "string", 
            "options": ["string", "string", "string", "string"], 
            "answer": 0,
            "explanation": "string explaining why the answer is correct and encouraging the student"
          }
        ],
        "flashcards": [
          { "front": "string", "back": "string" }
        ]
      }`;

      const model = ai.getGenerativeModel({ 
        model: MODELS.flash,
        generationConfig: {
          responseMimeType: "application/json"
        }
      });

      const result = await model.generateContent(prompt);
      const rawText = result.response.text();
      const cleanJson = (text: string) => {
        const firstBrace = text.indexOf('{');
        const lastBrace = text.lastIndexOf('}');
        if (firstBrace === -1 || lastBrace === -1) return text;
        return text.substring(firstBrace, lastBrace + 1);
      };

      const parsed = JSON.parse(cleanJson(rawText));
      setData(parsed);
    } catch (error) {
      console.error("QuickLearn Generation failed:", error);
      alert("Failed to generate knowledge. Please try a different topic.");
    } finally {
      setLoading(false);
    }
  };

  const handleQuizAnswer = (qIdx: number, oIdx: number) => {
    if (!data || answeredQuestions[qIdx] !== undefined) return;

    setAnsweredQuestions(prev => ({ ...prev, [qIdx]: oIdx }));
    if (oIdx === data.quiz[qIdx].answer) {
      setQuizScore(prev => prev + 1);
    }
  };

  return (
    <div className="space-y-6 w-full py-6" id="quick-learn-view">
      <div className="text-center space-y-3">
        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-brand-accent/10 border border-brand-accent/20 text-brand-accent text-[8px] font-black uppercase tracking-[0.3em] font-mono">
          <Zap className="w-3 h-3" />
          Knowledge Synthesis
        </div>
        <h1 className="text-3xl font-display font-black text-white tracking-tighter uppercase leading-none">Quick <span className="text-brand-accent">Learn</span></h1>
        <p className="text-sm text-neutral-500 max-w-lg mx-auto font-medium tracking-tight">
          Initiate an intelligence query.
        </p>
      </div>

      {/* Topic Input */}
      <div className="max-w-xl mx-auto">
        <div className="flex gap-2 p-1.5 bg-white/[0.03] border border-white/10 rounded-2xl shadow-2xl backdrop-blur-xl focus-within:border-brand-accent/30 transition-all duration-500">
          <div className="flex-1 relative flex items-center">
            <Search className="absolute left-4 w-4 h-4 text-neutral-700" />
            <input 
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleGenerate()}
              placeholder="Query Topic..."
              className="w-full pl-10 pr-4 py-2.5 bg-transparent text-white outline-none placeholder:text-neutral-800 text-sm font-medium"
            />
          </div>
          <button 
            onClick={handleGenerate}
            disabled={!topic.trim() || loading}
            className="px-6 bg-white text-black rounded-xl font-black text-[9px] uppercase tracking-[0.2em] hover:bg-brand-accent hover:text-white transition-all active:scale-95 disabled:opacity-20 shadow-2xl"
          >
            {loading ? (
              <div className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
            ) : (
              <span>Initialize</span>
            )}
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {loading ? (
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            className="py-32 flex flex-col items-center gap-10"
          >
            <div className="relative">
              <div className="w-24 h-24 border-4 border-brand-accent/10 border-t-brand-accent rounded-[2rem] animate-spin" />
              <Zap className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-10 h-10 text-brand-accent animate-pulse" />
            </div>
            <div className="text-center space-y-3">
              <h2 className="text-2xl font-display font-black text-white tracking-widest uppercase">Synthesizing Records</h2>
              <p className="text-neutral-500 text-xs font-black uppercase tracking-[0.4em] font-mono opacity-60">Architecting knowledge framework...</p>
            </div>
          </motion.div>
        ) : data ? (
          <motion.div 
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-12"
          >
            {/* Tabs */}
            <div className="flex glass-panel p-1.5 rounded-2xl border border-white/5 w-fit mx-auto shadow-2xl backdrop-blur-xl">
              {[
                { id: 'notes', label: 'SYNOPSIS', icon: HelpCircle },
                { id: 'flashcards', label: 'RECALL', icon: CreditCard },
                { id: 'quiz', label: 'EXAM', icon: Zap }
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`flex items-center gap-2 px-5 py-2 rounded-xl text-[8px] font-black tracking-widest transition-all ${
                    activeTab === tab.id ? 'bg-brand-accent text-white shadow-xl shadow-brand-accent/20' : 'text-neutral-500 hover:text-neutral-300'
                  }`}
                >
                  <tab.icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="w-full">
              <AnimatePresence mode="wait">
                {activeTab === 'notes' && (
                  <motion.section 
                    key="notes"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="glass-panel border border-white/5 rounded-[3rem] overflow-hidden shadow-2xl"
                  >
                    <div className="p-6 md:p-10 overflow-y-auto max-h-[800px] markdown-body prose-invert text-sm">
                      <ReactMarkdown>{data.importantQuestions}</ReactMarkdown>
                    </div>
                  </motion.section>
                )}

                {activeTab === 'flashcards' && (
                  <motion.section 
                    key="flashcards"
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    className="grid sm:grid-cols-2 lg:grid-cols-3 gap-8"
                  >
                    {data.flashcards.map((card, i) => (
                      <div 
                        key={i}
                        className="group h-56 relative [perspective:1000px] cursor-pointer"
                        onClick={() => setFlippedCardId(flippedCardId === i ? null : i)}
                      >
                        <div className={`relative w-full h-full text-center transition-all duration-700 [transform-style:preserve-3d] ${flippedCardId === i ? '[transform:rotateY(180deg)]' : ''}`}>
                          <div className="absolute inset-0 [backface-visibility:hidden] glass-panel border border-white/10 rounded-2xl p-6 flex flex-col items-center justify-center gap-4 group-hover:border-brand-accent/30 transition-all">
                            <p className="text-white font-display font-medium leading-tight text-xl">{card.front}</p>
                          </div>
                          <div className="absolute inset-0 [backface-visibility:hidden] [transform:rotateY(180deg)] bg-brand-accent p-6 flex flex-col items-center justify-center rounded-2xl shadow-[0_10px_30px_rgba(129,140,248,0.2)]">
                            <p className="text-white text-sm font-medium leading-relaxed font-display">{card.back}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </motion.section>
                )}

                {activeTab === 'quiz' && (
                  <motion.section 
                    key="quiz"
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="glass-panel border border-white/5 rounded-[3.5rem] overflow-hidden shadow-2xl flex flex-col"
                  >
                    <div className="p-10 border-b border-white/5 flex items-center justify-between">
                      <div className="space-y-1">
                        <h2 className="font-display font-black text-white uppercase tracking-[0.3em] text-xs">Aptitude Assesment</h2>
                        <p className="text-[10px] font-mono font-black text-neutral-500 uppercase tracking-widest opacity-60">Empirical Core Analysis</p>
                      </div>
                      <div className="px-6 py-2 bg-brand-accent text-white rounded-xl text-xs font-black uppercase tracking-widest shadow-xl shadow-brand-accent/20 border border-white/20">
                        Accuracy Index: {Math.round((quizScore / data.quiz.length) * 100)}%
                      </div>
                    </div>
                    <div className="p-6 md:p-10 flex-1 overflow-y-auto max-h-[800px] space-y-10">
                      {data.quiz.map((q, qIndex) => {
                        const selectedIdx = answeredQuestions[qIndex];
                        const isAnswered = selectedIdx !== undefined;
                        
                        return (
                          <div key={qIndex} className="space-y-6 group">
                            <div className="flex items-start gap-4">
                               <div className="w-8 h-8 bg-white/5 rounded-lg flex items-center justify-center font-display font-black text-neutral-500 text-sm group-hover:text-brand-accent transition-colors">
                                  {qIndex + 1}
                                </div>
                               <p className="text-xl font-display font-medium text-white tracking-tight leading-tight pt-1">
                                 {q.question}
                               </p>
                            </div>
                            <div className="grid sm:grid-cols-2 gap-3 pl-12">
                                {q.options.map((opt, oIndex) => {
                                  const isCorrect = oIndex === q.answer;
                                  const isSelected = oIndex === selectedIdx;
                                  
                                  let btnClass = "p-4 rounded-xl text-left text-sm font-medium transition-all border flex items-center justify-between shadow-xl relative overflow-hidden ";
                                  if (!isAnswered) {
                                    btnClass += "bg-white/[0.02] border-white/5 text-neutral-400 hover:border-brand-accent/30";
                                  } else {
                                    if (isCorrect) {
                                      btnClass += "bg-emerald-500/10 border-emerald-500/30 text-emerald-400";
                                    } else if (isSelected) {
                                      btnClass += "bg-red-500/10 border-red-500/30 text-red-400";
                                    } else {
                                      btnClass += "bg-white/[0.01] border-white/5 text-neutral-800 opacity-20 grayscale scale-95";
                                    }
                                  }

                                  return (
                                    <button 
                                      key={oIndex}
                                      disabled={isAnswered}
                                      onClick={() => handleQuizAnswer(qIndex, oIndex)}
                                      className={btnClass}
                                    >
                                      <div className="flex items-center gap-6">
                                         <div className={`w-10 h-10 rounded-[1.25rem] flex items-center justify-center text-xs font-black uppercase tracking-widest ${isSelected ? 'bg-brand-accent text-white' : 'bg-white/5 text-neutral-600'}`}>
                                            {String.fromCharCode(65 + oIndex)}
                                         </div>
                                         <span>{opt}</span>
                                      </div>
                                      {isAnswered && isCorrect && <div className="p-2 bg-emerald-500 rounded-full text-white shadow-lg shadow-emerald-500/20"><CheckCircle2 className="w-4 h-4" /></div>}
                                      {isAnswered && isSelected && !isCorrect && <div className="p-2 bg-red-500 rounded-full text-white shadow-lg shadow-red-500/20"><XCircle className="w-4 h-4" /></div>}
                                    </button>
                                  );
                                })}
                            </div>
                            
                            {isAnswered && (
                              <motion.div 
                                initial={{ opacity: 0, y: 10 }} 
                                animate={{ opacity: 1, y: 0 }}
                                className="ml-20 p-8 glass-panel border border-white/10 rounded-[2.5rem] relative overflow-hidden group shadow-2xl"
                              >
                                <div className="absolute inset-0 bg-brand-accent/5 opacity-0 group-hover:opacity-100 transition-opacity" />
                                <span className="block text-[10px] uppercase font-black tracking-[0.4em] text-brand-accent mb-4 font-mono">Empirical Reasoning</span>
                                <p className="text-xl leading-relaxed text-neutral-300 font-medium tracking-tight relative z-10">
                                   {q.explanation}
                                </p>
                              </motion.div>
                            )}
                          </div>
                        );
                      })}

                      {Object.keys(answeredQuestions).length === data.quiz.length && (
                        <div className="pt-20">
                           <button 
                             onClick={() => {
                               setQuizScore(0);
                               setAnsweredQuestions({});
                             }}
                             className="w-full py-8 bg-white text-black rounded-[2.5rem] font-black uppercase tracking-[0.4em] text-[10px] flex items-center justify-center gap-5 hover:bg-brand-accent hover:text-white hover:shadow-[0_20px_50px_rgba(129,140,248,0.4)] transition-all active:scale-95 group shadow-2xl"
                           >
                             <RotateCw className="w-5 h-5 group-hover:rotate-180 transition-transform duration-700" />
                             Recalibrate Assesment
                           </button>
                        </div>
                      )}
                    </div>
                  </motion.section>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        ) : (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="py-32 text-center group">
            <div className="w-36 h-36 bg-white/[0.02] rounded-[3.5rem] border border-white/5 flex items-center justify-center mx-auto mb-10 shadow-2xl transition-all duration-700 group-hover:scale-110 group-hover:rotate-3 relative">
               <div className="absolute inset-0 bg-brand-accent/5 blur-[50px] opacity-0 group-hover:opacity-100 transition-opacity duration-700" />
               <BookOpenCheck className="w-16 h-16 text-neutral-800 group-hover:text-brand-accent/40 transition-colors" />
            </div>
            <h2 className="text-4xl font-display font-black text-white tracking-tighter uppercase leading-none mb-4">Session Buffer <span className="text-brand-accent">Empty</span></h2>
            <p className="text-lg text-neutral-500 font-medium tracking-tight max-w-sm mx-auto leading-relaxed">Initialize a topic sequence to unlock synthesized intelligence modules.</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
