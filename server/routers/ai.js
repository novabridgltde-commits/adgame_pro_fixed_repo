import { z } from "zod";
import { router, partnerProcedure } from "../trpc.js";
import prisma from "../prisma.js";

export const aiRouter = router({
  // ── POST configure AI ─────────────────────────────────────────
  configure: partnerProcedure
    .input(z.object({
      openaiKey: z.string().optional(),
      customInstructions: z.string().optional(),
      tone: z.enum(["friendly", "professional", "humorous"]).optional(),
      brandName: z.string().optional()
    }))
    .mutation(async ({ ctx, input }) => {
      const { openaiKey, ...config } = input;
      
      // Mise à jour de la clé OpenAI sur le partenaire
      if (openaiKey) {
        await prisma.partner.update({
          where: { userId: ctx.user.id },
          data: { openaiKey }
        });
      }

      // Mise à jour de la config AutoReply
      return prisma.autoReplyConfig.upsert({
        where: { partnerId: ctx.user.id },
        update: {
          ...config,
          customInstructions: input.customInstructions,
          tone: input.tone,
          brandName: input.brandName
        },
        create: {
          partnerId: ctx.user.id,
          ...config,
          customInstructions: input.customInstructions || "",
          tone: input.tone || "friendly",
          brandName: input.brandName || ""
        }
      });
    }),

  // ── POST toggle AI ────────────────────────────────────────────
  toggle: partnerProcedure
    .input(z.object({
      enabled: z.boolean(),
      channel: z.enum(["whatsapp", "messenger", "instagram"])
    }))
    .mutation(async ({ ctx, input }) => {
      const field = `${input.channel}Enabled`;
      return prisma.autoReplyConfig.update({
        where: { partnerId: ctx.user.id },
        data: { [field]: input.enabled }
      });
    }),

  // ── GET AI config ─────────────────────────────────────────────
  getConfig: partnerProcedure.query(async ({ ctx }) => {
    const config = await prisma.autoReplyConfig.findUnique({
      where: { partnerId: ctx.user.id }
    });
    if (!config) return { enabled: false };
    return config;
  }),
});
