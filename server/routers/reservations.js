import { z } from "zod";
import { router, protectedProcedure, partnerProcedure } from "../trpc.js";
import { TRPCError } from "@trpc/server";
import prisma from "../prisma.js";

export const reservationsRouter = router({
  list: protectedProcedure
    .query(async ({ ctx }) => {
      if (ctx.user.role === "partner") {
        return prisma.reservation.findMany({
          where: { partnerId: ctx.partner.id },
          orderBy: { date: "desc" },
          take: 50,
          include: { user: { select: { name: true, email: true, phone: true } } }
        });
      }
      return prisma.reservation.findMany({
        where: { userId: ctx.user.id },
        orderBy: { date: "desc" },
        take: 50,
        include: { partner: { select: { businessName: true, address: true } } }
      });
    }),

  getByPartner: partnerProcedure
    .input(z.object({
      limit: z.number().min(1).max(100).default(20),
      cursor: z.number().optional()
    }))
    .query(async ({ ctx, input }) => {
      const items = await prisma.reservation.findMany({
        take: input.limit + 1,
        where: { partnerId: ctx.partner.id },
        cursor: input.cursor ? { id: input.cursor } : undefined,
        orderBy: { date: "desc" },
        include: { user: { select: { name: true, email: true, phone: true } } }
      });

      let nextCursor = undefined;
      if (items.length > input.limit) {
        const nextItem = items.pop();
        nextCursor = nextItem.id;
      }

      return { items, nextCursor };
    }),

  updateStatus: partnerProcedure
    .input(z.object({
      id: z.number(),
      status: z.enum(["pending", "confirmed", "cancelled"])
    }))
    .mutation(async ({ ctx, input }) => {
      const reservation = await prisma.reservation.findFirst({
        where: { id: input.id, partnerId: ctx.partner.id }
      });
      if (!reservation) throw new TRPCError({ code: "NOT_FOUND" });

      return prisma.reservation.update({
        where: { id: input.id },
        data: { status: input.status }
      });
    }),

  create: protectedProcedure
    .input(z.object({
      partnerId: z.number(),
      date: z.date(),
      service: z.string().optional()
    }))
    .mutation(async ({ ctx, input }) => {
      const partner = await prisma.partner.findUnique({ where: { id: input.partnerId } });
      if (!partner) throw new TRPCError({ code: "NOT_FOUND", message: "Partenaire non trouvé" });

      return prisma.reservation.create({
        data: {
          partnerId: input.partnerId,
          userId: ctx.user.id,
          date: input.date,
          service: input.service,
          status: "pending"
        }
      });
    }),
});
