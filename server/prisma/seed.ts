import 'dotenv/config';
import { QuestionType } from '../src/generated/prisma/client.js';
import { createPrismaClient } from '../src/lib/prisma.js';

interface SeedAnswer {
  questionId: string;
  questionPrompt: string;
  answer: number;
}

const DEFAULT_QUESTIONS: Array<{
  prompt: string;
  type: QuestionType;
  isRequired: boolean;
  isActive: boolean;
  order: number;
}> = [
  {
    prompt: 'Clinic Cleanliness & Hygiene',
    type: QuestionType.RATING_5,
    isRequired: true,
    isActive: true,
    order: 1,
  },
  {
    prompt: 'Comfort During Treatment',
    type: QuestionType.RATING_5,
    isRequired: true,
    isActive: true,
    order: 2,
  },
  {
    prompt: "Doctor's Explanation & Clarity",
    type: QuestionType.RATING_5,
    isRequired: true,
    isActive: true,
    order: 3,
  },
  {
    prompt: 'Waiting Time',
    type: QuestionType.RATING_5,
    isRequired: true,
    isActive: true,
    order: 4,
  },
  {
    prompt: 'Staff Friendliness & Care',
    type: QuestionType.RATING_5,
    isRequired: true,
    isActive: true,
    order: 5,
  },
];

// Maps Step 1 initial prompts to Step 2 canonical RATING_5 questions for one-time sync.
const LEGACY_PROMPT_TO_INDEX: Record<string, number> = {
  'How clean and hygienic did you find our clinic and equipment?': 0,
  'How gentle and comfortable was your dental treatment?': 1,
  'Did the dentist explain your diagnosis and treatment clearly?': 2,
  'How satisfied were you with the waiting time?': 3,
  'How friendly and helpful was our front-desk and nursing staff?': 4,
};

async function main() {
  const prisma = createPrismaClient();

  try {
    const existingQuestions = await prisma.question.findMany({
      orderBy: { order: 'asc' },
    });

    if (existingQuestions.length === 0) {
      await prisma.question.createMany({
        data: DEFAULT_QUESTIONS,
      });
      console.log(`Seeded ${DEFAULT_QUESTIONS.length} default dental clinic questions.`);
    } else {
      let syncedCount = 0;
      for (const existing of existingQuestions) {
        const targetIndex = LEGACY_PROMPT_TO_INDEX[existing.prompt];
        if (targetIndex !== undefined) {
          const target = DEFAULT_QUESTIONS[targetIndex];
          await prisma.question.update({
            where: { id: existing.id },
            data: {
              prompt: target.prompt,
              type: target.type,
              isRequired: target.isRequired,
              isActive: target.isActive,
              order: target.order,
            },
          });
          syncedCount += 1;
        }
      }

      if (syncedCount > 0) {
        console.log(`Synced ${syncedCount} default questions to Step 2 RATING_5 prompts.`);
      } else {
        console.log(
          `Questions already present (${existingQuestions.length}); skipping question seed.`
        );
      }
    }

    const questions = await prisma.question.findMany({
      orderBy: { order: 'asc' },
    });

    const existingFeedbackCount = await prisma.feedback.count();
    if (existingFeedbackCount === 0) {
      const buildAnswers = (values: number[]): SeedAnswer[] =>
        questions.map((question, index) => ({
          questionId: question.id,
          questionPrompt: question.prompt,
          answer: values[index] ?? 5,
        }));

      const sampleFeedbacks = [
        {
          overallRating: 5,
          comment:
            'Dr. Patel explained every step of my root canal and made sure I felt zero pain. Spotless treatment room!',
          patientName: 'Sarah Jenkins',
          contactInfo: 'sarah.jenkins@example.com',
          isResolved: false,
          answers: buildAnswers([5, 5, 5, 5, 5]),
        },
        {
          overallRating: 5,
          comment:
            'Quick check-in, warm front-desk team, and thorough teeth cleaning. Best dental visit I have had.',
          patientName: 'Marcus Chen',
          contactInfo: '(555) 234-8891',
          isResolved: false,
          answers: buildAnswers([5, 5, 5, 4, 5]),
        },
        {
          overallRating: 4,
          comment:
            'Very gentle hygienist and modern equipment. Waited about 15 minutes past my appointment time, otherwise great.',
          patientName: 'Priya Nair',
          contactInfo: null,
          isResolved: false,
          answers: buildAnswers([5, 5, 5, 3, 4]),
        },
        {
          overallRating: 3,
          comment:
            'Treatment itself was fine, though billing options and follow-up care instructions felt rushed at checkout.',
          patientName: 'David Alvarez',
          contactInfo: 'd.alvarez@example.com',
          isResolved: true,
          answers: buildAnswers([4, 4, 3, 3, 3]),
        },
        {
          overallRating: 2,
          comment:
            'I waited 40 minutes in the lobby without an update and still had lingering sensitivity after the filling.',
          patientName: 'Hannah Brooks',
          contactInfo: '(555) 871-4420',
          isResolved: false,
          answers: buildAnswers([4, 2, 2, 1, 3]),
        },
        {
          overallRating: 1,
          comment:
            'Appointment was delayed by an hour and I felt uncomfortable during the extraction. Please have someone call me.',
          patientName: 'Robert Miller',
          contactInfo: 'robert.miller@example.com',
          isResolved: false,
          answers: buildAnswers([3, 1, 2, 1, 2]),
        },
      ];

      await prisma.feedback.createMany({
        data: sampleFeedbacks.map((entry) => ({
          overallRating: entry.overallRating,
          comment: entry.comment,
          patientName: entry.patientName,
          contactInfo: entry.contactInfo,
          needsAction: entry.overallRating <= 3,
          isResolved: entry.isResolved,
          answers: entry.answers as unknown as object[],
        })),
      });

      console.log(`Seeded ${sampleFeedbacks.length} sample patient feedback entries.`);
    } else {
      console.log(
        `Feedback entries already present (${existingFeedbackCount}); skipping feedback seed.`
      );
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('Failed to seed database:', err);
  process.exit(1);
});
