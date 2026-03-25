import React, { useState, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { StrictMode } from 'react';
import { 
  Plus, X, Search, Trash2, Edit2, LogOut, ArrowRight, Check 
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { format } from 'date-fns';
import { v4 as uuidv4 } from 'uuid';
import { db } from './src/firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';
import './index.css';

// --- TYPES ---
export interface JournalEntry {
  id: string;
  content: string;
  createdAt: number;
  backgroundColor: string;
}

export interface UserProfile {
  username: string;
  avatar: string;
  uniqueCode: string;
}

// --- STORAGE LOGIC ---
const STORAGE_KEY = 'soul_journal_entries';
const USER_KEY = 'soul_journal_user';


const getEntries = (): JournalEntry[] => {
  if (typeof window === 'undefined') return [];
  const data = localStorage.getItem(STORAGE_KEY);
  if (!data) return [];
  try {
    return JSON.parse(data);
  } catch {
    return [];
  }
};

const saveEntries = (entries: JournalEntry[]): void => {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
};

const addEntry = (entry: JournalEntry): JournalEntry[] => {
  const entries = getEntries();
  const updated = [entry, ...entries];
  saveEntries(updated);
  return updated;
};

const deleteEntry = (id: string): JournalEntry[] => {
  const entries = getEntries();
  const updated = entries.filter(e => e.id !== id);
  saveEntries(updated);
  return updated;
};

const updateEntry = (updatedEntry: JournalEntry): JournalEntry[] => {
  const entries = getEntries();
  const updated = entries.map(e => e.id === updatedEntry.id ? updatedEntry : e);
  saveEntries(updated);
  return updated;
};

const getUser = (): UserProfile | null => {
  if (typeof window === 'undefined') return null;
  const data = localStorage.getItem(USER_KEY);
  if (!data) return null;
  try {
    return JSON.parse(data);
  } catch {
    return null;
  }
};

const saveUser = (user: UserProfile): void => {
  if (typeof window === 'undefined') return;
  localStorage.setItem(USER_KEY, JSON.stringify(user));
};

const logoutUser = (): void => {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(USER_KEY);
};

// --- FIREBASE SYNC HELPERS ---

const saveToFirebase = async (entries: JournalEntry[], user: UserProfile) => {
  try {
    const userDocRef = doc(db, 'users', user.uniqueCode);
    await setDoc(userDocRef, {
      user: {
        username: user.username,
        avatar: user.avatar,
        uniqueCode: user.uniqueCode
      },
      entries: entries,
      updatedAt: Date.now()
    }, { merge: true });
  } catch (err) {
    console.error('Error saving to Firebase:', err);
  }
};

const loadFromFirebase = async (code: string): Promise<{ user: UserProfile, entries: JournalEntry[] } | null> => {
  try {
    const userDocRef = doc(db, 'users', code.toUpperCase());
    const docSnap = await getDoc(userDocRef);
    
    if (docSnap.exists()) {
      return docSnap.data() as { user: UserProfile, entries: JournalEntry[] };
    }
    return null;
  } catch (err) {
    console.error('Error loading from Firebase:', err);
    return null;
  }
};


// --- COMPONENTS ---

const FloatingActionButton: React.FC<{ onClick: () => void }> = ({ onClick }) => (
  <button
    onClick={onClick}
    className="fixed bottom-8 right-8 w-14 h-14 bg-textDark text-white rounded-full flex items-center justify-center shadow-[0_10px_40px_rgba(0,0,0,0.15)] hover:scale-105 hover:shadow-[0_15px_45px_rgba(0,0,0,0.2)] transition-all duration-300 z-50 group"
    aria-label="Add new entry"
  >
    <Plus className="w-6 h-6 transition-transform duration-300 group-hover:rotate-90" />
  </button>
);

const CreateEntryModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  onSave: (entry: JournalEntry) => void;
  initialEntry?: JournalEntry | null;
}> = ({ isOpen, onClose, onSave, initialEntry }) => {
  const [content, setContent] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const PASTEL_COLORS = ['#F0FFF0', '#FFF0F5', '#F0F8FF', '#FFFFF0', '#FDF5E6', '#E6E6FA'];

  useEffect(() => {
    if (isOpen) {
      setContent(initialEntry ? initialEntry.content : '');
      setTimeout(() => {
        textareaRef.current?.focus();
        if (textareaRef.current) {
          textareaRef.current.selectionStart = textareaRef.current.value.length;
          textareaRef.current.selectionEnd = textareaRef.current.value.length;
        }
      }, 100);
    }
  }, [isOpen, initialEntry]);

  const handleSave = () => {
    if (!content.trim()) return;
    if (initialEntry) {
      onSave({ ...initialEntry, content: content.trim() });
    } else {
      const randomColor = PASTEL_COLORS[Math.floor(Math.random() * PASTEL_COLORS.length)];
      onSave({ id: uuidv4(), content: content.trim(), createdAt: Date.now(), backgroundColor: randomColor });
    }
    onClose();
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} className="fixed inset-0 bg-background/80 backdrop-blur-sm z-40" />
          <div className="fixed inset-0 flex items-center justify-center p-4 z-50 pointer-events-none">
            <motion.div initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95, y: 20 }} transition={{ duration: 0.3, ease: [0.23, 1, 0.32, 1] }} className="w-full max-w-lg bg-card rounded-[2rem] shadow-[0_20px_60px_rgba(0,0,0,0.08)] p-6 sm:p-8 pointer-events-auto">
              <div className="flex justify-between items-center mb-6">
                <h2 className="text-xl font-medium text-textDark">{initialEntry ? 'Edit Entry' : 'New Entry'}</h2>
                <button onClick={onClose} className="p-2 text-textSoft hover:bg-black/5 rounded-full transition-colors"><X className="w-5 h-5" /></button>
              </div>
              <textarea ref={textareaRef} value={content} onChange={(e) => setContent(e.target.value)} placeholder="What's on your mind?" className="w-full h-40 resize-none outline-none text-textDark text-[15px] leading-relaxed placeholder:text-textSoft/50 bg-transparent font-medium" spellCheck="false" />
              <div className="flex justify-end mt-8">
                <button onClick={handleSave} disabled={!content.trim()} className="px-6 py-2.5 bg-textDark text-white font-medium text-sm rounded-full hover:bg-black transition-colors disabled:opacity-50 disabled:cursor-not-allowed">{initialEntry ? 'Save Changes' : 'Save Entry'}</button>
              </div>
            </motion.div>
          </div>
        </>
      )}
    </AnimatePresence>
  );
};

