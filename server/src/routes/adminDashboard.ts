import { Router } from 'express';
import { z } from 'zod';
import { Prisma } from '../generated/prisma/client.js';
import { getPrisma } from '../lib/prisma.js';
import { requireManagerAuth } from '../middleware/requireManagerAuth.js';

const feedbackQuerySchema = z.object({
  rating: z.preprocess(
    (val) => (val === '' || val === undefined ? undefined : val),
    z.coerce.number().int().min(1).max(5).optional()
  ),
  filter: z.enum(['all', 'needs_action', 'resolved']).default('all'),
  search: z.preprocess(
    (val) => (typeof val === 'string' ? val.trim() : undefined),
    z.string().max(200).optional()
  ),
  sort: z.enum(['newest', 'oldest', 'lowest', 'highest']).default('newest'),
});

const resolveBodySchema = z.object({
  isResolved: z.boolean(),
});

function isPrismaNotFoundError(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2025';
}

export const adminDashboardRouter = Router();

adminDashboardRouter.use(requireManagerAuth);

adminDashboardRouter.get('/stats', async (_req, res, next) => {
  try {
    const prisma = getPrisma();

    const [groupedRatings, needsActionCount] = await Promise.all([
      prisma.feedback.groupBy({
        by: ['overallRating'],
        _count: { _all: true },
      }),
      prisma.feedback.count({
        where: {
          needsAction: true,
          isResolved: false,
        },
      }),
    ]);

    const ratingBreakdown: Record<1 | 2 | 3 | 4 | 5, number> = {
      5: 0,
      4: 0,
      3: 0,
      2: 0,
      1: 0,
    };

    let totalFeedback = 0;
    let ratingSum = 0;

    for (const row of groupedRatings) {
      const rating = row.overallRating;
      const count = row._count._all;
      totalFeedback += count;
      ratingSum += rating * count;

      if (rating === 1 || rating === 2 || rating === 3 || rating === 4 || rating === 5) {
        ratingBreakdown[rating] = count;
      }
    }

    const averageRating =
      totalFeedback > 0 ? Math.round((ratingSum / totalFeedback) * 10) / 10 : 0;

    res.status(200).json({
      totalFeedback,
      averageRating,
      needsActionCount,
      fiveStarCount: ratingBreakdown[5],
      ratingBreakdown,
    });
  } catch (err) {
    next(err);
  }
});

adminDashboardRouter.get('/feedback', async (req, res, next) => {
  try {
    const parsed = feedbackQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid query parameters.',
        details: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const { rating, filter, search, sort } = parsed.data;
    const where: Prisma.FeedbackWhereInput = {};

    if (rating !== undefined) {
      where.overallRating = rating;
    }

    if (filter === 'needs_action') {
      where.needsAction = true;
      where.isResolved = false;
    } else if (filter === 'resolved') {
      where.needsAction = true;
      where.isResolved = true;
    }

    if (search && search.length > 0) {
      where.comment = {
        contains: search,
        mode: 'insensitive',
      };
    }

    const orderBy: Prisma.FeedbackOrderByWithRelationInput[] =
      sort === 'oldest'
        ? [{ createdAt: 'asc' }]
        : sort === 'lowest'
          ? [{ overallRating: 'asc' }, { createdAt: 'desc' }]
          : sort === 'highest'
            ? [{ overallRating: 'desc' }, { createdAt: 'desc' }]
            : [{ createdAt: 'desc' }];

    const prisma = getPrisma();
    const [items, total] = await Promise.all([
      prisma.feedback.findMany({
        where,
        orderBy,
      }),
      prisma.feedback.count({ where }),
    ]);

    res.status(200).json({ items, total });
  } catch (err) {
    next(err);
  }
});

adminDashboardRouter.patch('/feedback/:id/resolve', async (req, res, next) => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    if (!id) {
      res.status(404).json({ error: 'Feedback entry not found.' });
      return;
    }

    const parsed = resolveBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid resolve payload.',
        details: parsed.error.flatten().fieldErrors,
      });
      return;
    }

    const prisma = getPrisma();
    const updated = await prisma.feedback.update({
      where: { id },
      data: { isResolved: parsed.data.isResolved },
    });

    res.status(200).json(updated);
  } catch (err) {
    if (isPrismaNotFoundError(err)) {
      res.status(404).json({ error: 'Feedback entry not found.' });
      return;
    }
    next(err);
  }
});

adminDashboardRouter.delete('/feedback/:id', async (req, res, next) => {
  try {
    const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    if (!id) {
      res.status(404).json({ error: 'Feedback entry not found.' });
      return;
    }

    const prisma = getPrisma();
    await prisma.feedback.delete({
      where: { id },
    });

    res.status(200).json({ success: true, id });
  } catch (err) {
    if (isPrismaNotFoundError(err)) {
      res.status(404).json({ error: 'Feedback entry not found.' });
      return;
    }
    next(err);
  }
});
