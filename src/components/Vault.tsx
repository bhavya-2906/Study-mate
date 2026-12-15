import { useState, useEffect } from 'react';
import React from 'react';
import { 
  collection, 
  query, 
  onSnapshot, 
  doc, 
  updateDoc, 
  addDoc, 
  deleteDoc,
  increment,
  where
} from 'firebase/firestore';
import { 
  Search, 
  Layers, 
  BookOpen, 
  BrainCircuit, 
  Sparkles, 
  Plus, 
  Trash2, 
  ChevronRight,
  ClipboardList,
  GraduationCap,
  CreditCard,
  RotateCw,
  TrendingUp,
  ListRestart,
  Trophy,
  CheckCircle2,
  XCircle,
  RotateCcw,
  BarChart3,
  Star,
  Clock,
  MessageSquare,
  Maximize2
} from 'lucide-react';
import { db, auth } from '../lib/firebase';
import { ai, MODELS } from '../lib/gemini';
import { VaultItem } from '../types';
import { motion, AnimatePresence } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import CreativeIcon from './CreativeIcon';
import VaultVisualizer from './VaultVisualizer';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

interface VaultProps {
  onSendToTutor?: (content: string) => void;
}

export default function Vault({ onSendToTutor }: VaultProps) {
  const [items, setItems] = useState<VaultItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'summary' | 'points' | 'flashcards' | 'quiz' | 'stats'>('summary');
  
  // Quiz State
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizScore, setQuizScore] = useState(0);
  const [showQuizResult, setShowQuizResult] = useState(false);
  const [quizFinished, setQuizFinished] = useState(false);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [userAnswers, setUserAnswers] = useState<(string | null)[]>([]);
  const [showReview, setShowReview] = useState(false);
  
  // Flashcard State
  const [flippedId, setFlippedId] = useState<number | null>(null);

  // Visualization State
  const [showVisualizer, setShowVisualizer] = useState(false);

  const toggleImportantPoint = async (pointText: string) => {
    if (!selectedItem || !auth.currentUser) return;
    const currentImportant = selectedItem.importantPoints || [];
    const isAlreadyMarked = currentImportant.includes(pointText);
    
    let nextImportant;
    if (isAlreadyMarked) {
      nextImportant = currentImportant.filter(p => p !== pointText);
    } else {
      nextImportant = [...currentImportant, pointText];
    }

    const itemPath = `users/${auth.currentUser.uid}/vault/${selectedItem.id}`;
    try {
      await updateDoc(doc(db, itemPath), {
        importantPoints: nextImportant
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, itemPath);
    }
  };

  const generateFlowchart = async () => {
    if (!selectedItem || !auth.currentUser || (!selectedItem.summary && !selectedItem.content)) return;
    setLoading(true);
    try {
      const model = ai.getGenerativeModel({ 
        model: MODELS.flash,
        generationConfig: { responseMimeType: "application/json" }
      });

      const context = selectedItem.summary || selectedItem.content;
      const prompt = `Based on the following content, synthesize a multi-level hierarchical mind map / flowchart for force-directed visualization. 
      
      OBJECTIVE:
      - Root node (Group 0): The main title.
      - First level (Group 1): Critical pillars/sections.
      - Second level (Group 2): Crucial sub-concepts.
      - Third level (Group 3): Key implementation details or data points.
      
      Rules:
      - Max 25 nodes to ensure readability.
      - Labels must be concise (1-4 words).
      - Ensure all IDs are unique.
      
      CONTENT:
      "${context}"
      
      Output JSON ONLY:
      {
        "nodes": [{ "id": "uuid", "label": "Title", "group": 0 }, ...],
        "links": [{ "source": "parent_id", "target": "child_id" }, ...]
      }`;

      const result = await model.generateContent(prompt);
      const data = JSON.parse(result.response.text());
      
      const itemPath = `users/${auth.currentUser.uid}/vault/${selectedId}`;
      await updateDoc(doc(db, itemPath), {
        visualData: data
      });
    } catch (error) {
      console.error("Knowledge synthesis failed:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!auth.currentUser) return;
    const q = query(collection(db, `users/${auth.currentUser.uid}/vault`));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      setItems(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as VaultItem)));
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `users/${auth.currentUser?.uid}/vault`);
    });
    return () => unsubscribe();
  }, []);

  const selectedItem = items.find(i => i.id === selectedId);

  const generateAIAssistance = async () => {
    if (!selectedItem || !auth.currentUser) return;
    setLoading(true);
    try {
      const isPDF = selectedItem.type === 'pdf';
      const isLink = selectedItem.type === 'link';
      
      const model = ai.getGenerativeModel({ 
        model: MODELS.flash,
        generationConfig: { responseMimeType: "application/json" }
      });

      const result = await model.generateContent(`You are a world-class academic analyst. Analyze the following ${isPDF ? 'PDF document' : isLink ? 'resource link' : 'educational content'} with extreme attention to detail.
        
        TARGET CONTENT: "${selectedItem.content}"

        TASKS:
        1. COMPREHENSIVE SCAN: Read the entire content. Do not skip any sections.
        2. EXHAUSTIVE SUMMARY: Create a long-form, comprehensive summary in Markdown. Every single key concept, argument, and data point present in the text must be represented. Accuracy is paramount.
        3. KEY STUDY POINTS: Extract a detailed, hierarchically organized list of points covering specific implementation details, formulas, dates, or technical jargon.
        4. MASTER QUIZ: Generate 10 challenging multiple-choice questions. Ensure they test "deep understanding" rather than just simple recall. For each question, provide 4 distinct options, the correct answer, and a "Mastery Explanation" that explains WHY the answer is correct and why other options are wrong.
        5. FLASHCARDS: Create 10 high-impact flashcards for active recall. Focus on terminology, cause-and-effect, and critical relationships.
        6. VISUAL SYNTHESIS (MIND MAP): Create a hierarchical structure of the content for a force-directed mind map. Root node is the title, children are main sections, and grandchildren are key details.

        Strictly return the result as a single JSON object (no other text). No Markdown blocks around the JSON.
        { 
          "summary": "long markdown string...", 
          "points": "markdown string...", 
          "visualData": {
             "nodes": [{ "id": "1", "label": "Main Topic", "group": 0 }, { "id": "2", "label": "Sub Topic", "group": 1 }],
             "links": [{ "source": "1", "target": "2" }]
          },
          "quiz": [
             { "question": "...", "options": ["...", "...", "...", "..."], "correctAnswer": "...", "explanation": "..." }
          ], 
          "flashcards": [
             { "front": "...", "back": "..." }
          ] 
        }`);

      const rawText = result.response.text();
      const cleanJson = (text: string) => {
        // Find the first '{' and last '}' to extract the potential JSON object
        const firstBrace = text.indexOf('{');
        const lastBrace = text.lastIndexOf('}');
        if (firstBrace === -1 || lastBrace === -1) return text;
        return text.substring(firstBrace, lastBrace + 1);
      };

      const data = JSON.parse(cleanJson(rawText));
      const itemPath = `users/${auth.currentUser.uid}/vault/${selectedItem.id}`;
      try {
        await updateDoc(doc(db, itemPath), {
          summary: data.summary,
          points: data.points,
          quiz: data.quiz,
          flashcards: data.flashcards,
          visualData: data.visualData || { nodes: [], links: [] }
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, itemPath);
      }
    } catch (error) {
      console.error("AI Generation failed:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleQuizAnswer = (option: string) => {
    if (showQuizResult || !selectedItem?.quiz) return;
    setSelectedOption(option);
    setShowQuizResult(true);
    
    const isCorrect = option === selectedItem.quiz[quizIdx].correctAnswer;
    if (isCorrect) {
      setQuizScore(prev => prev + 1);
    }

    const newUserAnswers = [...userAnswers];
    newUserAnswers[quizIdx] = option;
    setUserAnswers(newUserAnswers);
  };

  const terminateQuiz = () => {
    setQuizFinished(true);
  };

  const nextQuizStep = async () => {
    if (!selectedItem?.quiz) return;
    
    if (quizIdx < selectedItem.quiz.length - 1) {
      setQuizIdx(prev => prev + 1);
      setShowQuizResult(false);
      setSelectedOption(null);
    } else {
      setQuizFinished(true);
      // Save result and update average score
      if (auth.currentUser) {
        const attemptedCount = userAnswers.filter(a => a !== null && a !== undefined).length;
        const totalPossible = selectedItem.quiz.length;
        const finalScore = Math.round((quizScore / totalPossible) * 100);
        
        const itemPath = `users/${auth.currentUser.uid}/vault/${selectedItem.id}`;
        try {
          await updateDoc(doc(db, itemPath), {
              averageScore: finalScore // Simple overwrite for now
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.UPDATE, itemPath);
        }
      }
    }
  };

  const deleteItem = async (id: string) => {
    if (!auth.currentUser) return;
    const itemPath = `users/${auth.currentUser.uid}/vault/${id}`;
    try {
      await deleteDoc(doc(db, itemPath));
      if (selectedId === id) setSelectedId(null);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, itemPath);
    }
  };

  const filteredItems = items.filter(i => 
    i.title.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="h-full flex flex-col lg:flex-row gap-8 min-h-0">
      {/* Sidebar List */}
      <div className={`flex flex-col gap-4 min-h-0 transition-all duration-700 ease-[0.16,1,0.3,1] ${selectedId ? 'w-full lg:w-[35%]' : 'w-full lg:w-1/2'}`}>
        <div className="relative group shrink-0">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-600 group-focus-within:text-brand-accent transition-colors transition-opacity" />
          <input 
            type="text" 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search..."
            className="w-full pl-10 pr-4 py-3 bg-white/5 border border-white/5 rounded-xl text-xs text-white focus:ring-2 focus:ring-brand-accent/50 outline-none transition-all shadow-2xl backdrop-blur-xl placeholder:text-neutral-700"
          />
        </div>

        <div className="flex-1 glass-panel border border-white/10 rounded-[2rem] overflow-hidden flex flex-col shadow-2xl shadow-black/40">
          <div className="p-6 border-b border-white/5 flex items-center justify-between bg-white/[0.02]">
            <div className="space-y-1">
              <h2 className="text-[10px] font-display font-black text-white uppercase tracking-[0.2em] flex items-center gap-2">
                <CreativeIcon icon={Layers} active size="sm" />
                Vault
              </h2>
            </div>
            <div className="flex items-center gap-2">
               <span className="text-[9px] font-black text-brand-accent bg-brand-accent/10 px-3 py-1 rounded-full border border-brand-accent/30">{items.length} Units</span>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {filteredItems.map((item) => (
              <div
                key={item.id}
                role="button"
                tabIndex={0}
                onClick={() => { setSelectedId(item.id); setQuizFinished(false); setQuizIdx(0); setQuizScore(0); setUserAnswers([]); setShowReview(false); }}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { setSelectedId(item.id); setQuizFinished(false); setQuizIdx(0); setQuizScore(0); setUserAnswers([]); setShowReview(false); } }}
                className={`w-full p-4 rounded-2xl border transition-all duration-500 text-left flex flex-col gap-3 group cursor-pointer relative overflow-hidden ${
                  selectedId === item.id 
                    ? 'bg-brand-accent/10 border-brand-accent shadow-2xl shadow-brand-accent/10' 
                    : 'bg-white/[0.03] border-white/5 hover:border-brand-accent/30 hover:bg-white/[0.08]'
                }`}
              >
                {selectedId === item.id && (
                    <motion.div layoutId="vault-indicator" className="absolute right-0 top-0 w-1 h-full bg-brand-accent" />
                )}
                <div className="flex items-center justify-between">
                  <span className={`text-sm font-bold tracking-tight pr-4 leading-tight ${selectedId === item.id ? 'text-white' : 'text-neutral-400 group-hover:text-neutral-200'}`}>
                    {item.title}
                  </span>
                  <button 
                    onClick={(e) => { e.stopPropagation(); deleteItem(item.id); }}
                    className="p-1.5 bg-red-500/0 hover:bg-red-500/10 hover:text-red-400 text-neutral-800 transition-all rounded-lg opacity-0 group-hover:opacity-100"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className={`w-2 h-2 rounded-full ${item.type === 'pdf' ? 'bg-red-500 shadow-[0_0_8px_rgba(239,68,68,0.5)]' : 'bg-brand-accent shadow-[0_0_8px_rgba(129,140,248,0.5)]'}`} />
                    <span className="text-[8px] text-neutral-500 font-black uppercase tracking-[0.1em] font-mono">
                        {item.type}
                    </span>
                  </div>
                  {item.averageScore !== undefined && (
                    <div className="flex items-center gap-1.5 text-[9px] font-black text-emerald-400">
                      <TrendingUp className="w-3 h-3" />
                      {item.averageScore}%
                    </div>
                  )}
                </div>
                {item.averageScore !== undefined && (
                  <div className="h-1 bg-white/5 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.3)] transition-all duration-1000 ease-[0.16,1,0.3,1]" style={{ width: `${item.averageScore}%` }} />
                  </div>
                )}
              </div>
            ))}
            {filteredItems.length === 0 && (
                <div className="h-full flex flex-col items-center justify-center opacity-30 grayscale py-20">
                   <div className="w-20 h-20 bg-white/5 rounded-full flex items-center justify-center mb-6">
                      <Search className="w-8 h-8" />
                   </div>
                   <p className="font-bold text-sm tracking-widest uppercase">No Intel Found</p>
                </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className={`flex-1 glass-panel border border-brand-border rounded-[2rem] overflow-hidden flex flex-col shadow-2xl transition-all duration-700 ease-[0.16,1,0.3,1] ${selectedId ? 'w-full lg:w-[65%]' : 'w-full lg:w-1/2'}`}>
        <AnimatePresence mode="wait">
          {selectedItem ? (
            <motion.div 
              key={selectedItem.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex-1 flex flex-col"
            >
              {/* Header */}
              <div className="p-6 border-b border-white/5 flex items-center justify-between bg-white/[0.02]">
                <div className="space-y-2">
                  <h2 className="text-xl font-display font-medium text-white tracking-tight leading-tight max-w-xl">{selectedItem.title}</h2>
                  <div className="flex items-center gap-4 text-[8px] font-black text-neutral-500 uppercase tracking-[0.2em] font-mono">
                    <span className="flex items-center gap-2 bg-white/5 px-3 py-1 rounded-lg">
                        <Clock className="w-3 h-3 text-brand-accent/60" />
                        {new Date(selectedItem.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
                
                <div className="flex flex-col items-end gap-3">
                  <div className="flex gap-1.5 flex-wrap justify-end">
                    {[
                      { id: 'summary', icon: BookOpen, label: 'CORE' },
                      { id: 'points', icon: ListRestart, label: 'SYNOPSIS' },
                      { id: 'flashcards', icon: CreditCard, label: 'RECALL' },
                      {id: 'quiz', icon: BrainCircuit, label: 'EXAM'}
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        onClick={() => {
                          setActiveTab(tab.id as any);
                          if (tab.id === 'quiz') {
                            setQuizIdx(0);
                            setQuizScore(0);
                            setQuizFinished(false);
                            setShowQuizResult(false);
                            setSelectedOption(null);
                            setUserAnswers([]);
                            setShowReview(false);
                          }
                        }}
                        className={`flex items-center gap-2 px-4 py-2 rounded-lg text-[8px] font-black tracking-widest transition-all ${
                          activeTab === tab.id ? 'bg-brand-accent text-white shadow-xl shadow-brand-accent/30' : 'text-neutral-500 hover:text-neutral-200 bg-white/5'
                        }`}
                      >
                        <CreativeIcon icon={tab.icon} active={activeTab === tab.id} size="sm" />
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Content Panel */}
              <div className="flex-1 overflow-y-auto p-6 md:p-10 bg-transparent scroll-smooth">
                {!selectedItem.summary ? (
                  <div className="min-h-full flex flex-col items-center justify-center text-center py-10 space-y-6">
                    <div className="w-20 h-20 bg-brand-accent/5 rounded-2xl flex items-center justify-center border border-brand-accent/10 relative group">
                        <div className="absolute inset-0 bg-brand-accent/10 blur-[30px] opacity-0 group-hover:opacity-100 transition-opacity" />
                        <Sparkles className="w-8 h-8 text-brand-accent/60 group-hover:scale-110 group-hover:rotate-12 transition-all duration-500" />
                    </div>
                    <div className="space-y-2 max-w-sm mx-auto">
                      <h3 className="text-xl font-display font-black text-white tracking-tighter uppercase">Initialize</h3>
                      <p className="text-xs text-neutral-500 font-medium leading-relaxed tracking-tight">
                        Deep scan required for synthesis.
                      </p>
                    </div>
                    <button
                      onClick={generateAIAssistance}
                      disabled={loading}
                      className="px-8 py-3 bg-white text-black rounded-xl font-black text-[10px] uppercase tracking-[0.2em] hover:bg-brand-accent hover:text-white transition-all active:scale-95 disabled:opacity-50"
                    >
                      {loading ? 'DECODING...' : 'Initialize Analysis'}
                    </button>
                  </div>
                ) : (
                  <AnimatePresence mode="wait">
                    {activeTab === 'summary' && (
                      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="pb-10 space-y-6">
                        <div className="flex justify-end gap-3">
                           {(!selectedItem.visualData || selectedItem.visualData.nodes.length === 0) ? (
                             <button 
                               onClick={generateFlowchart}
                               disabled={loading}
                               className="flex items-center gap-2 px-4 py-2 bg-brand-accent text-white rounded-xl font-black text-[9px] uppercase tracking-widest hover:scale-105 transition-all shadow-xl shadow-brand-accent/20 disabled:opacity-50"
                             >
                               <Sparkles className="w-3 h-3" />
                               {loading ? 'Synthesizing Map...' : 'Generate Study Map'}
                             </button>
                           ) : (
                             <button 
                               onClick={() => setShowVisualizer(true)}
                               className="flex items-center gap-2 px-4 py-2 bg-brand-accent/10 border border-brand-accent/20 text-brand-accent rounded-xl font-black text-[9px] uppercase tracking-widest hover:bg-brand-accent hover:text-white transition-all shadow-xl shadow-brand-accent/5 group"
                             >
                               <Maximize2 className="w-3 h-3 group-hover:scale-110 transition-transform" />
                               Visualize Synthesis
                             </button>
                           )}
                        </div>
                        <div className="markdown-body p-6 rounded-2xl bg-white/[0.02] border border-white/5 shadow-2xl text-sm">
                          <ReactMarkdown>{selectedItem.summary}</ReactMarkdown>
                        </div>
                      </motion.div>
                    )}

                    {activeTab === 'points' && (
                      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="pb-10">
                        <div className="flex justify-center mb-8">
                           <button 
                             onClick={() => setShowVisualizer(true)}
                             className="flex items-center gap-3 px-8 py-4 bg-brand-accent text-white rounded-2xl font-black text-[10px] uppercase tracking-[0.2em] shadow-2xl shadow-brand-accent/20 hover:scale-105 active:scale-95 transition-all group"
                           >
                             <div className="w-6 h-6 bg-white/20 rounded-lg flex items-center justify-center">
                               <Maximize2 className="w-3 h-3 group-hover:scale-110 transition-transform" />
                             </div>
                             Deploy Study Map
                           </button>
                        </div>
                        <div className="p-6 rounded-2xl bg-white/[0.02] border border-white/5 shadow-2xl text-sm">
                          <div className="prose prose-invert prose-sm max-w-none">
                            <ReactMarkdown
                              components={{
                                li: ({ children, ...props }) => {
                                  const textContent = React.Children.toArray(children).map(child => {
                                    if (typeof child === 'string') return child;
                                    // Handle cases where child might be a b/i/span etc
                                    return (child as any)?.props?.children || '';
                                  }).join('');
                                  
                                  const isMarked = selectedItem.importantPoints?.includes(textContent);
                                  
                                  return (
                                    <li {...props} className="group/item flex items-start gap-3 list-none mb-3">
                                      <button 
                                        onClick={() => toggleImportantPoint(textContent)}
                                        className={`mt-1 flex-shrink-0 w-6 h-6 rounded-lg flex items-center justify-center transition-all ${
                                          isMarked 
                                            ? 'bg-amber-400/20 text-amber-400 border border-amber-400/30' 
                                            : 'bg-white/5 text-neutral-600 border border-white/5 opacity-0 group-hover/item:opacity-100'
                                        }`}
                                      >
                                        <Star className={`w-3 h-3 ${isMarked ? 'fill-current' : ''}`} />
                                      </button>
                                      <span className={`${isMarked ? 'text-amber-100 font-medium' : 'text-neutral-300'}`}>
                                        {children}
                                      </span>
                                    </li>
                                  );
                                },
                                ul: ({ children, ...props }) => <ul {...props} className="p-0 m-0">{children}</ul>,
                                ol: ({ children, ...props }) => <ol {...props} className="p-0 m-0 list-decimal pl-12 mb-6">{children}</ol>,
                                h1: ({ children, ...props }) => <h1 {...props} className="text-white font-black text-xs uppercase tracking-[0.3em] mb-6 mt-8 flex items-center gap-3"><div className="w-1.5 h-1.5 bg-brand-accent rounded-full" />{children}</h1>,
                                h2: ({ children, ...props }) => <h2 {...props} className="text-white/80 font-bold text-[11px] uppercase tracking-widest mb-4 mt-6">{children}</h2>,
                                p: ({ children, ...props }) => <p {...props} className="mb-4 text-neutral-400 leading-relaxed">{children}</p>,
                              }}
                            >
                              {selectedItem.points || "No synthesis data found."}
                            </ReactMarkdown>
                          </div>
                        </div>
                      </motion.div>
                    )}

                    {activeTab === 'flashcards' && (
                      <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="grid sm:grid-cols-2 gap-4 pb-10">
                        {selectedItem.flashcards?.map((card, i) => (
                           <div 
                           key={i}
                           className="group h-48 relative [perspective:1000px] cursor-pointer"
                           onClick={() => setFlippedId(flippedId === i ? null : i)}
                         >
                           <div className={`relative w-full h-full text-center transition-all duration-700 [transform-style:preserve-3d] ${flippedId === i ? '[transform:rotateY(180deg)]' : ''}`}>
                             <div className="absolute inset-0 [backface-visibility:hidden] glass-panel border border-white/10 rounded-2xl p-6 flex flex-col items-center justify-center gap-4 group-hover:border-brand-accent/30 transition-all">
                               <p className="text-white text-base font-display font-medium leading-tight">{card.front}</p>
                             </div>
                             <div className="absolute inset-0 [backface-visibility:hidden] [transform:rotateY(180deg)] bg-brand-accent rounded-2xl p-6 flex flex-col items-center justify-center shadow-[0_10px_30px_rgba(129,140,248,0.2)]">
                               <p className="text-white text-sm font-medium leading-relaxed font-display">{card.back}</p>
                             </div>
                           </div>
                         </div>
                        ))}
                      </motion.div>
                    )}

                    {activeTab === 'quiz' && (
                      <div className="max-w-xl mx-auto pb-10">
                        {!quizFinished ? (
                          <div className="space-y-6">
                             <div className="flex items-center justify-between text-[8px] font-black text-neutral-500 uppercase tracking-[0.2em] font-mono italic">
                                <span>{quizIdx + 1} / {selectedItem.quiz?.length}</span>
                                <div className="flex items-center gap-4">
                                  <span className="text-brand-accent">Score: {quizScore}</span>
                                  <button 
                                    onClick={terminateQuiz}
                                    className="text-red-400 hover:text-red-300 transition-colors"
                                  >
                                    Terminate
                                  </button>
                                </div>
                             </div>
                             
                             <motion.div key={quizIdx} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
                                <h3 className="text-xl font-display font-medium text-white tracking-tight leading-tight">
                                    {selectedItem.quiz?.[quizIdx].question}
                                </h3>
                                <div className="grid gap-3">
                                    {selectedItem.quiz?.[quizIdx].options.map((opt: string, i: number) => {
                                        const isCorrect = opt === selectedItem.quiz?.[quizIdx].correctAnswer;
                                        const isSelected = opt === selectedOption;
                                        let btnClass = "w-full text-left p-4 rounded-xl border transition-all duration-300 flex items-center justify-between shadow-xl relative overflow-hidden group ";
                                        if (!showQuizResult) {
                                            btnClass += isSelected 
                                              ? "border-brand-accent bg-brand-accent/10" 
                                              : "border-white/5 bg-white/5 hover:border-white/20";
                                        } else {
                                            if (isCorrect) btnClass += "border-emerald-500/50 bg-emerald-500/10";
                                            else if (isSelected) btnClass += "border-red-500/50 bg-red-500/10";
                                            else btnClass += "border-white/5 opacity-40";
                                        }
                                        return (
                                            <button key={i} onClick={() => handleQuizAnswer(opt)} disabled={showQuizResult} className={btnClass}>
                                                <span className="text-xs font-medium tracking-tight pr-4">{opt}</span>
                                                {showQuizResult && isCorrect && <CheckCircle2 className="w-4 h-4 text-emerald-500" />}
                                                {showQuizResult && isSelected && !isCorrect && <XCircle className="w-4 h-4 text-red-500" />}
                                            </button>
                                        );
                                    })}
                                </div>
                                {showQuizResult && (
                                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
                                        <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-2">
                                          <p className="text-[10px] font-black text-brand-accent uppercase tracking-widest">Mastery Explanation</p>
                                          <p className="text-xs text-neutral-400 leading-relaxed italic">
                                            {selectedItem.quiz?.[quizIdx].explanation}
                                          </p>
                                        </div>
                                        <button onClick={nextQuizStep} className="w-full py-4 bg-white text-black rounded-xl font-black uppercase tracking-[0.2em] text-[8px] flex items-center justify-center gap-2 hover:bg-brand-accent hover:text-white transition-all active:scale-95 group">
                                            <span>Next Step</span>
                                            <ChevronRight className="w-4 h-4" />
                                        </button>
                                    </motion.div>
                                )}
                             </motion.div>
                          </div>
                        ) : (
                          <div className="space-y-8">
                            {!showReview ? (
                              <div className="text-center py-10 space-y-6">
                                <h3 className="text-2xl font-display font-black text-white uppercase tracking-widest">KNOWLEDGE MASTERY</h3>
                                <div className="text-6xl font-display font-black text-white tracking-tighter leading-none">{Math.round((quizScore / (selectedItem.quiz?.length || 1)) * 100)}%</div>
                                <div className="flex flex-col gap-3 max-w-xs mx-auto">
                                  <button 
                                    onClick={() => setShowReview(true)}
                                    className="w-full py-4 bg-brand-accent text-white rounded-xl font-black text-[9px] uppercase tracking-[0.2em] shadow-2xl shadow-brand-accent/20 hover:scale-105 transition-all active:scale-95"
                                  >
                                    Review Insights
                                  </button>
                                  <button 
                                    onClick={() => { setQuizFinished(false); setQuizIdx(0); setQuizScore(0); setShowQuizResult(false); setUserAnswers([]); setShowReview(false); }} 
                                    className="w-full py-4 bg-white/5 border border-white/10 text-white rounded-xl font-black text-[9px] uppercase tracking-[0.2em] hover:bg-white/10 transition-all"
                                  >
                                    Reset Module
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4">
                                <div className="flex items-center justify-between border-b border-white/5 pb-4">
                                  <h3 className="text-sm font-black text-white uppercase tracking-widest">Synthesis Review</h3>
                                  <button 
                                    onClick={() => setShowReview(false)}
                                    className="text-[10px] font-black text-neutral-500 hover:text-white uppercase tracking-widest"
                                  >
                                    Back to stats
                                  </button>
                                </div>
                                <div className="space-y-12">
                                  {selectedItem.quiz?.map((q, i) => {
                                    const userAnswer = userAnswers[i];
                                    const isCorrect = userAnswer === q.correctAnswer;
                                    const isAttempted = userAnswer !== undefined && userAnswer !== null;

                                    return (
                                      <div key={i} className="space-y-4">
                                        <div className="flex items-start gap-4">
                                          <div className={`w-8 h-8 rounded-lg flex-shrink-0 flex items-center justify-center font-black text-xs ${isAttempted ? (isCorrect ? 'bg-emerald-500/20 text-emerald-500' : 'bg-red-500/20 text-red-500') : 'bg-white/5 text-neutral-600'}`}>
                                            {i + 1}
                                          </div>
                                          <p className="text-white text-sm font-medium leading-snug">{q.question}</p>
                                        </div>
                                        
                                        <div className="grid gap-2 pl-12">
                                          {q.options.map((opt, optIdx) => (
                                            <div 
                                              key={optIdx}
                                              className={`p-3 rounded-lg text-[11px] border flex items-center justify-between ${
                                                opt === q.correctAnswer 
                                                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' 
                                                  : opt === userAnswer
                                                    ? 'bg-red-500/10 border-red-500/30 text-red-300'
                                                    : 'bg-white/[0.02] border-white/5 text-neutral-500'
                                              }`}
                                            >
                                              {opt}
                                              {opt === q.correctAnswer && <CheckCircle2 className="w-3.5 h-3.5" />}
                                              {opt === userAnswer && opt !== q.correctAnswer && <XCircle className="w-3.5 h-3.5" />}
                                            </div>
                                          ))}
                                        </div>

                                        <div className="pl-12 pt-2">
                                          <div className="p-4 rounded-xl bg-white/[0.03] border border-white/5 space-y-2">
                                            <p className="text-[9px] font-black text-brand-accent uppercase tracking-widest">Logic Insight</p>
                                            <p className="text-[11px] text-neutral-400 leading-relaxed italic">
                                              {q.explanation}
                                            </p>
                                          </div>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                                <button 
                                  onClick={() => { setQuizFinished(false); setQuizIdx(0); setQuizScore(0); setShowQuizResult(false); setUserAnswers([]); setShowReview(false); }} 
                                  className="w-full py-4 bg-white text-black rounded-xl font-black uppercase tracking-[0.2em] text-[9px] hover:bg-brand-accent hover:text-white transition-all active:scale-95"
                                >
                                  Restart Module
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </AnimatePresence>
                )}
              </div>
            </motion.div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center p-8 space-y-6 group">
              <div className="w-20 h-20 bg-brand-accent/5 rounded-2xl flex items-center justify-center border border-brand-accent/10">
                  <Layers className="w-8 h-8 text-brand-accent/40" />
              </div>
              <p className="text-xs text-neutral-500 leading-relaxed font-medium tracking-tight">Select a core to initiate synthesis.</p>
            </div>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence>
        {showVisualizer && selectedItem?.visualData && (
          <VaultVisualizer 
            data={selectedItem.visualData}
            title={selectedItem.title}
            onClose={() => setShowVisualizer(false)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
