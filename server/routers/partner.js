import { z } from "zod";
import { router, partnerProcedure, publicProcedure } from "../trpc.js";
import { TRPCError } from "@trpc/server";
import prisma from "../prisma.js";

export const partnerRouter = router({
  // ── GET public profile ────────────────────────────────────────
  getPublicProfile: publicProcedure
    .input(z.object({ partnerId: z.number() }))
    .query(async ({ input }) => {
      const profile = await prisma.partner.findUnique({
        where: { id: input.partnerId },
        include: { user: { select: { name: true, email: true } } }
      });
      if (!profile) throw new TRPCError({ code: "NOT_FOUND", message: "Profil non trouvé" });
      return profile;
    }),

  // ── GET current partner profile ───────────────────────────────
  getMine: partnerProcedure.query(async ({ ctx }) => {
    const profile = await prisma.partner.findUnique({
      where: { userId: ctx.user.id }
    });
    if (!profile) throw new TRPCError({ code: "NOT_FOUND" });
    return profile;
  }),

  // ── PUT update profile ────────────────────────────────────────
  updateProfile: partnerProcedure
    .input(z.object({
      businessName: z.string().min(2).optional(),
      businessType: z.string().optional(),
      description: z.string().optional(),
      tagline: z.string().optional(),
      address: z.string().optional(),
      latitude: z.number().optional(),
      longitude: z.number().optional(),
      openingHours: z.any().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      return prisma.partner.update({
        where: { userId: ctx.user.id },
        data: input
      });
    }),

  // ── POST add photo ────────────────────────────────────────────
  addPhoto: partnerProcedure
    .input(z.object({ url: z.string().url() }))
    .mutation(async ({ ctx, input }) => {
      const profile = await prisma.partner.findUnique({ where: { userId: ctx.user.id } });
      const photos = Array.isArray(profile.photos) ? profile.photos : [];
      return prisma.partner.update({
        where: { userId: ctx.user.id },
        data: { photos: [...photos, input.url] }
      });
    }),

  // ── DELETE photo ──────────────────────────────────────────────
  deletePhoto: partnerProcedure
    .input(z.object({ url: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const profile = await prisma.partner.findUnique({ where: { userId: ctx.user.id } });
      const photos = Array.isArray(profile.photos) ? profile.photos.filter(p => p !== input.url) : [];
      return prisma.partner.update({
        where: { userId: ctx.user.id },
        data: { photos }
      });
    }),

  // ── POST add service ──────────────────────────────────────────
  addService: partnerProcedure
    .input(z.object({ name: z.string(), price: z.number().optional(), description: z.string().optional() }))
    .mutation(async ({ ctx, input }) => {
      const profile = await prisma.partner.findUnique({ where: { userId: ctx.user.id } });
      const services = Array.isArray(profile.services) ? profile.services : [];
      return prisma.partner.update({
        where: { userId: ctx.user.id },
        data: { services: [...services, { ...input, id: Date.now().toString() }] }
      });
    }),

  // ── DELETE service ────────────────────────────────────────────
  deleteService: partnerProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const profile = await prisma.partner.findUnique({ where: { userId: ctx.user.id } });
      const services = Array.isArray(profile.services) ? profile.services.filter(s => s.id !== input.id) : [];
      return prisma.partner.update({
        where: { userId: ctx.user.id },
        data: { services }
      });
    }),
});
