import { initTRPC } from '@trpc/server';
import { z } from 'zod';
import superjson from 'superjson';
import { ManusAgent, ManusForgeProvider } from '../agent/ManusAgent';
import db from '../data/database';
import { loadConfig } from '../data/config';

const t = initTRPC.create({
  transformer: superjson,
});

export const appRouter = t.router({
  createConversation: t.procedure
    .input(z.object({ userId: z.number(), title: z.string() }))
    .mutation(async ({ input }) => {
      const stmt = db.prepare('INSERT INTO conversations (userId, title) VALUES (?, ?)');
      const result = stmt.run(input.userId, input.title);
      return { id: result.lastInsertRowid };
    }),

  sendMessage: t.procedure
    .input(z.object({
      conversationId: z.number(),
      content: z.string(),
      role: z.enum(['user', 'assistant', 'system']),
    }))
    .mutation(async ({ input }) => {
      const stmt = db.prepare('INSERT INTO messages (conversationId, role, content) VALUES (?, ?, ?)');
      const result = stmt.run(input.conversationId, input.role, input.content);

      // If it's a user message, we might want to trigger the agent here.
      // In a real system, this would happen asynchronously or via streaming.

      return { id: result.lastInsertRowid };
    }),

  getMessages: t.procedure
    .input(z.object({ conversationId: z.number() }))
    .query(async ({ input }) => {
      const stmt = db.prepare('SELECT * FROM messages WHERE conversationId = ? ORDER BY createdAt ASC');
      return stmt.all(input.conversationId);
    }),

  // Subscription-like procedure for streaming (tRPC supports subscriptions but they require a WebSocket or SSE adapter)
  // For simplicity, we'll just define the procedure logic here.
  runAgent: t.procedure
    .input(z.object({
      conversationId: z.number(),
    }))
    .mutation(async ({ input }) => {
      // 1. Fetch history
      const stmt = db.prepare('SELECT * FROM messages WHERE conversationId = ? ORDER BY createdAt ASC');
      const history = stmt.all(input.conversationId) as any[];

      // 2. Initialize Agent based on config
      const config = loadConfig();
      let provider;

      if (config.model.startsWith('manus/')) {
        provider = new ManusForgeProvider(process.env.MANUS_FORGE_API_KEY || 'mock-key');
      } else {
        // Fallback or other providers
        provider = new ManusForgeProvider(process.env.MANUS_FORGE_API_KEY || 'mock-key');
      }

      const agent = new ManusAgent({
        agentId: config.model,
        provider,
      });

      // 3. Run Agent and process stream
      // In a real implementation, we would return a stream/subscription.
      // Here we'll just demonstrate the logic.
      const resultStream = agent.run({ messages: history });

      let fullContent = '';
      for await (const event of resultStream) {
        if (event.type === 'TEXT_MESSAGE_CONTENT') {
          fullContent += (event.payload as any).delta;
        }
      }

      // 4. Save assistant response
      const saveStmt = db.prepare('INSERT INTO messages (conversationId, role, content) VALUES (?, ?, ?)');
      saveStmt.run(input.conversationId, 'assistant', fullContent);

      return { content: fullContent };
    }),
});

export type AppRouter = typeof appRouter;
