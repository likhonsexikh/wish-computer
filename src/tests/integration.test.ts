import { initializeDatabase } from '../backend/data/database';
import { appRouter } from '../backend/api/router';
import fs from 'fs';
import path from 'path';

// Simple mock for fetch if jest is not globally available
if (!(global as any).fetch) {
  (global as any).fetch = () => {};
}

const mockFetch = (global as any).fetch = (url: string, options: any) => {
  return Promise.resolve({
    ok: true,
    status: 200,
    body: {
      getReader: () => {
        const chunks = [
          'data: {"choices":[{"delta":{"content":"Hello from "}}]}\n',
          'data: {"choices":[{"delta":{"content":"Manus Forge!"}}]}\n',
          'data: [DONE]\n'
        ];
        let i = 0;
        return {
          read: () => {
            if (i < chunks.length) {
              return Promise.resolve({ value: new TextEncoder().encode(chunks[i++]), done: false });
            }
            return Promise.resolve({ value: undefined, done: true });
          }
        };
      }
    }
  });
};

async function testIntegration() {
  console.log('--- Starting Refined Integration Test ---');

  initializeDatabase();
  const caller = appRouter.createCaller({} as any);

  console.log('Creating conversation...');
  const conv = await caller.createConversation({ userId: 1, title: 'Test Chat' });

  console.log('Sending message...');
  await caller.sendMessage({
    conversationId: Number(conv.id),
    role: 'user',
    content: 'Hi'
  });

  console.log('Running agent...');
  const agentResponse = await caller.runAgent({ conversationId: Number(conv.id) });
  console.log(`Agent response: ${agentResponse.content}`);

  if (agentResponse.content.includes('Manus Forge')) {
    console.log('SUCCESS: Refined integration test passed!');
  } else {
    console.error(`FAILURE: Unexpected agent response: ${agentResponse.content}`);
    process.exit(1);
  }

  const dbPath = path.resolve(process.cwd(), 'database.sqlite');
  if (fs.existsSync(dbPath)) {
    fs.unlinkSync(dbPath);
  }
}

testIntegration().catch(err => {
  console.error('Unexpected error during test:', err);
  process.exit(1);
});
