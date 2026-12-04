import { Router } from 'express';
import { z } from 'zod';
import { getPrisma } from '../lib/prisma.js';

const optionalTrimmedString = (maxLength: number, label: string) =>
  z
    .string()
    .trim()
    .max(maxLength, `${label} must be at most ${maxLength} characters.`)
    .optional()
    .transform((value) => (value && value.length > 0 ? value : null));

const answerItemSchema = z.object({
  questionId: z.string().min(1, 'Question ID is required.'),
  answer: z
    .number()
    .int('Rating must be a whole number.')
    .min(1, 'Rating must be between 1 and 5.')
    .max(5, 'Rating must be between 1 and 5.'),
});

const submitFeedbackSchema = z.object({
  overallRating: z
    .number()
    .int('Overall rating must be a whole number.')
    .min(1, 'Overall rating must be between 1 and 5.')
    .max(5, 'Overall rating must be between 1 and 5.'),
  answers: z.array(answerItemSchema).default([]),
  comment: optionalTrimmedString(2000, 'Comment'),
  patientName: optionalTrimmedString(120, 'Name'),
  contactInfo: optionalTrimmedString(160, 'Contact info'),
});

export const publicFeedbackRouter = Router();

publicFeedbackRouter.get('/questions/public', async (_req, res, next) => {
  try {
    const prisma = getPrisma();
    const questions = await prisma.question.findMany({
      where: { isActive: true },
      orderBy: { order: 'asc' },
      select: {
        id: true,
        prompt: true,
        type: true,
        isRequired: true,
        isActive: true,
        order: true,
      },
    });

    res.status(200).json({ questions });
  } catch (err) {
    next(err);
  }
});

publicFeedbackRouter.post('/feedback', async (req, res, next) => {
  try {
    const parsed = submitFeedbackSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Please check your feedback submission and try again.',
        details: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const { overallRating, answers, comment, patientName, contactInfo } = parsed.data;
    const prisma = getPrisma();

    const activeQuestions = await prisma.question.findMany({
      where: { isActive: true },
      orderBy: { order: 'asc' },
      select: {
        id: true,
        prompt: true,
        isRequired: true,
      },
    });

    const activeQuestionMap = new Map(activeQuestions.map((q) => [q.id, q]));
    const submittedAnswerMap = new Map<string, number>();

    for (const item of answers) {
      if (!activeQuestionMap.has(item.questionId)) {
        res.status(400).json({
          error: 'One or more answered questions are no longer active.',
        });
        return;
      }
      submittedAnswerMap.set(item.questionId, item.answer);
    }

    const missingRequired = activeQuestions.filter(
      (question) => question.isRequired && !submittedAnswerMap.has(question.id)
    );

    if (missingRequired.length > 0) {
      res.status(400).json({
        error: 'Please answer all required questions before submitting.',
        missingQuestionIds: missingRequired.map((q) => q.id),
      });
      return;
    }

    // Preserve active question order and snapshot each prompt for historical integrity.
    const answerSnapshots = activeQuestions
      .filter((question) => submittedAnswerMap.has(question.id))
      .map((question) => ({
        questionId: question.id,
        questionPrompt: question.prompt,
        answer: submittedAnswerMap.get(question.id)!,
      }));

    const created = await prisma.feedback.create({
      data: {
        overallRating,
        comment,
        patientName,
        contactInfo,
        needsAction: overallRating <= 3,
        isResolved: false,
        answers: answerSnapshots,
      },
      select: {
        id: true,
      },
    });

    res.status(201).json({
      success: true,
      id: created.id,
    });
  } catch (err) {
    next(err);
  }
});
