import React, { useState, useEffect, useRef } from 'react';
import { 
  collection, 
  addDoc, 
  query, 
  where, 
  getDocs, 
  orderBy, 
  onSnapshot, 
  serverTimestamp,
  doc,
  getDoc,
  limit
} from 'firebase/firestore';
import { db, auth } from '../lib/firebase';
import { ai, MODELS } from '../lib/gemini';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Users, 
  MessageSquare, 
  Sparkles, 
  Plus, 
  LogIn, 
  Send, 
  Share2, 
  BrainCircuit, 
  ChevronRight,
  TrendingUp,
  X,
  User as UserIcon,
  Clock,
  ArrowRight
} from 'lucide-react';
import CreativeIcon from './CreativeIcon';
import { VaultItem } from '../types';

interface Room {
  id: string;
  name: string;
  description?: string;
  roomCode: string;
  createdBy: string;
}

interface Message {
  id: string;
  userId: string;
  userName: string;
  text: string;
  type: 'text' | 'ai_request' | 'ai_response' | 'quiz_share';
  data?: any;
  createdAt: any;
}

const StudyRoom: React.FC = () => {
  const [currentRoom, setCurrentRoom] = useState<Room | null>(null);
  const [lobbyView, setLobbyView] = useState<'selection' | 'create' | 'join'>('selection');
  const [roomName, setRoomName] = useState('');
  const [roomCode, setRoomCode] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [messageInput, setMessageInput] = useState('');
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [showVaultPicker, setShowVaultPicker] = useState(false);
  const [vaultItems, setVaultItems] = useState<VaultItem[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (currentRoom) {
      const q = query(
        collection(db, `rooms/${currentRoom.id}/messages`),
        orderBy('createdAt', 'asc'),
        limit(50)
      );
      
      const unsubscribe = onSnapshot(q, (snapshot) => {
        const newMessages = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        } as Message));
        setMessages(newMessages);
        
        // Scroll to bottom
        setTimeout(() => {
          if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
          }
        }, 100);
      });

      return () => unsubscribe();
    }
  }, [currentRoom]);

  const createRoom = async () => {
    if (!roomName || !auth.currentUser) return;
    const code = Math.random().toString(36).substring(2, 8).toUpperCase();
    try {
      const docRef = await addDoc(collection(db, 'rooms'), {
        name: roomName,
        roomCode: code,
        createdBy: auth.currentUser.uid,
        createdAt: new Date().toISOString()
      });
      setCurrentRoom({ 
        id: docRef.id, 
        name: roomName, 
        roomCode: code, 
        createdBy: auth.currentUser.uid 
      });
    } catch (err) {
      console.error("Room creation failed:", err);
    }
  };

  const joinRoom = async () => {
    if (!roomCode) return;
    try {
      const q = query(collection(db, 'rooms'), where('roomCode', '==', roomCode.toUpperCase()));
      const snap = await getDocs(q);
      if (!snap.empty) {
        const roomDoc = snap.docs[0];
        setCurrentRoom({ id: roomDoc.id, ...roomDoc.data() } as Room);
      } else {
        alert("Room not found. Check the code.");
      }
    } catch (err) {
      console.error("Join failed:", err);
    }
  };

  const sendMessage = async (type: 'text' | 'ai_request' | 'quiz_share' = 'text', customData?: any) => {
    if ((!messageInput.trim() && type === 'text') || !currentRoom || !auth.currentUser) return;

    const msgText = messageInput.trim();
    setMessageInput('');

    try {
      const msgData = {
        userId: auth.currentUser.uid,
        userName: auth.currentUser.displayName || auth.currentUser.email?.split('@')[0] || 'Scholar',
        text: msgText,
        type,
        data: customData || null,
        createdAt: serverTimestamp()
      };

      await addDoc(collection(db, `rooms/${currentRoom.id}/messages`), msgData);

      if (type === 'ai_request') {
        processAiResponse(msgText);
      }
    } catch (err) {
      console.error("Send failed:", err);
    }
  };

  const processAiResponse = async (queryText: string) => {
    setIsAiLoading(true);
    try {
      const model = ai.getGenerativeModel({ 
        model: MODELS.flash,
        systemInstruction: "You are an AI Study Assistant for a group study room. Answer questions concisely and encourage group discussion. Use markdown."
      });
      const result = await model.generateContent(queryText);
      const aiResponse = result.response.text();

      if (currentRoom && auth.currentUser) {
        await addDoc(collection(db, `rooms/${currentRoom.id}/messages`), {
          userId: 'ai-bot',
          userName: 'Study Assistant',
          text: aiResponse,
          type: 'ai_response',
          createdAt: serverTimestamp()
        });
      }
    } catch (err) {
      console.error("AI Response failed:", err);
    } finally {
      setIsAiLoading(false);
    }
  };

  const shareQuiz = async (item: VaultItem) => {
    if (!item.quiz || item.quiz.length === 0) return;
    await sendMessage('quiz_share', {
      quizTitle: item.title,
      quiz: item.quiz
    });
    setShowVaultPicker(false);
  };

  const fetchVault = async () => {
    if (!auth.currentUser) return;
    const q = query(collection(db, `users/${auth.currentUser.uid}/vault`));
    const snap = await getDocs(q);
    setVaultItems(snap.docs.map(doc => ({ id: doc.id, ...doc.data() } as VaultItem)));
    setShowVaultPicker(true);
  };

  if (!currentRoom) {
    return (
      <div className="max-w-4xl mx-auto py-12 animate-in fade-in duration-700">
        <div className="text-center space-y-4 mb-16">
          <div className="flex justify-center">
             <CreativeIcon icon={Users} active size="lg" />
          </div>
          <h1 className="text-4xl font-display font-medium text-white tracking-tighter">AI Study Rooms</h1>
          <p className="text-neutral-500 max-w-lg mx-auto">Collaboration is the catalyst for mastery. Create a synchronized space to learn, quiz, and conquer together.</p>
        </div>

        <div className="grid md:grid-cols-2 gap-8">
           {/* Create Card */}
           <motion.div 
             whileHover={{ y: -5 }}
             className="glass-panel p-10 border border-white/10 rounded-[3rem] group cursor-pointer"
             onClick={() => setLobbyView('create')}
           >
             <div className="flex flex-col h-full items-center text-center space-y-6">
                <div className="w-16 h-16 bg-brand-accent/20 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform">
                   <Plus className="w-8 h-8 text-brand-accent" />
                </div>
                <div className="space-y-2">
                   <h3 className="text-xl font-bold text-white uppercase tracking-tight">Initialize Room</h3>
                   <p className="text-xs text-neutral-600 font-medium italic">Create a new neural cluster for your peers.</p>
                </div>
                {lobbyView === 'create' && (
                  <div className="w-full space-y-4 animate-in slide-in-from-bottom-4">
                     <input 
                       type="text" 
                       placeholder="Enter Room Name..." 
                       value={roomName}
                       onChange={e => setRoomName(e.target.value)}
                       className="w-full bg-white/5 border border-white/10 p-4 rounded-xl text-white text-sm focus:border-brand-accent outline-none"
                     />
                     <button 
                       onClick={(e) => { e.stopPropagation(); createRoom(); }}
                       className="w-full py-4 bg-brand-accent text-white font-black uppercase tracking-widest text-[10px] rounded-xl shadow-2xl shadow-brand-accent/20"
                     >
                       Deploy Cluster
                     </button>
                  </div>
                )}
             </div>
           </motion.div>

           {/* Join Card */}
           <motion.div 
             whileHover={{ y: -5 }}
             className="glass-panel p-10 border border-white/10 rounded-[3rem] group cursor-pointer"
             onClick={() => setLobbyView('join')}
           >
             <div className="flex flex-col h-full items-center text-center space-y-6">
                <div className="w-16 h-16 bg-white/5 rounded-2xl flex items-center justify-center group-hover:scale-110 transition-transform">
                   <LogIn className="w-8 h-8 text-neutral-400 group-hover:text-white transition-colors" />
                </div>
                <div className="space-y-2">
                   <h3 className="text-xl font-bold text-white uppercase tracking-tight">Synchronize</h3>
                   <p className="text-xs text-neutral-600 font-medium italic">Join an existing room via access code.</p>
                </div>
                {lobbyView === 'join' && (
                  <div className="w-full space-y-4 animate-in slide-in-from-bottom-4">
                     <input 
                       type="text" 
                       placeholder="Room Code (e.g. 8A2F1B)..." 
                       value={roomCode}
                       onChange={e => setRoomCode(e.target.value)}
                       className="w-full bg-white/5 border border-white/10 p-4 rounded-xl text-white text-sm focus:border-brand-accent outline-none"
                     />
                     <button 
                       onClick={(e) => { e.stopPropagation(); joinRoom(); }}
                       className="w-full py-4 bg-white text-black font-black uppercase tracking-widest text-[10px] rounded-xl hover:bg-brand-accent hover:text-white transition-all shadow-xl"
                     >
                       Enter Room
                     </button>
                  </div>
                )}
             </div>
           </motion.div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-[calc(100vh-160px)] flex flex-col glass-panel border border-white/10 rounded-[2.5rem] overflow-hidden animate-in zoom-in-95 duration-500">
      {/* Room Header */}
      <div className="p-6 border-b border-white/5 flex items-center justify-between bg-white/[0.02]">
        <div className="flex items-center gap-4">
           <div className="w-10 h-10 bg-brand-accent/20 rounded-xl flex items-center justify-center">
              <Users className="w-5 h-5 text-brand-accent" />
           </div>
           <div>
              <h2 className="text-white font-bold tracking-tight">{currentRoom.name}</h2>
              <div className="flex items-center gap-2">
                 <span className="text-[10px] font-black text-neutral-500 uppercase tracking-widest">Code:</span>
                 <span className="text-[10px] font-mono font-black text-brand-accent bg-brand-accent/10 px-2 py-0.5 rounded uppercase">{currentRoom.roomCode}</span>
              </div>
           </div>
        </div>
        <button 
          onClick={() => setCurrentRoom(null)}
          className="p-3 text-neutral-500 hover:text-white hover:bg-white/5 rounded-xl transition-all"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Messages */}
      <div 
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-8 space-y-6 bg-[radial-gradient(circle_at_top_right,rgba(129,140,248,0.05),transparent)]"
      >
        <div className="text-center py-4">
           <span className="text-[8px] font-black text-neutral-700 uppercase tracking-[0.5em] font-mono">Secure Room Connection Established</span>
        </div>

        {messages.map((msg, i) => {
          const isUser = msg.userId === auth.currentUser?.uid;
          const isAi = msg.type === 'ai_response';
          const isQuiz = msg.type === 'quiz_share';

          return (
            <motion.div 
              key={msg.id}
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
            >
              <div className={`max-w-[80%] space-y-1 ${isUser ? 'items-end' : 'items-start'}`}>
                <div className="flex items-center gap-2 mb-1 px-2">
                   <span className={`text-[10px] font-black uppercase tracking-tighter ${isAi ? 'text-brand-accent' : 'text-neutral-500'}`}>
                      {msg.userName}
                   </span>
                   <Clock className="w-2.5 h-2.5 text-neutral-700" />
                </div>
                
                <div className={`p-4 rounded-2xl relative ${
                  isUser ? 'bg-brand-accent text-white rounded-tr-none shadow-xl shadow-brand-accent/20' : 
                  isAi ? 'bg-brand-accent/5 border border-brand-accent/20 text-brand-accent font-medium italic rounded-tl-none' :
                  'bg-white/5 border border-white/5 text-neutral-200 rounded-tl-none'
                }`}>
                  {isQuiz ? (
                    <div className="space-y-4">
                       <div className="flex items-center gap-3">
                          <BrainCircuit className="w-5 h-5" />
                          <span className="text-sm font-bold uppercase tracking-tight">Shared Quiz: {msg.data.quizTitle}</span>
                       </div>
                       <button className="w-full py-2 bg-white text-black rounded-lg text-[10px] font-black uppercase tracking-widest hover:scale-105 transition-all">
                          Start Group Quiz
                       </button>
                    </div>
                  ) : (
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                  )}
                </div>
              </div>
            </motion.div>
          );
        })}
        {isAiLoading && (
          <div className="flex justify-start">
             <div className="bg-brand-accent/5 p-4 rounded-2xl border border-brand-accent/20 flex items-center gap-3">
                <div className="w-2 h-2 bg-brand-accent rounded-full animate-bounce" />
                <div className="w-2 h-2 bg-brand-accent rounded-full animate-bounce [animation-delay:-0.15s]" />
                <div className="w-2 h-2 bg-brand-accent rounded-full animate-bounce [animation-delay:-0.3s]" />
                <span className="text-[10px] font-black text-brand-accent uppercase tracking-widest ml-1">Assistant Processing...</span>
             </div>
          </div>
        )}
      </div>

      {/* Input Area */}
      <div className="p-6 bg-white/[0.03] border-t border-white/5">
        <div className="flex items-center gap-4">
           {/* Actions */}
           <div className="flex gap-2">
              <button 
                title="Ask AI"
                onClick={() => sendMessage('ai_request')}
                className="w-10 h-10 bg-brand-accent/10 hover:bg-brand-accent/20 text-brand-accent rounded-xl flex items-center justify-center transition-all group"
              >
                <Sparkles className="w-4 h-4 group-hover:scale-110 transition-transform" />
              </button>
              <button 
                title="Share Quiz"
                onClick={fetchVault}
                className="w-10 h-10 bg-white/5 hover:bg-white/10 text-neutral-400 rounded-xl flex items-center justify-center transition-all group"
              >
                <BrainCircuit className="w-4 h-4 group-hover:scale-110 transition-transform" />
              </button>
           </div>

           {/* Input */}
           <div className="flex-1 relative">
              <input 
                type="text" 
                placeholder="Synchronize thoughts with the group..." 
                value={messageInput}
                onChange={e => setMessageInput(e.target.value)}
                onKeyPress={e => e.key === 'Enter' && sendMessage()}
                className="w-full bg-white/5 border border-white/10 rounded-2xl p-4 pr-12 text-sm text-white focus:outline-none focus:border-brand-accent/50 transition-all"
              />
              <button 
                onClick={() => sendMessage()}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-brand-accent hover:text-white transition-colors"
              >
                <Send className="w-4 h-4" />
              </button>
           </div>
        </div>
      </div>

      {/* Vault Picker Modal */}
      <AnimatePresence>
        {showVaultPicker && (
          <motion.div 
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-md flex items-center justify-center p-8"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }}
              className="bg-neutral-900 border border-white/10 rounded-[3rem] w-full max-w-xl overflow-hidden flex flex-col max-h-[80vh]"
            >
              <div className="p-8 border-b border-white/5 flex items-center justify-between">
                 <div className="space-y-1">
                    <h2 className="text-xl font-bold text-white tracking-tight">Select Quiz to Share</h2>
                    <p className="text-[10px] text-neutral-500 font-mono uppercase tracking-widest">From your neural vault</p>
                 </div>
                 <button onClick={() => setShowVaultPicker(false)} className="p-2 text-neutral-500 hover:text-white"><X /></button>
              </div>
              <div className="flex-1 overflow-y-auto p-8 space-y-4">
                 {vaultItems.filter(i => i.quiz && i.quiz.length > 0).map(item => (
                   <div 
                     key={item.id}
                     onClick={() => shareQuiz(item)}
                     className="p-6 bg-white/5 border border-white/10 rounded-[1.5rem] flex items-center justify-between cursor-pointer group hover:border-brand-accent transition-all"
                   >
                     <div className="flex items-center gap-4">
                        <div className="w-10 h-10 bg-brand-accent/10 rounded-lg flex items-center justify-center">
                           <BrainCircuit className="w-5 h-5 text-brand-accent" />
                        </div>
                        <span className="text-sm font-bold text-white">{item.title}</span>
                     </div>
                     <ArrowRight className="w-4 h-4 text-neutral-700 group-hover:text-brand-accent group-hover:translate-x-1 transition-all" />
                   </div>
                 ))}
                 {vaultItems.filter(i => i.quiz && i.quiz.length > 0).length === 0 && (
                   <div className="text-center py-20 text-neutral-600 font-black text-[10px] uppercase tracking-widest">No quizes found in vault items</div>
                 )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default StudyRoom;