const Header: React.FC<{
  searchQuery: string;
  onSearchChange: (query: string) => void;
  user: UserProfile | null;
  onProfileClick: () => void;
}> = ({ searchQuery, onSearchChange, user, onProfileClick }) => (
  <header className="w-full pt-16 pb-12 flex flex-col items-center justify-center bg-transparent select-none relative">
    {user && (
      <div onClick={onProfileClick} className="fixed sm:absolute bottom-8 left-8 sm:bottom-auto sm:top-8 sm:left-0 flex items-center gap-3 z-50 cursor-pointer group/profile">
        <div className="w-10 h-10 rounded-2xl bg-white shadow-soft flex items-center justify-center overflow-hidden group-hover/profile:shadow-hover transition-all">
          {user.avatar.startsWith('http') ? <img src={user.avatar} alt={user.username} className="w-full h-full object-cover" /> : <span className="text-xl">{user.avatar}</span>}
        </div>
        <span className="text-sm font-medium text-textDark tracking-tight opacity-70 bg-white/50 sm:bg-transparent px-2 py-1 rounded-lg backdrop-blur-sm sm:backdrop-blur-none sm:p-0 group-hover/profile:opacity-100 transition-opacity">{user.username}</span>
      </div>
    )}
    <h1 className="text-4xl sm:text-5xl font-light text-textDark tracking-tight transition-all duration-300 italic">SoulJournal</h1>
    <p className="mt-3 text-sm sm:text-base text-textSoft font-normal tracking-wide opacity-80 mb-10">Your digital scrapbook.</p>
    <div className="relative w-full max-w-md group">
      <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-textSoft/50 group-focus-within:text-textDark transition-colors" />
      <input type="text" value={searchQuery} onChange={(e) => onSearchChange(e.target.value)} placeholder="Search your soul..." className="w-full pl-12 pr-4 py-3 bg-white/50 border border-black/5 rounded-2xl outline-none text-sm text-textDark placeholder:text-textSoft/40 focus:bg-white focus:border-black/10 focus:shadow-soft transition-all" />
    </div>
  </header>
);

