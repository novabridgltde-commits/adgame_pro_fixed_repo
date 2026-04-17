import { z } from "zod";
import { router, partnerProcedure } from "../trpc.js";
import { TRPCError } from "@trpc/server";
import prisma from "../prisma.js";

export const invoiceRouter = router({
  // ── GET my invoices ───────────────────────────────────────────
  getMine: partnerProcedure
    .input(z.object({
      limit: z.number().min(1).max(100).default(20),
      cursor: z.number().optional()
    }))
    .query(async ({ ctx, input }) => {
      const items = await prisma.invoice.findMany({
        take: input.limit + 1,
        where: { partnerId: ctx.user.id },
        cursor: input.cursor ? { id: input.cursor } : undefined,
        orderBy: { createdAt: "desc" }
      });

      let nextCursor = undefined;
      if (items.length > input.limit) {
        const nextItem = items.pop();
        nextCursor = nextItem.id;
      }

      return { items, nextCursor };
    }),

  // ── POST generate invoice for an ad ───────────────────────────
  generate: partnerProcedure
    .input(z.object({ adId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const ad = await prisma.ad.findFirst({
        where: { id: input.adId, partnerId: ctx.user.id }
      });
      if (!ad) throw new TRPCError({ code: "NOT_FOUND" });
      if (ad.totalPrice === 0) throw new TRPCError({ code: "BAD_REQUEST", message: "Publicité gratuite" });

      return prisma.invoice.create({
        data: {
          partnerId: ctx.user.id,
          amount: ad.totalPrice,
          status: "pending",
          description: `Facture pour la publicité : ${ad.title}`,
          ads: { connect: { id: ad.id } }
        }
      });
    }),

  // ── GET download invoice (Mock URL for now) ───────────────────
  download: partnerProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ ctx, input }) => {
      const invoice = await prisma.invoice.findFirst({
        where: { id: input.id, partnerId: ctx.user.id }
      });
      if (!invoice) throw new TRPCError({ code: "NOT_FOUND" });
      
      return { downloadUrl: `/api/invoices/${invoice.id}/download` };
    }),
});
