/**
 * AdGame Pro — Social Router (tRPC)
 * Remplace socialAddonRouter avec système complet :
 * BYOK · Génération IA · Publication réelle · Analytics · Auto-Reply
 */

import { router, partnerProcedure, protectedProcedure } from "../trpc.js";
import { z } from "zod";
import prisma from "../prisma.js";
import {
  getBYOKStatus,
  saveBYOKKeys,
  validateAllKeys,
} from "../services/byokManager.js";
import {
  generatePostContent,
  generatePostImage,
  scrapeWebsite,
  buildBrandPrompt,
  clearPromptCache,
} from "../services/socialService.js";
import { clearAutoReplyCache } from "../services/autoReplyService.js";

// ─────────────────────────────────────────────
// BYOK — Gestion des clés API
// ─────────────────────────────────────────────

export const socialRouter = router({

  // Statut addon (backward compat)
  getStatus: protectedProcedure.query(async ({ ctx }) => {
    const profile = await prisma.partner.findUnique({
      where: { userId: ctx.user.id },
      select: { openaiKey: true, facebook: true },
    });
    const config = await prisma.autoReplyConfig.findFirst({
      where: { partner: { userId: ctx.user.id } },
    });
    return {
      isActive: !!(profile?.facebook === "active" || profile?.openaiKey),
      hasOpenAiKey: !!profile?.openaiKey,
      price: 50,
      activeUntil: null,
      openaiKeyValid: config?.openaiKeyValid ?? false,
      facebookKeyValid: config?.facebookKeyValid ?? false,
      whatsappKeyValid: config?.whatsappKeyValid ?? false,
      tiktokKeyValid: config?.tiktokKeyValid ?? false,
    };
  }),

  activate: partnerProcedure.mutation(async ({ ctx }) => {
    await prisma.partner.update({
      where: { userId: ctx.user.id },
      data: { facebook: "active" },
    });
    return { success: true };
  }),

  deactivate: partnerProcedure.mutation(async ({ ctx }) => {
    await prisma.partner.update({
      where: { userId: ctx.user.id },
      data: { facebook: null },
    });
    return { success: true };
  }),

  // ── BYOK Keys ──────────────────────────────────────────────

  /**
   * Récupère le statut de toutes les clés (masquées, validité, placeholders)
   */
  getBYOKStatus: partnerProcedure.query(async ({ ctx }) => {
    const profile = await prisma.partner.findUnique({
      where: { userId: ctx.user.id },
      select: { id: true },
    });
    if (!profile) throw new Error("Profil partenaire non trouvé");
    return getBYOKStatus(profile.id);
  }),

  /**
   * Sauvegarde les clés API (chiffrées AES-256)
   */
  saveBYOKKeys: partnerProcedure
    .input(z.object({
      openaiKey: z.string().optional(),
      wabaPhoneNumberId: z.string().optional(),
      wabaAccessToken: z.string().optional(),
      whatsappVerifyToken: z.string().optional(),
      facebookPageToken: z.string().optional(),
      facebookPageId: z.string().optional(),
      instagramAccountId: z.string().optional(),
      tiktokAccessToken: z.string().optional(),
      tiktokOpenId: z.string().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const profile = await prisma.partner.findUnique({
        where: { userId: ctx.user.id },
        select: { id: true },
      });
      if (!profile) throw new Error("Profil partenaire non trouvé");

      await saveBYOKKeys(profile.id, input);

      // Invalider les caches prompt
      clearPromptCache(profile.id);
      clearAutoReplyCache(profile.id);

      return { success: true };
    }),

  /**
   * Supprime une clé spécifique
   */
  deleteBYOKKey: partnerProcedure
    .input(z.object({
      key: z.enum(["openaiKey", "wabaAccessToken", "facebookPageToken", "tiktokAccessToken"]),
    }))
    .mutation(async ({ ctx, input }) => {
      const profile = await prisma.partner.findUnique({
        where: { userId: ctx.user.id },
        select: { id: true },
      });
      if (!profile) throw new Error("Profil non trouvé");

      if (input.key === "openaiKey") {
        await prisma.partner.update({
          where: { id: profile.id },
          data: { openaiKey: null },
        });
      } else {
        const configField = { [input.key]: null };
        if (input.key === "facebookPageToken") {
          configField.facebookKeyValid = false;
        } else if (input.key === "wabaAccessToken") {
          configField.whatsappKeyValid = false;
        } else if (input.key === "tiktokAccessToken") {
          configField.tiktokKeyValid = false;
        }
        await prisma.autoReplyConfig.updateMany({
          where: { partner: { userId: ctx.user.id } },
          data: configField,
        });
      }

      clearPromptCache(profile.id);
      return { success: true };
    }),

  /**
   * Teste toutes les clés contre leurs APIs respectives
   */
  validateKeys: partnerProcedure.mutation(async ({ ctx }) => {
    const profile = await prisma.partner.findUnique({
      where: { userId: ctx.user.id },
      select: { id: true },
    });
    if (!profile) throw new Error("Profil non trouvé");
    const status = await validateAllKeys(profile.id);
    return status;
  }),

  // ── Prompt Engine / Config de marque ─────────────────────────

  /**
   * Récupère la configuration complète du prompt engine
   */
  getBrandConfig: partnerProcedure.query(async ({ ctx }) => {
    const profile = await prisma.partner.findUnique({
      where: { userId: ctx.user.id },
      select: { id: true, businessName: true, businessType: true, phone: true, website: true, description: true },
    });
    if (!profile) return null;

    const config = await prisma.autoReplyConfig.findUnique({
      where: { partnerId: profile.id },
    });

    return {
      // Identité
      brandName: config?.brandName || profile.businessName,
      aiRole: config?.aiRole || "assistant virtuel",
      aiMission: config?.aiMission || "",
      tone: config?.tone || "friendly",
      language: config?.language || "auto",
      // Contact
      phoneNumber: config?.phoneNumber || profile.phone || "",
      email: config?.email || "",
      address: config?.address || "",
      businessHours: config?.businessHours || "",
      escalationMessage: config?.escalationMessage || "",
      // Contenu
      websiteUrl: config?.websiteUrl || profile.website || "",
      scrapedContent: config?.scrapedContent || profile.description || "",
      customPricing: config?.customPricing || "",
      faqItems: Array.isArray(config?.faqJson) ? config.faqJson : [],
      customInstructions: config?.customInstructions || "",
      // Canaux activés
      whatsappEnabled: config?.whatsappEnabled || false,
      messengerEnabled: config?.messengerEnabled || false,
      instagramDmEnabled: config?.instagramDmEnabled || false,
      instagramCmtEnabled: config?.instagramCmtEnabled || false,
      tiktokCmtEnabled: config?.tiktokCmtEnabled || false,
    };
  }),

  /**
   * Sauvegarde la configuration du prompt engine + canaux
   */
  saveBrandConfig: partnerProcedure
    .input(z.object({
      brandName: z.string().optional(),
      aiRole: z.string().optional(),
      aiMission: z.string().max(2000).optional(),
      tone: z.enum(["formal", "friendly", "dynamic", "luxury"]).optional(),
      language: z.enum(["auto", "fr", "ar", "dar", "tun", "alg", "en"]).optional(),
      phoneNumber: z.string().optional(),
      email: z.string().optional(),
      address: z.string().optional(),
      businessHours: z.string().optional(),
      escalationMessage: z.string().optional(),
      websiteUrl: z.string().optional(),
      scrapedContent: z.string().max(5000).optional(),
      customPricing: z.string().max(2000).optional(),
      faqItems: z.array(z.object({ question: z.string(), answer: z.string() })).max(20).optional(),
      customInstructions: z.string().max(3000).optional(),
      // Canaux
      whatsappEnabled: z.boolean().optional(),
      messengerEnabled: z.boolean().optional(),
      instagramDmEnabled: z.boolean().optional(),
      instagramCmtEnabled: z.boolean().optional(),
      tiktokCmtEnabled: z.boolean().optional(),
    }))
    .mutation(async ({ ctx, input }) => {
      const profile = await prisma.partner.findUnique({
        where: { userId: ctx.user.id },
        select: { id: true },
      });
      if (!profile) throw new Error("Profil non trouvé");

      const { faqItems, ...rest } = input;
      await prisma.autoReplyConfig.upsert({
        where: { partnerId: profile.id },
        update: {
          ...rest,
          ...(faqItems !== undefined ? { faqJson: faqItems } : {}),
        },
        create: {
          partnerId: profile.id,
          ...rest,
          ...(faqItems !== undefined ? { faqJson: faqItems } : {}),
        },
      });

      clearPromptCache(profile.id);
      clearAutoReplyCache(profile.id);
      return { success: true };
    }),

  /**
   * Scrape et résume le contenu d'une URL
   */
  scrapeWebsite: partnerProcedure
    .input(z.object({ url: z.string().url() }))
    .mutation(async ({ ctx, input }) => {
      const profile = await prisma.partner.findUnique({
        where: { userId: ctx.user.id },
        select: { id: true },
      });
      if (!profile) throw new Error("Profil non trouvé");
      const content = await scrapeWebsite(input.url, profile.id);
      return { success: true, content };
    }),

  /**
   * Prévisualise le prompt et une réponse test
   */
  previewPrompt: partnerProcedure
    .input(z.object({
      channel: z.enum(["facebook", "instagram", "tiktok", "linkedin", "whatsapp"]).default("whatsapp"),
      testMessage: z.string().default("Bonjour, quels sont vos tarifs ?"),
    }))
    .mutation(async ({ ctx, input }) => {
      const profile = await prisma.partner.findUnique({
        where: { userId: ctx.user.id },
        select: { id: true, businessName: true },
      });
      if (!profile) throw new Error("Profil non trouvé");

      const prompt = await buildBrandPrompt(profile.id, input.channel);
      return { success: true, prompt };
    }),

  // ── Social Post Generator ────────────────────────────────────

  generatePost: partnerProcedure
    .input(z.object({
      subject: z.string().min(5),
      tone: z.string().default("friendly"),
      network: z.enum(["facebook", "instagram", "tiktok", "linkedin", "whatsapp"]),
      generateImage: z.boolean().default(false),
    }))
    .mutation(async ({ ctx, input }) => {
      const profile = await prisma.partner.findUnique({
        where: { userId: ctx.user.id },
        select: { id: true },
      });
      if (!profile) throw new Error("Profil non trouvé");

      const post = await generatePostContent(profile.id, input.subject, input.tone, input.network);
      let imageUrl = null;

      if (input.generateImage) {
        imageUrl = await generatePostImage(profile.id, input.subject, input.network);
      }

      return { ...post, imageUrl };
    }),
});
