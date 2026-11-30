import { Mastra } from '@mastra/core/mastra';
import { LibSQLStore } from '@mastra/libsql';
import { MastraAuthBetterAuth } from '@mastra/auth-better-auth';
import { managementAgent } from './agents/management-agent';
import { agentAuth, agentPrisma } from './auth';
import { loadConfig } from './config';
import { legislationVector } from './vector-store';

const config = loadConfig();

/**
 * Mastra instance — NIPP property-management agent.
 *
 * Auth: the server verifies the portal's session cookie on every request
 * (`MastraAuthBetterAuth` + the thin `agentAuth` instance in ./auth.ts).
 * A cookie minted by the portal at :3000 is valid here because both apps
 * share BETTER_AUTH_SECRET and the same PostgreSQL database.
 *
 * Storage: one LibSQL file (MASTRA_DB_URL, default <project root>/mastra.db)
 * holds BOTH agent storage (memory/threads) and the legislation vector index —
 * SQLite vector search, zero extra infrastructure.
 */

const mastraAuth = new MastraAuthBetterAuth({
  auth: agentAuth,
  // Everything under /api/* is protected by default (Mastra server default).
  // These stay open; there is no sign-in in this app — unauthenticated users
  // are redirected to the portal's login page from the chat UI.
  public: ['/health', '/ai-agent-health'],
  // Memory/thread scoping: one thread per portal user.
  mapUserToResourceId: (user) => user?.user?.id,
  // v1 gate: any authenticated, non-banned portal user.
  // The ban flag is a custom User column — BetterAuth's getSession() returns
  // only the base user shape, so we read the live row via agentPrisma
  // (mirrors the portal's enforceBanStatus semantics: an active ban rejects;
  // an expired ban is treated as lifted).
  async authorizeUser(user) {
    const id = user?.user?.id;
    if (!id) return false;
    try {
      const u = await agentPrisma.user.findUnique({
        where: { id },
        select: { banned: true, banExpires: true },
      });
      if (u?.banned && !(u.banExpires && new Date(u.banExpires) < new Date())) {
        return false;
      }
    } catch {
      // DB unavailable: fail closed — a session we cannot re-verify is rejected.
      return false;
    }
    return true;
  },
});

export const mastra = new Mastra({
  storage: new LibSQLStore({
    id: 'mastra-storage',
    url: config.dbUrl,
  }),
  // Legislation vector index (RAG) — shared file with agent storage.
  vectors: { legislationVector },
  // Registered under its id so `mastra.getAgent('management-agent')` and the
  // chat route's AGENT_ID resolve (Mastra keys agents by map key, not agent.id).
  agents: { 'management-agent': managementAgent },
  server: {
    auth: mastraAuth,
    // Portal origin may call the Mastra API cross-origin with cookies
    // (chat UI at :3002 is same-origin; Studio / programmatic calls from the
    // portal at :3000 need credentials CORS).
    cors: {
      origin: 'http://localhost:3000',
      credentials: true,
    },
  },
});
