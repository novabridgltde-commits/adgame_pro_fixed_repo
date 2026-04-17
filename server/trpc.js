import { initTRPC, TRPCError } from "@trpc/server";
import superjson from "superjson";
import { COOKIE_NAME, UNAUTHED_ERR_MSG } from "../shared/const.js";
import prisma from "./prisma.js";

export async function createContext({ req, res }) {
  const sessionId = req.cookies?.[COOKIE_NAME];

  if (sessionId) {
    const session = await prisma.session.findUnique({
      where: { id: sessionId },
      include: { user: true },
    });

    if (session && session.expiresAt > new Date()) {
      const u = session.user;
      return {
        req,
        res,
        user: {
          id: u.id,
          email: u.email,
          name: u.name,
          role: u.role,
          phone: u.phone,
          isBlocked: u.isBlocked,
          isValidated: u.isValidated,
        },
      };
    }

    if (session) {
      await prisma.session.delete({ where: { id: sessionId } }).catch(() => {});
    }
  }

  return { req, res };
}

const t = initTRPC.context().create({ transformer: superjson });

export const router = t.router;
export const publicProcedure = t.procedure;

export const protectedProcedure = t.procedure.use(({ ctx, next }) => {
  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: UNAUTHED_ERR_MSG });
  }

  if (ctx.user.isBlocked) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "Votre compte a été suspendu. Contactez l'administration.",
    });
  }

  return next({ ctx: { ...ctx, user: ctx.user } });
});

export const adminProcedure = protectedProcedure.use(({ ctx, next }) => {
  if (ctx.user.role !== "admin") {
    throw new TRPCError({ code: "FORBIDDEN", message: "Accès administrateur requis" });
  }

  return next({ ctx });
});

export const partnerProcedure = protectedProcedure.use(async ({ ctx, next }) => {
  if (ctx.user.role !== "partner" && ctx.user.role !== "admin") {
    throw new TRPCError({ code: "FORBIDDEN", message: "Accès partenaire requis" });
  }

  if (ctx.user.role === "partner") {
    const partnerProfile = await prisma.partner.findUnique({ where: { userId: ctx.user.id } });

    if (!partnerProfile) {
      throw new TRPCError({ code: "FORBIDDEN", message: "Profil partenaire non trouvé." });
    }

    if (partnerProfile.validationStatus === "pending") {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "Votre compte partenaire est en attente de validation par l'administration.",
      });
    }

    if (partnerProfile.validationStatus === "rejected") {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "Votre compte partenaire a été refusé. Contactez l'administration.",
      });
    }
    return next({ ctx: { ...ctx, partner: partnerProfile } });
  }

  // If admin, just pass through without partner profile check
  return next({ ctx });
});
