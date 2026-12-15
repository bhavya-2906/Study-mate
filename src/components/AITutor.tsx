import { useState, useRef, useEffect } from 'react';
import { 
  Send, 
  Sparkles, 
  User, 
  Bot,
  BrainCircuit,
  RotateCcw,
  Camera,
  Image as ImageIcon,
  Mic,
  X,
  FlipHorizontal
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { motion, AnimatePresence } from 'motion/react';
import { ai, MODELS } from '../lib/gemini';
import { Message } from '../types';
import Webcam from 'react-webcam';
import CreativeIcon from './CreativeIcon';

interface AITutorProps {
  initialContext?: string | null;
  onClearContext?: () => void;
}

export default function AITutor({ initialContext, onClearContext }: AITutorProps) {
  const [messages, setMessages] = useState<Message[]>([
    { role: 'model', text: "Hello! I'm your SmartStudy AI Tutor. I have knowledge across all subjects. What are we studying today? You can also upload or take a photo of a question or a topic you're struggling with!" }
  ]);
  const [vaultContext, setVaultContext] = useState<string | null>(null);

  useEffect(() => {
    if (initialContext) {
      setVaultContext(initialContext);
      setMessages(prev => [
        ...prev,
        { role: 'user', text: "I'm sending this study material from my vault for us to discuss. Please analyze it and let me know you're ready." },
        { role: 'model', text: `I've received your material. I've categorized it and scanned every section. I'm ready to help you master this topic. What would you like to dive into first?` }
      ]);
      // Once handled, we should clear it from the app state
      if (onClearContext) onClearContext();
    }
  }, [initialContext]);

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [showCamera, setShowCamera] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const webcamRef = useRef<Webcam>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [isListening, setIsListening] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = false;
      recognitionRef.current.lang = 'en-US';

      recognitionRef.current.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setInput(prev => prev + (prev ? ' ' : '') + transcript);
        setIsListening(false);
        setSpeechError(null);
      };

      recognitionRef.current.onerror = (event: any) => {
        console.error('Speech recognition error:', event.error);
        if (event.error === 'network') {
          setSpeechError("Network link unstable. Please try again.");
        } else if (event.error === 'not-allowed') {
          setSpeechError("Microphone access denied (check permissions).");
        } else if (event.error === 'no-speech') {
          setSpeechError("Silence detected. Transmit aborted.");
        } else {
          setSpeechError(`Signal interference: ${event.error}`);
        }
        setIsListening(false);
        setTimeout(() => setSpeechError(null), 3000);
      };

      recognitionRef.current.onend = () => {
        setIsListening(false);
      };
    }
  }, []);

  const toggleListening = () => {
    if (isListening) {
      recognitionRef.current?.stop();
    } else {
      try {
        recognitionRef.current?.start();
        setIsListening(true);
      } catch (err) {
        console.error("Failed to start speech recognition:", err);
      }
    }
  };

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setSelectedImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const capturePhoto = () => {
    const imageSrc = webcamRef.current?.getScreenshot();
    if (imageSrc) {
      setSelectedImage(imageSrc);
      setShowCamera(false);
    }
  };

  const handleSend = async () => {
    if ((!input.trim() && !selectedImage) || loading) return;

    const userMessage: Message = { 
      role: 'user', 
      text: input || (selectedImage ? "Explain this image to me." : ""),
      image: selectedImage || undefined
    };
    
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    const currentImage = selectedImage;
    setSelectedImage(null);
    setLoading(true);

    try {
      const history = messages.slice(-5).map(m => ({
        role: m.role === 'model' ? 'model' : 'user',
        parts: [{ text: m.text }]
      }));

      const parts: any[] = [{ text: input || "Please analyze this image." }];
      if (currentImage) {
        parts.push({
          inlineData: {
            mimeType: "image/jpeg",
            data: currentImage.split(',')[1]
          }
        });
      }

      const model = ai.getGenerativeModel({ 
        model: MODELS.flash,
        systemInstruction: `You are an expert academic tutor named SmartStudy AI. You have deep knowledge in Mathematics, Science, Literature, History, and more. 
          ${vaultContext ? `The user has provided the following STUDY MATERIAL from their vault:
          ---
          ${vaultContext}
          ---
          ALWAYS prioritize technical details, facts, and definitions from this material when answering. 
          If a question is outside the scope of this material, answer it using your general knowledge but mention it wasn't in the provided text.` : 'When a user sends material from their vault, focus your explanations on that content.'}
          Always use Markdown for formatting. Be encouraging and concise.`
      });

      const result = await model.generateContent({
        contents: [...history, { role: 'user', parts }]
      });

      const modelMessage: Message = { role: 'model', text: result.response.text() || "I'm sorry, I couldn't process that. Could you rephrase?" };
      setMessages(prev => [...prev, modelMessage]);
    } catch (error) {
      console.error("Chat error:", error);
      setMessages(prev => [...prev, { role: 'model', text: "Oops! My brain had a tiny glitch while analyzing that. Let's try again in a moment." }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-full flex flex-col relative bg-transparent" id="tutor-chat">
      {/* Camera Overlay */}
      <AnimatePresence>
        {showCamera && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 bg-black flex flex-col items-center justify-center p-6"
          >
            <div className="relative w-full max-w-md aspect-[3/4] bg-neutral-900 rounded-3xl overflow-hidden shadow-2xl border border-brand-border">
              <Webcam
                audio={false}
                ref={webcamRef}
                screenshotFormat="image/jpeg"
                className="w-full h-full object-cover"
                videoConstraints={{ facingMode: 'environment' }}
              />
              <button 
                onClick={() => setShowCamera(false)}
                className="absolute top-4 right-4 p-2 bg-black/50 text-white rounded-full hover:bg-black/70 transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>
            <div className="mt-8 flex gap-6">
              <button 
                onClick={capturePhoto}
                className="w-16 h-16 bg-brand-accent rounded-full flex items-center justify-center shadow-xl shadow-brand-accent/40 active:scale-90 transition-all border-4 border-white/20"
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Actions */}
      <div className="absolute top-4 right-4 z-20 flex gap-2">
        {vaultContext && (
             <div className="hidden lg:flex items-center gap-2 px-4 py-1.5 bg-brand-accent rounded-xl border border-white/20 shadow-2xl animate-in fade-in slide-in-from-right-4">
                <BrainCircuit className="w-3.5 h-3.5" />
                <span className="text-[8px] font-black uppercase tracking-[0.2em]">Synced</span>
             </div>
        )}
        <button 
          onClick={() => setMessages([messages[0]])}
          className="p-2.5 glass-panel text-neutral-500 hover:text-white transition-all border border-white/10 shadow-2xl group active:rotate-180 duration-500 rounded-xl"
          title="Reset"
        >
          <RotateCcw className="w-4 h-4 group-hover:text-brand-accent transition-colors" />
        </button>
      </div>

      {/* Messages */}
      <div 
        ref={scrollRef}
        className="flex-1 overflow-y-auto p-4 lg:p-10 space-y-6"
        id="chat-history"
      >
        <AnimatePresence initial={false}>
          {messages.map((m, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 20, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div className={`flex gap-4 max-w-[90%] ${m.role === 'user' ? 'flex-row-reverse text-right' : ''}`}>
                <div className={`w-8 h-8 rounded-lg flex-shrink-0 flex items-center justify-center shadow-2xl relative group`}>
                  <CreativeIcon icon={m.role === 'user' ? User : Sparkles} active={m.role !== 'user'} size="sm" />
                </div>
                <div className="space-y-3">
                  <div className={`p-4 rounded-xl shadow-2xl transition-all ${
                    m.role === 'user' 
                      ? 'bg-brand-accent text-white rounded-tr-none' 
                      : 'glass-panel text-neutral-300 rounded-tl-none border border-white/5 backdrop-blur-3xl'
                  }`}>
                    <div className={`markdown-body text-xs lg:text-sm leading-relaxed tracking-tight ${m.role === 'user' ? 'text-white prose-invert' : ''}`}>
                      <ReactMarkdown>{m.text}</ReactMarkdown>
                    </div>
                  </div>
                  {m.image && (
                    <motion.div 
                      whileHover={{ scale: 1.02 }}
                      className="rounded-xl overflow-hidden border border-white/10 shadow-2xl max-w-xs ml-auto mr-0 p-1.5 bg-white/5 backdrop-blur-xl"
                    >
                      <img src={m.image} alt="Input" className="w-full h-auto rounded-lg" />
                    </motion.div>
                  )}
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
        {loading && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex justify-start">
            <div className="flex gap-4 max-w-[85%]">
              <div className="w-8 h-8 rounded-lg bg-brand-accent text-white flex items-center justify-center shadow-2xl relative overflow-hidden">
                <Bot className="w-4 h-4 relative z-10" />
              </div>
              <div className="glass-panel p-4 rounded-xl rounded-tl-none border border-white/5 flex gap-2 items-center shadow-2xl">
                 <div className="flex gap-1 items-center">
                    <span className="w-1.5 h-1.5 bg-brand-accent rounded-full animate-bounce [animation-delay:-0.3s]" />
                    <span className="w-1.5 h-1.5 bg-brand-accent rounded-full animate-bounce [animation-delay:-0.15s]" />
                    <span className="w-1.5 h-1.5 bg-brand-accent rounded-full animate-bounce" />
                 </div>
                 <span className="text-[9px] font-black text-neutral-500 uppercase tracking-[0.2em] ml-2 font-mono">Processing...</span>
              </div>
            </div>
          </motion.div>
        )}
      </div>

      {/* Input Section */}
      <div className="px-4 pb-6 pt-2">
        <div className="w-full space-y-4">
          <AnimatePresence>
            {selectedImage && (
                <motion.div 
                    initial={{ opacity: 0, y: 10, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                    className="flex justify-start px-2"
                >
                  <div className="flex items-center gap-4 p-3 glass-panel border border-brand-accent/30 rounded-xl max-w-xs relative shadow-2xl">
                    <div className="w-12 h-12 rounded-lg bg-neutral-800 overflow-hidden border border-white/10">
                        <img src={selectedImage} className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1">
                        <p className="text-[10px] text-white font-bold truncate">Image Ready</p>
                    </div>
                    <button 
                        onClick={() => setSelectedImage(null)}
                        className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 text-white rounded-full shadow-2xl flex items-center justify-center"
                    >
                        <X className="w-3 h-3" />
                    </button>
                  </div>
                </motion.div>
            )}
          </AnimatePresence>
          
          <div className="flex gap-2 p-1.5 pr-2 bg-white/[0.03] backdrop-blur-3xl rounded-2xl border border-white/5 shadow-2xl focus-within:border-brand-accent/30 transition-all duration-500">
            <div className="flex gap-1">
              <button 
                onClick={() => setShowCamera(true)}
                className="w-10 h-10 flex items-center justify-center text-neutral-500 hover:text-white rounded-xl transition-all"
              >
                <Camera className="w-4 h-4" />
              </button>
              <button 
                onClick={() => fileInputRef.current?.click()}
                className="w-10 h-10 flex items-center justify-center text-neutral-500 hover:text-white rounded-xl transition-all"
              >
                <ImageIcon className="w-4 h-4" />
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  onChange={handleImageSelect} 
                  accept="image/*" 
                  className="hidden" 
                />
              </button>
              <div className="relative">
                <button 
                  onClick={toggleListening}
                  className={`w-10 h-10 flex items-center justify-center rounded-xl transition-all ${
                    isListening ? 'bg-red-500/20 text-red-500 animate-pulse' : 'text-neutral-500 hover:text-white'
                  }`}
                  title={isListening ? "Stop Voice Input" : "Voice Input"}
                >
                  <Mic className={`w-4 h-4 ${isListening ? 'scale-110' : ''}`} />
                </button>
                <AnimatePresence>
                  {speechError && (
                    <motion.div 
                      initial={{ opacity: 0, y: 10, scale: 0.9 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.9 }}
                      className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 px-3 py-1.5 bg-red-500 text-white text-[8px] font-black uppercase tracking-widest rounded-lg shadow-2xl whitespace-nowrap z-50 pointer-events-none"
                    >
                      {speechError}
                      <div className="absolute top-full left-1/2 -translate-x-1/2 border-x-4 border-x-transparent border-t-4 border-t-red-500" />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
            
            <input
              id="chat-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              placeholder="Query system..."
              className="flex-1 bg-transparent border-none outline-none text-white placeholder:text-neutral-700 text-sm font-medium px-2"
            />
            
            <button
              id="chat-send-btn"
              onClick={handleSend}
              disabled={(!input.trim() && !selectedImage) || loading}
              className="px-6 bg-brand-accent text-white rounded-xl shadow-xl hover:shadow-brand-accent/20 active:scale-95 disabled:opacity-20 transition-all flex items-center justify-center gap-2 group/send shrink-0"
            >
              <span className="text-[9px] font-black uppercase tracking-[0.1em] hidden sm:block">Transmit</span>
              <Send className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
