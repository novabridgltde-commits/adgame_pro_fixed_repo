import { z } from "zod";
import { router, protectedProcedure } from "../trpc.js";
import { TRPCError } from "@trpc/server";
import prisma from "../prisma.js";

export const qrRouter = router({
  // ── POST validate QR scan ─────────────────────────────────────
  // Flow: scan → validation → game → play
  validate: protectedProcedure
    .input(z.object({ token: z.string() }))
    .mutation(async ({ ctx, input }) => {
      const qrToken = await prisma.gameQrToken.findUnique({
        where: { token: input.token },
        include: { game: true }
      });

      if (!qrToken) throw new TRPCError({ code: "NOT_FOUND", message: "Code QR invalide" });
      if (qrToken.usedAt) throw new TRPCError({ code: "BAD_REQUEST", message: "Ce code a déjà été utilisé" });
      if (!qrToken.game.isActive) throw new TRPCError({ code: "BAD_REQUEST", message: "Le jeu associé n'est plus actif" });

      // Marquer le token comme utilisé
      await prisma.gameQrToken.update({
        where: { id: qrToken.id },
        data: { usedAt: new Date(), usedByUserId: ctx.user.id }
      });

      // Créer une participation automatique
      const participation = await prisma.participation.create({
        data: {
          userId: ctx.user.id,
          gameId: qrToken.gameId,
          status: "validated",
          qrToken: input.token,
          participationNumber: `QR-${Date.now()}`
        }
      });

      return {
        success: true,
        game: qrToken.game,
        participationId: participation.id
      };
    }),
});
