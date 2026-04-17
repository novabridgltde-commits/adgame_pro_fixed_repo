// ============================================================
// Payment Router — AdGame Pro (Flouci)
// ============================================================
import { z } from "zod";
import { router, protectedProcedure, partnerProcedure } from "../trpc.js";
import { TRPCError } from "@trpc/server";
import prisma from "../prisma.js";
import { generateFlouciPayment, verifyFlouciPayment } from "../services/flouci.js";

const PLANS = [
  { id: "starter",    name: "Starter",    price: 300,  includedCities: 3,  features: ["3 villes nationales", "Jeux illimités", "Studio pub"] },
  { id: "pro",        name: "Pro",         price: 600,  includedCities: 6,  features: ["6 villes nationales", "Social Manager", "Analytics avancés"] },
  { id: "enterprise", name: "Enterprise", price: 1200, includedCities: -1, features: ["Villes illimitées", "Support dédié", "API access"] },
];

export { PLANS };
export const PRICING_RULES = {
  BASE_PRICE: 300,
  INCLUDED_CITIES: 3,
  EXTRA_NATIONAL: 150,
  EXTRA_FOREIGN: 300,
  SOCIAL_ADDON: 50,
};

export const paymentRouter = router({

  // ── Get available plans ───────────────────────────────────────
  getPlans: protectedProcedure.query(() => PLANS),

  // ── Get current subscription ──────────────────────────────────
  getMyCurrent: protectedProcedure.query(async ({ ctx }) => {
    const sub = await prisma.subscription.findUnique({
      where: { userId: ctx.user.id },
      include: { transactions: { orderBy: { createdAt: "desc" }, take: 5 } },
    });
    if (!sub) return null;
    const plan = PLANS.find(p => p.id === sub.planId);
    return { ...sub, plan };
  }),

  // ── Initiate payment — returns Flouci checkout URL ────────────
  initiate: partnerProcedure
    .input(z.object({ planId: z.string(), adId: z.number().optional() }))
    .mutation(async ({ ctx, input }) => {
      const plan = PLANS.find(p => p.id === input.planId);
      if (!plan) throw new TRPCError({ code: "NOT_FOUND", message: "Plan introuvable" });
      const amount = plan.price;
      const description = input.adId ? `Paiement publicité #${input.adId}` : `AdGame Pro — Plan ${plan?.name || "Perso"}`;

      const clientUrl = process.env.CLIENT_URL || "http://localhost:5173";

      const tx = await prisma.paymentTransaction.create({
        data: {
          userId: ctx.user.id,
          planId: input.planId,
          amount: amount,
          status: "pending",
        },
      });

      try {
        const flouci = await generateFlouciPayment({
          amount: amount,
          orderId: tx.id.toString(),
          description: description,
          successUrl: `${clientUrl}/payment/success?txId=${tx.id}${input.adId ? `&adId=${input.adId}` : ""}`,
          failUrl:    `${clientUrl}/payment/failed?txId=${tx.id}`,
        });

        await prisma.paymentTransaction.update({
          where: { id: tx.id },
          data: { flouciPaymentId: flouci.paymentId, flouciPayUrl: flouci.payUrl },
        });

        return { payUrl: flouci.payUrl, transactionId: tx.id, paymentId: flouci.paymentId };
      } catch (err) {
        await prisma.paymentTransaction.update({
          where: { id: tx.id },
          data: { status: "failed", failureReason: err.message },
        });
        throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Erreur Flouci" });
      }
    }),

  // ── Verify payment ────────────────────────────────────────────
  verifyAfterRedirect: protectedProcedure
    .input(z.object({ transactionId: z.number(), adId: z.number().optional() }))
    .mutation(async ({ ctx, input }) => {
      const tx = await prisma.paymentTransaction.findFirst({
        where: { id: input.transactionId, userId: ctx.user.id },
      });
      if (!tx) throw new TRPCError({ code: "NOT_FOUND", message: "Transaction introuvable" });
      if (tx.status === "paid") return { success: true };

      const verification = await verifyFlouciPayment(tx.flouciPaymentId);
      if (!verification.success || verification.status !== "paid") {
        await prisma.paymentTransaction.update({ where: { id: tx.id }, data: { status: "failed" } });
        return { success: false };
      }

      // Update transaction
      await prisma.paymentTransaction.update({
        where: { id: tx.id },
        data: { status: "paid", flouciReceiptId: verification.receiptId, paidAt: new Date() }
      });

      // If it's an Ad payment, generate Invoice and update Ad status
      if (input.adId) {
        const ad = await prisma.ad.findUnique({ where: { id: input.adId } });
        if (ad) {
          const invoice = await prisma.invoice.create({
            data: {
              partnerId: ctx.user.id,
              amount: tx.amount,
              status: "paid",
              description: `Facture pour la publicité : ${ad.title}`,
              paidAt: new Date(),
              ads: { connect: { id: ad.id } }
            }
          });
          await prisma.ad.update({
            where: { id: ad.id },
            data: { paymentStatus: "paid", status: "pending", invoiceId: invoice.id }
          });
        }
      } else {
        // Plan subscription logic
        const plan = PLANS.find(p => p.id === tx.planId);
        if (plan) {
          await prisma.subscription.upsert({
            where: { userId: ctx.user.id },
            create: {
              userId: ctx.user.id,
              planId: plan.id,
              planName: plan.name,
              amount: plan.price,
              status: "active",
              nextBillingDate: new Date(Date.now() + 30 * 24 * 3600 * 1000),
              paidAt: new Date(),
            },
            update: {
              planId: plan.id,
              planName: plan.name,
              amount: plan.price,
              status: "active",
              nextBillingDate: new Date(Date.now() + 30 * 24 * 3600 * 1000),
              paidAt: new Date(),
            }
          });
        }
      }

      return { success: true };
    }),

  // ── Invoices ──────────────────────────────────────────────────
  getInvoices: partnerProcedure.query(({ ctx }) => {
    return prisma.invoice.findMany({
      where: { partnerId: ctx.user.id },
      orderBy: { createdAt: "desc" }
    });
  }),

  getInvoiceById: partnerProcedure
    .input(z.object({ id: z.number() }))
    .query(async ({ ctx, input }) => {
      const invoice = await prisma.invoice.findFirst({
        where: { id: input.id, partnerId: ctx.user.id },
        include: { ads: true }
      });
      if (!invoice) throw new TRPCError({ code: "NOT_FOUND" });
      return invoice;
    }),
});
