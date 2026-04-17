import { createTRPCReact } from "@trpc/react-query";

/**
 * Typed tRPC client.
 * AppRouter type is inferred from the server router definition via JSDoc.
 * @type {import("@trpc/react-query").CreateTRPCReact<import("../../../server/routers/index.js").AppRouter, unknown>}
 */
export const trpc = createTRPCReact();
