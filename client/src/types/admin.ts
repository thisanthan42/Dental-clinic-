export interface AdminStats {
  totalFeedback: number;
  averageRating: number;
  needsActionCount: number;
  fiveStarCount: number;
  ratingBreakdown: Record<'1' | '2' | '3' | '4' | '5', number>;
}

export interface FeedbackAnswerSnapshot {
  questionId: string;
  questionPrompt: string;
  answer: number | string;
}

export interface AdminFeedbackItem {
  id: string;
  overallRating: number;
  comment: string | null;
  patientName: string | null;
  contactInfo: string | null;
  needsAction: boolean;
  isResolved: boolean;
  answers: FeedbackAnswerSnapshot[];
  createdAt: string;
}

export interface AdminQuestion {
  id: string;
  prompt: string;
  type: 'RATING_5' | 'YES_NO' | 'TEXT';
  isRequired: boolean;
  isActive: boolean;
  order: number;
  createdAt: string;
  updatedAt: string;
}
