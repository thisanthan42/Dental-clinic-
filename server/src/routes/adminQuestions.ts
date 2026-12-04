import { Router } from 'express';
import { z } from 'zod';
import { Prisma, QuestionType } from '../generated/prisma/client.js';
import { getPrisma } from '../lib/prisma.js';
import { requireManagerAuth } from '../middleware/requireManagerAuth.js';

const createQuestionSchema = z.object({
  prompt: z
    .string()
    .trim()
    .min(1, 'Question prompt is required.')
    .max(250, 'Question prompt must be at most 250 characters.'),
  isRequired: z.boolean().default(true),
  isActive: z.boolean().default(true),
});

const updateQuestionSchema = z
  .object({
    prompt: z
      .string()
      .trim()
      .min(1, 'Question prompt cannot be empty.')
      .max(250, 'Question prompt must be at most 250 characters.')
      .optional(),
    isRequired: z.boolean().optional(),
    isActive: z.boolean().optional(),
  })
  .refine(
    (data) =>
      data.prompt !== undefined ||
      data.isRequired !== undefined ||
      data.isActive !== undefined,
    { message: 'At least one field must be provided.' }
  );

const reorderQuestionsSchema = z.object({
  orderedIds: z
    .array(z.string().min(1, 'Question ID is required.'))
    .min(1, 'At least one question ID is required.'),
});

function isPrismaNotFoundError(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025';
}

export const adminQuestionsRouter = Router();

adminQuestionsRouter.use(requireManagerAuth);

adminQuestionsRouter.get('/', async (_req, res, next) => {
  try {
    const prisma = getPrisma();
    const items = await prisma.question.findMany({
      orderBy: [{ order: 'asc' }, { createdAt: 'asc' }],
    });

    res.status(200).json({ items });
  } catch (err) {
    next(err);
  }
});

adminQuestionsRouter.post('/', async (req, res, next) => {
  try {
    const parsed = createQuestionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid question payload.',
        details: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const prisma = getPrisma();
    const { prompt, isRequired, isActive } = parsed.data;

    // Unlimited questions allowed; compute next order directly without interactive $transaction.
    const aggregate = await prisma.question.aggregate({
      _max: { order: true },
    });
    const nextOrder = (aggregate._max.order ?? 0) + 1;

    const created = await prisma.question.create({
      data: {
        prompt,
        type: QuestionType.RATING_5,
        isRequired,
        isActive,
        order: nextOrder,
      },
    });

    res.status(201).json(created);
  } catch (err) {
    next(err);
  }
});

// Defined before /:id so Express does not match "reorder" as an :id parameter.
adminQuestionsRouter.patch('/reorder', async (req, res, next) => {
  try {
    const parsed = reorderQuestionsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid reorder payload.',
        details: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const { orderedIds } = parsed.data;
    if (new Set(orderedIds).size !== orderedIds.length) {
      res.status(400).json({
        error: 'Duplicate question IDs are not allowed in orderedIds.',
      });
      return;
    }

    const prisma = getPrisma();

    // Update all questions concurrently without interactive $transaction to avoid remote timeouts.
    const updated = await Promise.all(
      orderedIds.map((id, index) =>
        prisma.question.update({
          where: { id },
          data: { order: index + 1 },
        })
      )
    );

    updated.sort((a, b) => a.order - b.order);
    res.status(200).json({ items: updated });
  } catch (err) {
    if (isPrismaNotFoundError(err)) {
      res.status(404).json({
        error: 'One or more question IDs could not be found.',
      });
      return;
    }
    next(err);
  }
});

adminQuestionsRouter.patch('/:id', async (req, res, next) => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    if (!id) {
      res.status(404).json({ error: 'Question not found.' });
      return;
    }

    const parsed = updateQuestionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid question update payload.',
        details: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const prisma = getPrisma();
    const updated = await prisma.question.update({
      where: { id },
      data: {
        ...(parsed.data.prompt !== undefined ? { prompt: parsed.data.prompt } : {}),
        ...(parsed.data.isRequired !== undefined
          ? { isRequired: parsed.data.isRequired }
          : {}),
        ...(parsed.data.isActive !== undefined ? { isActive: parsed.data.isActive } : {}),
      },
    });

    res.status(200).json(updated);
  } catch (err) {
    if (isPrismaNotFoundError(err)) {
      res.status(404).json({ error: 'Question not found.' });
      return;
    }
    next(err);
  }
});

adminQuestionsRouter.delete('/:id', async (req, res, next) => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    if (!id) {
      res.status(404).json({ error: 'Question not found.' });
      return;
    }

    const prisma = getPrisma();
    await prisma.question.delete({
      where: { id },
    });

    res.status(200).json({ success: true, id });
  } catch (err) {
    if (isPrismaNotFoundError(err)) {
      res.status(404).json({ error: 'Question not found.' });
      return;
    }
    next(err);
  }
});
