export interface UserProfile {
  uid: string;
  email: string;
  displayName?: string;
  photoURL?: string;
  focusSubjects: string[];
  totalQuizzesTaken: number;
  averageScore: number;
}

export interface SubjectProgress {
  id: string;
  subjectName: string;
  score: number;
  status: 'focus' | 'improving' | 'mastered';
  lastAnalyzed: string;
}

export interface Bookmark {
  id: string;
  title: string;
  content: string;
  type: 'note' | 'summary' | 'link';
  createdAt: string;
}

export interface Flashcard {
  id: string;
  subject: string;
  front: string;
  back: string;
  createdAt: string;
}

export interface QuizResult {
  id: string;
  subject: string;
  score: number;
  totalQuestions: number;
  timestamp: string;
}

export interface Message {
  role: 'user' | 'model';
  text: string;
  image?: string;
}

export interface VaultItem {
  id: string;
  title: string;
  content: string;
  type: 'file' | 'link' | 'pdf';
  createdAt: string;
  summary?: string;
  points?: string;
  importantPoints?: string[];
  flashcards?: any[];
  quiz?: any[];
  weakTopics?: string[];
  visualData?: {
    nodes: Array<{ id: string; label: string; group: number }>;
    links: Array<{ source: string; target: string }>;
  };
  averageScore?: number;
  userId?: string;
}
