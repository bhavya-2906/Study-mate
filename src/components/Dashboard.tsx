import { useState, useEffect, useRef } from 'react';
import { 
  collection, 
  query, 
  onSnapshot, 
  addDoc, 
  doc,
  where
} from 'firebase/firestore';
import { 
  Plus,
  MessageSquare,
  FileUp,
  Link as LinkIcon,
  BookOpen,
  Layers
} from 'lucide-react';
import { db, auth } from '../lib/firebase';
import { ai, MODELS } from '../lib/gemini';
import { UserProfile, SubjectProgress } from '../types';
import { motion } from 'motion/react';
import * as pdfjs from 'pdfjs-dist';

// pdfjs setup
pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjs.version}/build/pdf.worker.min.mjs`;

import Logo from './Logo';
import CreativeIcon from './CreativeIcon';

interface DashboardProps {
  profile: UserProfile | null;
  onNavigate: (view: string) => void;
}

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

export default function Dashboard({ profile, onNavigate }: DashboardProps) {
  const [progress, setProgress] = useState<SubjectProgress[]>([]);
  const [uploading, setUploading] = useState(false);
  const [extractionStatus, setExtractionStatus] = useState<string>('');
  const [pastedLink, setPastedLink] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!auth.currentUser) return;

    const q = query(
      collection(db, `users/${auth.currentUser.uid}/subjectProgress`)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as SubjectProgress));
      setProgress(data);
    }, (error) => {
      handleFirestoreError(error, OperationType.GET, `users/${auth.currentUser?.uid}/subjectProgress`);
    });

    return () => unsubscribe();
  }, []);

  const extractTextFromPDF = async (file: File) => {
    try {
      setExtractionStatus('Initializing PDF engine...');
      const arrayBuffer = await file.arrayBuffer();
      const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise;
      let text = '';
      
      for (let i = 1; i <= pdf.numPages; i++) {
        setExtractionStatus(`Extracting page ${i} of ${pdf.numPages}...`);
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        text += content.items.map((item: any) => item.str).join(' ') + '\n';
      }
      
      setExtractionStatus('Finalizing extraction...');
      return text;
    } catch (error) {
      console.error("PDF Extraction Error:", error);
      throw new Error('This PDF file appears to be corrupted or its text is not readable. Please try another file.');
    }
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !auth.currentUser) return;

    setUploading(true);
    setExtractionStatus('Starting upload...');
    
    try {
      let content = '';
      if (file.type === 'application/pdf') {
        content = await extractTextFromPDF(file);
      } else {
        content = await file.text();
      }

      if (!content.trim()) {
        throw new Error('No text could be extracted from this file. It might be empty or image-based.');
      }
      
      // Store in Vault
      const vaultPath = `users/${auth.currentUser.uid}/vault`;
      await addDoc(collection(db, vaultPath), {
        title: file.name,
        content,
        type: file.type === 'application/pdf' ? 'pdf' : 'file',
        createdAt: new Date().toISOString(),
        userId: auth.currentUser.uid
      });

      setExtractionStatus('Success! Navigating to vault...');
      setTimeout(() => {
        onNavigate('vault');
      }, 800);

    } catch (error) {
      console.error("Upload failed:", error);
      alert(error instanceof Error ? error.message : 'Failed to upload file.');
    } finally {
      setUploading(false);
      setExtractionStatus('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleLinkPaste = async () => {
    if (!pastedLink.trim() || !auth.currentUser) return;
    setUploading(true);
    setExtractionStatus('Saving link...');
    const vaultPath = `users/${auth.currentUser.uid}/vault`;
    try {
      await addDoc(collection(db, vaultPath), {
        title: pastedLink.split('/').pop() || 'Linked Resource',
        content: pastedLink,
        type: 'link',
        createdAt: new Date().toISOString(),
        userId: auth.currentUser.uid
      });
      setPastedLink('');
      setExtractionStatus('Success! Navigating to vault...');
      setTimeout(() => {
        onNavigate('vault');
      }, 800);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, vaultPath);
    } finally {
      setUploading(false);
      setExtractionStatus('');
    }
  };

  return (
    <div className="space-y-10 py-6">
      {/* Greeting */}
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="space-y-2">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
             <Logo size="sm" />
             <span className="text-[7px] font-black text-brand-accent uppercase tracking-[0.3em] font-mono">Study Mate Online</span>
          </div>
          <h1 className="text-2xl font-display font-medium text-white tracking-tighter leading-tight max-w-2xl">
            Ready to dive in, <span className="text-brand-accent font-black tracking-tight uppercase">{profile?.displayName?.split(' ')[0] || 'Explorer'}</span>
          </h1>
          <p className="text-xs text-neutral-500 font-medium tracking-tight leading-relaxed max-w-xl">
             Vault Status: {progress.length} study units ready.
          </p>
        </div>

        {/* Learning Progress / Subject Scores */}
        {progress.length > 0 && (
          <div className="flex flex-wrap gap-4 pt-2">
            {progress.map((s) => (
              <div key={s.id} className="glass-panel border border-white/5 px-4 py-2 rounded-xl flex items-center gap-3 shadow-xl relative group cursor-default">
                <div className="absolute inset-0 bg-brand-accent/5 opacity-0 group-hover:opacity-100 transition-opacity" />
                <div className={`w-2 h-2 rounded-full shadow-[0_0_8px_rgba(255,255,255,0.2)] ${s.score >= 80 ? 'bg-emerald-400' : s.score >= 50 ? 'bg-brand-accent' : 'bg-red-400'}`} />
                <div className="flex flex-col">
                  <span className="text-[8px] font-black text-neutral-500 uppercase tracking-widest font-mono">{s.subjectName}</span>
                  <span className="text-sm font-bold text-white font-display leading-none">{s.score}%</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </motion.div>

      <div className="grid lg:grid-cols-2 gap-4">
        {/* Upload Notes Card */}
        <motion.section 
          initial={{ opacity: 0, x: -20 }} 
          animate={{ opacity: 1, x: 0 }}
          className="glass-panel border border-white/10 rounded-xl p-4 shadow-2xl relative overflow-hidden group transition-all duration-700 hover:border-brand-accent/30"
        >
          <div className="absolute top-0 right-0 w-32 h-32 bg-brand-accent/10 blur-[40px] rounded-full translate-x-1/2 -translate-y-1/2 group-hover:bg-brand-accent/20 transition-all duration-700" />
          <div className="relative z-10 space-y-4">
            <div className="flex items-center gap-4">
              <CreativeIcon icon={FileUp} active size="md" />
              <div>
                <h2 className="text-sm font-display font-black text-white tracking-tight">KNOWLEDGE UPLOAD</h2>
              </div>
            </div>
            <p className="text-[10px] text-neutral-500 font-medium leading-relaxed tracking-tight">
                Upload your files for analysis.
            </p>
            <div className="flex flex-col gap-3">
                <input 
                    type="file" 
                    className="hidden" 
                    ref={fileInputRef} 
                    accept=".pdf,.txt" 
                    onChange={handleFileUpload}
                />
                <button 
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploading}
                    className="w-full bg-white/[0.02] border border-dashed border-white/10 rounded-xl hover:border-brand-accent/30 hover:bg-white/[0.05] transition-all duration-500 flex flex-col items-center justify-center py-4 gap-2 group/upload relative overflow-hidden active:scale-95 shadow-xl"
                >
                    {uploading ? (
                      <div className="flex flex-col items-center gap-4">
                        <div className="p-3 bg-brand-accent rounded-full shadow-2xl shadow-brand-accent/30">
                           <div className="w-6 h-6 border-[3px] border-white/30 border-t-white rounded-full animate-spin" />
                        </div>
                        <div className="space-y-1 text-center">
                          <p className="text-[10px] font-black text-white uppercase tracking-[0.4em] animate-pulse">ANALYZING</p>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="w-14 h-14 bg-white/5 rounded-2xl flex items-center justify-center text-neutral-500 group-hover/upload:text-brand-accent group-hover/upload:scale-110 group-hover/upload:bg-brand-accent/10 transition-all duration-500">
                            <BookOpen className="w-7 h-7" />
                        </div>
                        <div className="text-center">
                           <span className="text-[10px] font-black text-neutral-500 group-hover/upload:text-white uppercase tracking-[0.3em]">Choose Document</span>
                        </div>
                      </>
                    )}
                </button>
            </div>
          </div>
        </motion.section>

        {/* Paste Link Section */}
        <motion.section 
          initial={{ opacity: 0, scale: 0.98 }} 
          animate={{ opacity: 1, scale: 1 }}
          className="glass-panel border border-white/10 rounded-[2rem] p-6 shadow-2xl relative overflow-hidden flex flex-col justify-between hover:border-brand-accent/30 transition-all duration-700"
        >
            <div className="relative z-10 space-y-6">
                <div className="flex items-center gap-4">
                    <CreativeIcon icon={LinkIcon} active size="md" />
                    <div>
                        <h2 className="text-lg font-display font-medium text-white tracking-tight">Synthesis</h2>
                        <p className="text-[8px] font-black text-brand-accent uppercase tracking-[0.3em] font-mono">Knowledge Bridge</p>
                    </div>
                </div>
                <p className="text-xs text-neutral-500 font-medium tracking-tight leading-relaxed">
                    Index resources from the web.
                </p>
                <div className="flex gap-2">
                    <input 
                        type="text" 
                        value={pastedLink}
                        onChange={(e) => setPastedLink(e.target.value)}
                        placeholder="https://intel.repo"
                        className="flex-1 bg-white/5 border border-white/5 rounded-lg px-4 py-3 text-xs text-white focus:ring-2 focus:ring-brand-accent/50 outline-none transition-all placeholder:text-neutral-800 font-medium"
                    />
                    <button 
                        onClick={handleLinkPaste}
                        disabled={uploading || !pastedLink.trim()}
                        className="w-10 bg-white text-black rounded-lg font-bold hover:bg-brand-accent hover:text-white hover:shadow-2xl transition-all disabled:opacity-20 active:scale-95 flex items-center justify-center"
                    >
                        <Plus className="w-5 h-5" />
                    </button>
                </div>
            </div>
        </motion.section>
      </div>
    </div>
  );
}
