import { z } from "zod";
import { router, publicProcedure, protectedProcedure, partnerProcedure } from "../trpc.js";
import { TRPCError } from "@trpc/server";
import prisma from "../prisma.js";

export const gamesRouter = router({
  // ── POST create game ──────────────────────────────────────────
  create: partnerProcedure
    .input(z.object({
      title: z.string().min(2),
      type: z.enum(["qr_code", "lucky_draw", "treasure_hunt", "advent_calendar", "photo_contest", "wheel", "quiz", "scratch", "memory", "vote"]),
      config: z.any().default({}),
      startDate: z.date(),
      endDate: z.date(),
    }))
    .mutation(async ({ ctx, input }) => {
      return prisma.game.create({
        data: {
          ...input,
          partnerId: ctx.user.id,
          status: "pending",
          isActive: true
        }
      });
    }),

  // ── PUT update game ───────────────────────────────────────────
  update: partnerProcedure
    .input(z.object({
      id: z.number(),
      title: z.string().optional(),
      config: z.any().optional(),
      isActive: z.boolean().optional(),
      status: z.enum(["pending", "active", "rejected", "completed"]).optional()
    }))
    .mutation(async ({ ctx, input }) => {
      const { id, ...data } = input;
      const game = await prisma.game.findFirst({ where: { id, partnerId: ctx.user.id } });
      if (!game) throw new TRPCError({ code: "NOT_FOUND" });
      return prisma.game.update({ where: { id }, data });
    }),

  // ── GET my games with cursor pagination ───────────────────────
  getMine: partnerProcedure
    .input(z.object({
      limit: z.number().min(1).max(100).default(20),
      cursor: z.number().optional()
    }))
    .query(async ({ ctx, input }) => {
      const items = await prisma.game.findMany({
        take: input.limit + 1,
        where: { partnerId: ctx.user.id },
        cursor: input.cursor ? { id: input.cursor } : undefined,
        orderBy: { id: "desc" }
      });

      let nextCursor = undefined;
      if (items.length > input.limit) {
        const nextItem = items.pop();
        nextCursor = nextItem.id;
      }

      return { items, nextCursor };
    }),

  // ── POST play game ────────────────────────────────────────────
  play: protectedProcedure
    .input(z.object({ gameId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const game = await prisma.game.findUnique({ where: { id: input.gameId } });
      if (!game || !game.isActive) throw new TRPCError({ code: "BAD_REQUEST", message: "Jeu non disponible" });

      // Validation backend obligatoire : vérifier si l'utilisateur a déjà joué aujourd'hui
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const existing = await prisma.participation.findFirst({
        where: { userId: ctx.user.id, gameId: input.gameId, createdAt: { gte: today } }
      });
      if (existing) throw new TRPCError({ code: "BAD_REQUEST", message: "Vous avez déjà joué aujourd'hui" });

      return prisma.participation.create({
        data: {
          userId: ctx.user.id,
          gameId: input.gameId,
          status: "pending",
          participationNumber: `PLAY-${Date.now()}`
        }
      });
    }),

  // ── POST trigger lucky draw ───────────────────────────────────
  triggerLuckyDraw: partnerProcedure
    .input(z.object({ gameId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const game = await prisma.game.findFirst({
        where: { id: input.gameId, partnerId: ctx.user.id, type: "lucky_draw" }
      });
      if (!game) throw new TRPCError({ code: "NOT_FOUND" });

      const participations = await prisma.participation.findMany({
        where: { gameId: game.id, status: "pending" },
        include: { user: true }
      });

      if (participations.length === 0) throw new TRPCError({ code: "BAD_REQUEST", message: "Aucun participant" });

      const winner = participations[Math.floor(Math.random() * participations.length)];
      
      await prisma.$transaction([
        prisma.participation.update({ where: { id: winner.id }, data: { status: "won" } }),
        prisma.luckyDrawResult.create({
          data: { gameId: game.id, userId: winner.userId, lotWon: "Grand Prix" }
        }),
        prisma.game.update({ where: { id: game.id }, data: { status: "completed" } })
      ]);

      return { winner: winner.user };
    }),
  // ── GET game by ID ────────────────────────────────────────────
  getById: publicProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ input }) => {
      const game = await prisma.game.findUnique({
        where: { id: input.id },
        include: { gameCities: { include: { city: true } } }
      });
      if (!game) throw new TRPCError({ code: "NOT_FOUND", message: "Jeu introuvable" });
      return game;
    }),

  // ── POST participate (lucky_draw / general) ───────────────────
  participate: protectedProcedure
    .input(z.object({
      gameId: z.number(),
      name: z.string().optional(),
      email: z.string().email().optional(),
      phone: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const game = await prisma.game.findUnique({ where: { id: input.gameId } });
      if (!game || !game.isActive) throw new TRPCError({ code: "BAD_REQUEST", message: "Jeu non disponible" });

      const participationNumber = `ADG-${Date.now()}-${Math.floor(Math.random() * 9000 + 1000)}`;
      const points = game.pointsOnParticipation ?? 10;

      const [participation] = await prisma.$transaction([
        prisma.participation.create({
          data: {
            userId: ctx.user.id,
            gameId: game.id,
            status: "pending",
            participationNumber,
            pointsEarned: points,
          }
        }),
        prisma.game.update({
          where: { id: game.id },
          data: { totalParticipations: { increment: 1 } }
        }),
        prisma.user.update({
          where: { id: ctx.user.id },
          data: {
            adCoins: { increment: points },
            totalEarned: { increment: points },
          }
        }),
      ]);

      return participation;
    }),

  // ── GET lucky draw result ─────────────────────────────────────
  getLuckyDrawResult: publicProcedure
    .input(z.object({ gameId: z.number() }))
    .query(async ({ input }) => {
      const result = await prisma.luckyDrawResult.findFirst({
        where: { gameId: input.gameId },
        orderBy: { id: "desc" }
      });
      if (!result) return null;
      return { ...result, winnersJson: result.winnersJson ?? [] };
    }),

  // ── POST submit photo (photo_contest) ─────────────────────────
  submitPhoto: protectedProcedure
    .input(z.object({
      gameId: z.number(),
      photoBase64: z.string().min(10),
      caption: z.string().min(1).max(500),
    }))
    .mutation(async ({ ctx, input }) => {
      const game = await prisma.game.findUnique({ where: { id: input.gameId } });
      if (!game || game.type !== "photo_contest" || !game.isActive)
        throw new TRPCError({ code: "BAD_REQUEST", message: "Concours photo non disponible" });

      const participationNumber = `PHOTO-${Date.now()}-${Math.floor(Math.random() * 9000 + 1000)}`;
      const points = game.pointsOnParticipation ?? 10;

      const [participation] = await prisma.$transaction([
        prisma.participation.create({
          data: {
            userId: ctx.user.id,
            gameId: game.id,
            status: "pending",
            participationNumber,
            qrScreenshot: input.photoBase64,
            pointsEarned: points,
          }
        }),
        prisma.game.update({
          where: { id: game.id },
          data: { totalParticipations: { increment: 1 } }
        }),
        prisma.user.update({
          where: { id: ctx.user.id },
          data: {
            adCoins: { increment: points },
            totalEarned: { increment: points },
          }
        }),
      ]);

      return { participationNumber, pointsEarned: points };
    }),

  // ── GET active games (public) ─────────────────────────────
  listActive: publicProcedure
    .input(z.object({
      limit: z.number().min(1).max(50).default(10),
      type: z.string().optional(),
    }))
    .query(async ({ input }) => {
      const where = {
        isActive: true,
        status: { in: ["active", "pending"] },
        ...(input.type ? { type: input.type } : {}),
      };
      const items = await prisma.game.findMany({
        where,
        take: input.limit,
        orderBy: { createdAt: "desc" },
        include: { gameCities: { include: { city: true } } }
      });
      return { items };
    }),

  // ── GET games for partner (créateur de contenu) ──
  listByPartner: protectedProcedure
    .input(z.object({
      limit: z.number().min(1).max(100).default(20),
      cursor: z.number().optional(),
    }))
    .query(async ({ ctx, input }) => {
      const items = await prisma.game.findMany({
        take: input.limit + 1,
        where: { partnerId: ctx.user.id },
        cursor: input.cursor ? { id: input.cursor } : undefined,
        orderBy: { id: "desc" },
        include: { gameCities: { include: { city: true } } },
      });
      let nextCursor = undefined;
      if (items.length > input.limit) {
        nextCursor = items.pop().id;
      }
      return { items, nextCursor };
    }),

  myParticipations: protectedProcedure.query(async ({ ctx }) => {
    return prisma.participation.findMany({
      where: { userId: ctx.user.id },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        game: { select: { id: true, title: true, type: true } },
      },
    });
  }),

});
