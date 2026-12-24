/** Shapes of the data the GymVerse API returns. */

export type Role = 'member' | 'trainer' | 'admin';
export type Level = 'beginner' | 'intermediate' | 'advanced';

export interface PageMeta {
  total: number;
  page: number;
  limit: number;
  pages: number;
  unread?: number;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  meta?: PageMeta;
  message?: string;
}

export interface Paged<T> {
  items: T[];
  meta: PageMeta;
}

export interface Rating {
  average: number;
  count: number;
}

export interface UserRef {
  _id: string;
  name: string;
  avatar?: string | null;
  role?: Role;
  email?: string;
}

export type Billing = 'monthly' | 'yearly';
/** 'pending' is waiting to be paid at the front desk; 'expired' is paid time that has run out. */
export type MembershipState = 'none' | 'pending' | 'active' | 'expired' | 'cancelled';

export interface Membership {
  plan: string | MembershipPlan | null;
  billing: Billing;
  status: 'none' | 'pending' | 'active' | 'cancelled';
  /** Sent by the membership endpoints: `status`, with ended memberships picked out. */
  state?: MembershipState;
  /** Another plan asked for while this one is still running. */
  next?: { plan: string | MembershipPlan; billing: Billing };
  startedAt?: string;
  renewsAt?: string;
}

export interface Payment {
  _id: string;
  /** A membership payment covers a stretch of time; a program payment opens one program. */
  kind?: 'membership' | 'program';
  program?: string;
  planName: string;
  billing?: Billing;
  amount: number;
  currency: string;
  method: 'cash' | 'card' | 'bank' | 'other';
  from?: string;
  until?: string;
  createdAt: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: 'active' | 'suspended';
  avatar: string | null;
  phone: string;
  bio: string;
  goal: string;
  membership?: Membership;
  favoritePrograms: string[];
  favoriteTrainers: string[];
  savedExercisePlans: string[];
  savedDietPlans: string[];
  referralCode: string;
  rewardDays: number;
  emailVerified: boolean;
  createdAt: string;
  trainerStatus?: TrainerStatus | null;
}

export interface Session {
  token: string;
  user: User;
}

export type TrainerStatus = 'pending' | 'approved' | 'rejected' | 'suspended';

export interface Video {
  _id: string;
  title: string;
  youtubeId: string;
}

export interface Trainer {
  _id: string;
  user: UserRef;
  headline: string;
  bio: string;
  specialties: string[];
  experienceYears: number;
  certifications: string[];
  hourlyRate: number;
  city?: string;
  availability?: string;
  photo?: string | null;
  videos: Video[];
  status: TrainerStatus;
  reviewNote?: string;
  rating: Rating;
  createdAt?: string;
  programs?: Program[];
  exercisePlans?: ExercisePlan[];
  dietPlans?: DietPlan[];
}

export interface ProgramSession {
  _id: string;
  week: number;
  day: number;
  title: string;
  focus?: string;
  minutes?: number;
}

export interface Enrollment {
  _id: string;
  user: string;
  program: string | Program;
  completedSessions: string[];
  status: 'active' | 'completed';
  completedAt?: string;
  createdAt: string;
}

export interface Program {
  _id: string;
  trainer: Trainer;
  title: string;
  summary: string;
  description?: string;
  category: string;
  level: Level;
  weeks: number;
  sessionsPerWeek: number;
  price: number;
  cover?: string | null;
  goals: string[];
  equipment: string[];
  sessions?: ProgramSession[];
  status: 'draft' | 'published' | 'hidden';
  enrolledCount: number;
  rating: Rating;
  createdAt: string;
  updatedAt: string;
  isOwner?: boolean;
  enrollment?: Enrollment | null;
  /** For a program with a price: notes hidden until paid, asked for and waiting, or already paid. */
  locked?: boolean;
  requested?: boolean;
  paid?: boolean;
}

export interface EnrolledProgram {
  _id: string;
  program: Program;
  status: 'active' | 'completed';
  completedSessions: string[];
  createdAt: string;
  progress: { done: number; total: number; percent: number; next: ProgramSession | null };
}

interface PlanBase {
  _id: string;
  trainer: Trainer;
  title: string;
  summary: string;
  goal: string;
  level: Level;
  status: 'draft' | 'published' | 'hidden';
  savedCount: number;
  saved?: boolean;
  isOwner?: boolean;
  createdAt: string;
}

export interface Exercise {
  _id?: string;
  day: number;
  name: string;
  sets: number;
  reps: string;
  restSeconds?: number;
  notes?: string;
}

export interface ExercisePlan extends PlanBase {
  daysPerWeek: number;
  exercises: Exercise[];
}

export interface Meal {
  _id?: string;
  name: string;
  time: string;
  foods: string[];
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface DietPlan extends PlanBase {
  diet: string;
  meals: Meal[];
  totals?: { calories: number; protein: number; carbs: number; fat: number };
}

export interface Review {
  _id: string;
  user: UserRef;
  rating: number;
  comment?: string;
  createdAt: string;
}

export interface MembershipPlan {
  _id: string;
  name: string;
  tagline?: string;
  monthlyPrice: number;
  yearlyPrice: number;
  currency: string;
  features: string[];
  highlighted: boolean;
  active: boolean;
  order: number;
  activeMembers?: number;
}

export interface Reply {
  _id: string;
  by?: string;
  byName: string;
  body: string;
  at: string;
}

export interface Message {
  _id: string;
  to: 'gym' | 'trainer';
  trainer?: Trainer | string | null;
  from?: UserRef | string | null;
  name: string;
  email: string;
  subject: string;
  body: string;
  status: 'new' | 'read' | 'replied' | 'archived';
  replies: Reply[];
  createdAt: string;
}

export interface Comment {
  _id: string;
  user: UserRef;
  body: string;
  at: string;
}

export interface Post {
  _id: string;
  author: UserRef;
  title: string;
  slug: string;
  excerpt: string;
  body?: string;
  category: string;
  tags: string[];
  cover?: string | null;
  status: 'draft' | 'pending' | 'published' | 'rejected';
  reviewNote?: string;
  publishedAt?: string;
  readMinutes: number;
  views: number;
  likeCount?: number;
  liked?: boolean;
  comments?: Comment[];
  commentCount?: number;
  related?: Post[];
  createdAt: string;
  updatedAt: string;
}

export interface GalleryPhoto {
  _id: string;
  image: string;
  caption: string;
  category: string;
  status: 'pending' | 'approved' | 'rejected';
  uploadedBy?: UserRef;
  createdAt: string;
}

export interface AppNotification {
  _id: string;
  title: string;
  body?: string;
  link?: string;
  read: boolean;
  createdAt: string;
}

export interface PublicStats {
  members: number;
  trainers: number;
  programs: number;
  enrollments: number;
  averageRating: number;
  reviews: number;
  featuredTrainers: Trainer[];
  featuredPrograms: Program[];
  testimonials: (Review & { targetType: string })[];
}