const JournalCard: React.FC<{
  entry: JournalEntry;
  onDelete: (id: string) => void;
  onEdit: (entry: JournalEntry) => void;
}> = ({ entry, onDelete, onEdit }) => {
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleTouchStart = () => {
    timerRef.current = setTimeout(() => {
      setShowMobileMenu(true);
      if (window.navigator.vibrate) window.navigator.vibrate(50);
    }, 500);
  };

  const handleTouchEnd = () => {
    if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
  };

  return (
    <motion.div layout initial={{ opacity: 0, scale: 0.95, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} exit={{ opacity: 0, scale: 0.9, y: 10 }} transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }} className="masonry-item relative p-6 sm:p-7 rounded-[2rem] shadow-soft hover:shadow-hover transition-shadow duration-300 group overflow-hidden touch-none" style={{ backgroundColor: entry.backgroundColor }} onPointerDown={handleTouchStart} onPointerUp={handleTouchEnd} onPointerLeave={handleTouchEnd}>
      <div className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity duration-200 hidden sm:flex gap-1 z-10">
        <button onClick={(e) => { e.stopPropagation(); onEdit(entry); }} className="p-2 bg-black/5 rounded-full hover:bg-black/10 text-textDark/40 hover:text-textDark/80 transition-colors"><Edit2 className="w-4 h-4" /></button>
        <button onClick={(e) => { e.stopPropagation(); onDelete(entry.id); }} className="p-2 bg-black/5 rounded-full hover:bg-black/10 text-textDark/40 hover:text-red-500 transition-colors"><Trash2 className="w-4 h-4" /></button>
      </div>
      <AnimatePresence>
        {showMobileMenu && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 bg-white/80 backdrop-blur-md flex items-center justify-center gap-6 z-20 sm:hidden" onClick={(e) => e.stopPropagation()}>
            <button onClick={() => { onEdit(entry); setShowMobileMenu(false); }} className="flex flex-col items-center gap-1.5 text-textDark"><div className="w-10 h-10 bg-white shadow-md rounded-full flex items-center justify-center text-textDark"><Edit2 className="w-4 h-4" /></div><span className="text-[10px] font-bold uppercase tracking-wider">Edit</span></button>
            <button onClick={() => { onDelete(entry.id); setShowMobileMenu(false); }} className="flex flex-col items-center gap-1.5 text-red-500"><div className="w-10 h-10 bg-white shadow-md rounded-full flex items-center justify-center text-red-500"><Trash2 className="w-4 h-4" /></div><span className="text-[10px] font-bold uppercase tracking-wider">Delete</span></button>
            <button onClick={() => setShowMobileMenu(false)} className="absolute top-3 right-3 p-1.5 text-textDark/30 bg-black/5 rounded-full"><X className="w-4 h-4" /></button>
          </motion.div>
        )}
      </AnimatePresence>
      <p className="text-textDark font-medium text-[15px] leading-relaxed whitespace-pre-wrap mt-1 mb-10">{entry.content}</p>
      <div className="absolute bottom-5 left-6 sm:left-7"><span className="text-[11px] font-bold text-textDark/30 uppercase tracking-widest">{format(entry.createdAt, 'MMM d, yyyy')}</span></div>
    </motion.div>
  );
};

