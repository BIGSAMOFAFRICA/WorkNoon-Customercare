import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import { prisma } from '../src/lib/prisma.ts';

const app = createApp();

describe('Phase 5: Customer support chat', () => {
  const conversationIds: string[] = [];

  afterAll(async () => {
    if (conversationIds.length > 0) {
      await prisma.chatConversation.deleteMany({
        where: { id: { in: conversationIds } },
      });
    }
  });

  it('creates, persists, and scopes conversations to the authenticated customer', async () => {
    const elenaAgent = request.agent(app);
    const loginRes = await elenaAgent.post('/api/auth/login').send({
      email: 'elena.vance@northstar-ops.com',
      password: 'CustomerPassword123!',
    });
    expect(loginRes.status).toBe(200);

    const createRes = await elenaAgent.post('/api/chat/conversations').send({});
    expect(createRes.status).toBe(201);
    const conversationId = createRes.body.conversation.id as string;
    conversationIds.push(conversationId);

    const messageRes = await elenaAgent
      .post(`/api/chat/conversations/${conversationId}/messages`)
      .send({ message: 'What is the refund policy for delivered orders?' });
    expect(messageRes.status).toBe(200);
    expect(messageRes.body.userMessage.role).toBe('USER');
    expect(messageRes.body.assistantMessage.role).toBe('ASSISTANT');
    expect(messageRes.body.assistantMessage.content.length).toBeGreaterThan(10);

    const detailRes = await elenaAgent.get(
      `/api/chat/conversations/${conversationId}`
    );
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.conversation.messages.length).toBeGreaterThanOrEqual(3);

    const marcusAgent = request.agent(app);
    const marcusLogin = await marcusAgent.post('/api/auth/login').send({
      email: 'marcus.chen@apexlogistics.io',
      password: 'CustomerPassword123!',
    });
    expect(marcusLogin.status).toBe(200);

    const deniedRes = await marcusAgent.get(
      `/api/chat/conversations/${conversationId}`
    );
    expect(deniedRes.status).toBe(404);
  }, 30000);
});
