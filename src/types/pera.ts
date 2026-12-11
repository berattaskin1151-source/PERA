export type AppTab = "chat" | "studio" | "memory" | "control";

export type StudioSubTab = "vision" | "site-risk" | "decision";

export type SpeedMode = "instant" | "deep";

export interface AttachmentItem {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  base64?: string;
  textContent?: string;
  previewUrl?: string;
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export type PeraVoice = "Kore" | "Zephyr" | "Puck" | "Charon" | "Fenrir";

export type MemoryCategory =
  | "preference"
  | "project"
  | "decision"
  | "goal"
  | "fact";

export interface MemoryItem {
  id: string;
  category: MemoryCategory;
  content: string;
  createdAt: number;
  updatedAt: number;
}

export interface ReminderItem {
  id: string;
  title: string;
  dueAt: number;
  completed: boolean;
  notified?: boolean;
}

export interface PeraImageItem {
  id: string;
  url: string;
  thumbnailUrl?: string;
  title: string;
  prompt?: string;
  sourceUrl?: string;
  origin: "generated" | "web";
}

export interface PhotoQuotaState {
  dateKey: string;
  userSentToday: number;
  userDailyLimit: number;
  peraSentToday: number;
  peraDailyLimit: number;
}

export interface ChatMessage {
  id: string;
  role: "user" | "model";
  text: string;
  thought?: string;
  webNotice?: string;
  imageSearching?: boolean;
  imageSearchQuery?: string;
  images?: PeraImageItem[];
  attachments?: AttachmentItem[];
  sources?: GroundingSource[];
  searchQueries?: string[];
  createdAt: number;
  error?: boolean;
}

export interface ChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  updatedAt: number;
  pinned?: boolean;
  archived?: boolean;
  locked?: boolean;
  projectName?: string;
}

export interface UserProfile {
  name: string;
  role: string;
  interests: string[];
  tone: string;
  voiceName?: PeraVoice;
  speechSpeed?: number;
}

export interface FileAnalysisResult {
  title: string;
  fileTypeSummary: string;
  executiveSummary: string;
  keyFindings: string[];
  actionItems: string[];
  followUpQuestions: string[];
}

export interface SiteRiskReport {
  url: string;
  hostname: string;
  riskLevel: "Düşük" | "Orta" | "Yüksek" | "Belirsiz";
  summary: string;
  domainAndCompanyFindings: string[];
  trustSignals: string[];
  redFlags: string[];
  recommendation: string;
  disclaimer: string;
  sources: GroundingSource[];
}

export interface DecisionAnalysisResult {
  title: string;
  ideaAnalysis: string;
  strengths: string[];
  weaknesses: string[];
  potentialRisks: string[];
  alternatives: string[];
  recommendedOption: string;
  justification: string;
}

export interface RecommendationCard {
  id: string;
  category: string;
  title: string;
  reason: string;
  prompt: string;
  usesWeb: boolean;
  accent: "blue" | "purple" | "pink" | string;
}