const Onboarding: React.FC<{ onComplete: (user: UserProfile, entries?: JournalEntry[]) => void }> = ({ onComplete }) => {
  const [step, setStep] = useState(0); // 0: Welcome choices, 1: Username, 2: Avatar, 3: Unique Code, 4: Login with Code
  const [username, setUsername] = useState('');
  const [avatar, setAvatar] = useState('');
  const [uniqueCode, setUniqueCode] = useState('');
  const [loginCode, setLoginCode] = useState('');
  const [error, setError] = useState('');
  const [isSyncing, setIsSyncing] = useState(false);

  const AVATARS = [
    'https://api.dicebear.com/9.x/thumbs/svg?seed=Felix',
    'https://api.dicebear.com/9.x/thumbs/svg?seed=Aneka',
    'https://api.dicebear.com/9.x/thumbs/svg?seed=Mia',
    'https://api.dicebear.com/9.x/thumbs/svg?seed=Jack',
    'https://api.dicebear.com/9.x/thumbs/svg?seed=Oliver',
    'https://api.dicebear.com/9.x/thumbs/svg?seed=Sasha',
    'https://api.dicebear.com/9.x/thumbs/svg?seed=Toby',
    'https://api.dicebear.com/9.x/thumbs/svg?seed=Lily'
  ];

  const generateCode = () => {
    return Math.random().toString(36).substring(2, 10).toUpperCase();
  };

  const handleFinishNewAccount = () => {
    const code = generateCode();
    setUniqueCode(code);
    setStep(3);
  };

  const handleComplete = () => {
    onComplete({ username, avatar, uniqueCode });
  };

  const handleLoginWithCode = async () => {
    if (!loginCode) return;
    setIsSyncing(true);
    setError('');
    try {
      const data = await loadFromFirebase(loginCode);
      if (data) {
        onComplete(data.user, data.entries);
      } else {
        setError('No account found for this code.');
      }
    } catch (err) {
      setError('Failed to connect to Firebase.');
    } finally {
      setIsSyncing(false);
    }
  };


  const slideVariants = {
    enter: (direction: number) => ({ x: direction > 0 ? 500 : -500, opacity: 0 }),
    center: { zIndex: 1, x: 0, opacity: 1 },
    exit: (direction: number) => ({ zIndex: 0, x: direction < 0 ? 500 : -500, opacity: 0 })
  };

  return (
    <div className="fixed inset-0 bg-background z-[100] flex items-center justify-center p-6 overflow-hidden">
      <div className="w-full max-w-sm relative min-h-[450px] flex flex-col justify-center">
        <AnimatePresence mode="wait">
          {step === 0 && (
            <motion.div key="step0" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }} className="flex flex-col items-center text-center">
              <h1 className="text-4xl font-light text-textDark mb-4 italic">Soul Journal.</h1>
              <p className="text-textSoft mb-12">Your private sanctuary for thoughts.</p>
              <button onClick={() => setStep(1)} className="w-full py-4 bg-textDark text-white rounded-3xl font-medium shadow-soft hover:scale-[1.02] transition-all mb-4">Start New Journal</button>
              <button onClick={() => setStep(4)} className="w-full py-4 bg-white border border-black/5 text-textDark rounded-3xl font-medium hover:bg-black/5 transition-all text-sm">Login to Old Account</button>
            </motion.div>
          )}

          {step === 1 && (
            <motion.div key="step1" variants={slideVariants} initial="enter" animate="center" exit="exit" className="flex flex-col items-center text-center">
              <h2 className="text-3xl font-light text-textDark mb-4 italic">Welcome.</h2>
              <p className="text-textSoft mb-10">Choose a name for your private space.</p>
              <input type="text" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Your username..." className="w-full px-6 py-4 bg-white border border-black/5 rounded-[2rem] outline-none text-textDark text-center text-lg" autoFocus onKeyDown={(e) => e.key === 'Enter' && username && setStep(2)} />
              <button disabled={!username.trim()} onClick={() => setStep(2)} className="mt-10 w-14 h-14 bg-textDark text-white rounded-full flex items-center justify-center shadow-soft hover:scale-105 disabled:opacity-30 transition-all"><ArrowRight className="w-6 h-6" /></button>
            </motion.div>
          )}

          {step === 2 && (
            <motion.div key="step2" variants={slideVariants} initial="enter" animate="center" exit="exit" className="flex flex-col items-center text-center">
              <h2 className="text-2xl font-light text-textDark mb-2 italic">Hi, {username}.</h2>
              <p className="text-textSoft mb-10">Pick a soul avatar.</p>
              <div className="grid grid-cols-4 gap-4 w-full">
                {AVATARS.map((url) => (
                  <button key={url} onClick={() => setAvatar(url)} className={`relative w-16 h-16 flex items-center justify-center rounded-3xl overflow-hidden transition-all ${avatar === url ? 'bg-textDark scale-110' : 'bg-white hover:bg-black/5'}`}><img src={url} alt="Avatar" className="w-full h-full object-cover" /></button>
                ))}
              </div>
              <button disabled={!avatar} onClick={handleFinishNewAccount} className="mt-10 w-14 h-14 bg-textDark text-white rounded-full flex items-center justify-center shadow-soft hover:scale-105 disabled:opacity-30 transition-all"><Check className="w-6 h-6" /></button>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div key="step3" variants={slideVariants} initial="enter" animate="center" exit="exit" className="flex flex-col items-center text-center">
              <h2 className="text-2xl font-light text-textDark mb-4 italic">Your Unique Sync Code</h2>
              <p className="text-textSoft mb-6 text-sm">Save this code! Use it to login on any device and keep your data synced.</p>
              <div className="bg-white border border-black/5 px-8 py-4 rounded-3xl mb-10">
                <span className="text-2xl font-bold tracking-[0.2em] text-textDark">{uniqueCode}</span>
              </div>
              <button onClick={handleComplete} className="w-full py-4 bg-textDark text-white rounded-3xl font-medium shadow-soft hover:scale-[1.02] transition-all">Enter My Journal</button>
            </motion.div>
          )}

          {step === 4 && (
            <motion.div key="step4" variants={slideVariants} initial="enter" animate="center" exit="exit" className="flex flex-col items-center text-center">
              <button onClick={() => setStep(0)} className="absolute top-0 left-0 p-2 text-textSoft hover:text-textDark transition-colors italic">← Back</button>
              <h2 className="text-2xl font-light text-textDark mb-4 italic">Welcome Back.</h2>
              <p className="text-textSoft mb-10">Enter your unique sync code to restore your data.</p>
              <input type="text" value={loginCode} onChange={(e) => setLoginCode(e.target.value.toUpperCase())} placeholder="CODE1234" className="w-full px-6 py-4 bg-white border border-black/5 rounded-[2rem] outline-none text-textDark text-center text-xl font-bold tracking-[0.2em]" autoFocus />
              {error && <p className="mt-4 text-xs text-red-500 font-medium">{error}</p>}
              <button disabled={!loginCode || isSyncing} onClick={handleLoginWithCode} className="mt-10 w-full py-4 bg-textDark text-white rounded-3xl font-medium shadow-soft hover:scale-[1.02] disabled:opacity-30 transition-all flex items-center justify-center gap-2">
                {isSyncing ? 'Linking to Firebase...' : 'Restore Data'}
                {!isSyncing && <ArrowRight className="w-5 h-5" />}
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

// --- MAIN APP ---

function App() {
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isLogoutModalOpen, setIsLogoutModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<JournalEntry | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const existingEntries = getEntries();
    const existingUser = getUser();
    setEntries(existingEntries);
    setUser(existingUser);
    setIsLoading(false);

    // Immediately push any existing local data to Firebase on startup
    if (existingUser && existingEntries.length > 0) {
      saveToFirebase(existingEntries, existingUser);
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        if (!document.fullscreenElement) {
          document.documentElement.requestFullscreen().catch(err => {
            console.error(`Error attempting to enable full-screen mode: ${err.message} (${err.name})`);
          });
        } else { document.exitFullscreen(); }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleSaveEntry = (entry: JournalEntry) => {
    const isUpdate = entries.some(e => e.id === entry.id);
    const updated = isUpdate ? updateEntry(entry) : addEntry(entry);
    setEntries(updated);
    setEditingEntry(null);
  };

  const filteredEntries = entries.filter(entry => entry.content.toLowerCase().includes(searchQuery.toLowerCase()));

  // Auto-sync effect
  useEffect(() => {
    if (user && entries.length > 0) {
      const timeout = setTimeout(() => {
        saveToFirebase(entries, user);
      }, 3000); // Debounce sync
      return () => clearTimeout(timeout);
    }
  }, [entries, user]);


  if (isLoading) return null;
  if (!user) return <Onboarding onComplete={(u, e) => { 
    saveUser(u); 
    setUser(u); 
    if (e) {
      saveEntries(e);
      setEntries(e);
    }
  }} />;

  return (
    <div className="min-h-screen relative max-w-[1400px] mx-auto px-5 sm:px-8 lg:px-12 pb-32">
      <Header searchQuery={searchQuery} onSearchChange={setSearchQuery} user={user} onProfileClick={() => setIsLogoutModalOpen(true)} />
      {entries.length === 0 ? (
        <div className="flex flex-col items-center justify-center mt-32 opacity-40 select-none">
          <p className="text-textDark font-medium text-xl tracking-tight italic">It's quiet here...</p>
          <p className="text-textSoft text-[15px] mt-2 font-normal">Tap the + button to add your first thought.</p>
        </div>
      ) : filteredEntries.length === 0 ? (
        <div className="flex flex-col items-center justify-center mt-32 opacity-40 select-none">
          <p className="text-textDark font-medium text-xl tracking-tight">No matching entries found.</p>
          <p className="text-textSoft text-[15px] mt-2 font-normal">Try a different search term.</p>
        </div>
      ) : (
        <div className="masonry-grid mt-4">
          <AnimatePresence mode="popLayout">
            {filteredEntries.map(entry => (
              <JournalCard key={entry.id} entry={entry} onDelete={id => setEntries(deleteEntry(id))} onEdit={e => { setEditingEntry(e); setIsModalOpen(true); }} />
            ))}
          </AnimatePresence>
        </div>
      )}
      <FloatingActionButton onClick={() => setIsModalOpen(true)} />
      <div className="fixed bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-background via-background/80 to-transparent pointer-events-none z-40" />
      <AnimatePresence>
        {isLogoutModalOpen && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setIsLogoutModalOpen(false)} className="fixed inset-0 bg-black/20 backdrop-blur-sm z-[60]" />
            <motion.div initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }} transition={{ type: "spring", damping: 30, stiffness: 300 }} className="fixed bottom-0 left-0 right-0 bg-white rounded-t-[2rem] p-6 pb-10 z-[70] shadow-2xl max-w-md mx-auto">
              <div className="w-10 h-1 bg-black/5 rounded-full mx-auto mb-6" />
              <div className="flex flex-col items-center text-center">
                <div className="w-12 h-12 bg-red-50 text-red-500 rounded-full flex items-center justify-center mb-4"><LogOut className="w-6 h-6" /></div>
                <h3 className="text-xl font-medium text-textDark mb-1 tracking-tight">Logging out?</h3>
                <p className="text-sm text-textSoft/70 mb-8 max-w-[240px]">Your entries are safe. You can sign back in anytime.</p>
                <div className="flex gap-3 w-full">
                  <button onClick={() => setIsLogoutModalOpen(false)} className="flex-1 py-3 bg-black/5 text-textDark font-bold rounded-xl hover:bg-black/10 transition-colors text-xs uppercase tracking-widest">Stay</button>
                  <button onClick={() => { logoutUser(); setUser(null); setIsLogoutModalOpen(false); }} className="flex-1 py-3 bg-red-500 text-white font-bold rounded-xl hover:bg-red-600 shadow-md shadow-red-500/20 transition-colors text-xs uppercase tracking-widest">Logout</button>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
      <CreateEntryModal isOpen={isModalOpen} onClose={() => { setIsModalOpen(false); setTimeout(() => setEditingEntry(null), 300); }} onSave={handleSaveEntry} initialEntry={editingEntry} />
    </div>
  );
}

// --- ENTRY POINT ---
const container = document.getElementById('root');
if (container) {
  const root = createRoot(container);
  root.render(
    <StrictMode>
      <App />
    </StrictMode>
  );
}
