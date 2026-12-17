import { afterAll, beforeAll, beforeEach, describe, expect, it, jest } from '@jest/globals'
import { request } from 'node:http'
import type { FastifyInstance } from 'fastify'
import type { Socket } from 'socket.io-client'

// ---- fakes for the outside world (Supabase, Postgres, Claude, search); the gate and both transports are real.
const mocks = {
  subscribed: new Set<string>(),
  used: new Map<string, number>(),
  ask: jest.fn<(...a: any[]) => Promise<unknown>>(),
  search: jest.fn<(...a: any[]) => Promise<unknown>>(),
}

jest.mock('./env', () => ({
  env: { SCRIPTURE_TRANSLATION: 'asv', FREE_MESSAGES: 2, CHAT_RATE_PER_MINUTE: 3 },
}))
jest.mock('./clients', () => ({
  supabaseAdmin: {
    auth: {
      getUser: async (token: string) =>
        token.startsWith('tok-')
          ? { data: { user: { id: token.slice(4) } }, error: null }
          : { data: { user: null }, error: new Error('bad token') },
    },
    from: () => ({
      select: () => ({
        eq: (_c: string, userId: string) => ({
          eq: async () => ({
            data: mocks.subscribed.has(userId) ? [{ expires_at: null }] : [],
            error: null,
          }),
        }),
      }),
    }),
  },
}))
jest.mock('./db', () => ({
  pg: async (s: TemplateStringsArray, userId: string) => {
    if (s.join('').includes('insert into chat_usage')) {
      mocks.used.set(userId, (mocks.used.get(userId) ?? 0) + 1)
      return []
    }
    return [{ n: mocks.used.get(userId) ?? 0 }]
  },
}))
jest.mock('./chat', () => ({
  ask: (...a: unknown[]) => mocks.ask(...a),
  AskInputError: class AskInputError extends Error {},
}))
jest.mock('./scripture', () => ({ searchScripture: (...a: unknown[]) => mocks.search(...a) }))

import { buildApp } from './app'
import { AskInputError } from './chat'

// Real HTTP against the listening app: fastify's inject pulls in an ESM-only dependency that jest-expo can't load, and jest-expo's fetch shim hides the status.
const inject = (o: {
  method: string
  url: string
  payload?: object
  headers?: Record<string, string>
}) =>
  new Promise<{ statusCode: number; json: () => unknown }>((resolve, reject) => {
    const body = o.payload ? JSON.stringify(o.payload) : undefined
    const req = request(
      {
        host: '127.0.0.1',
        port,
        path: o.url,
        method: o.method,
        headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...o.headers },
      },
      (res) => {
        let text = ''
        res.on('data', (c) => (text += c))
        res.on('end', () => resolve({ statusCode: res.statusCode!, json: () => JSON.parse(text) }))
      },
    )
    req.on('error', reject)
    req.end(body)
  })
const auth = (user: string) => ({ authorization: `Bearer tok-${user}` })
const answer = { requestId: 'r1', text: 'hi', mode: 'claude' }
const askBody = { requestId: 'r1', message: "I'm anxious" }

let app: FastifyInstance
let port: number
let io: typeof import('socket.io-client').io
const sockets: Socket[] = []

beforeAll(async () => {
  ;({ app } = await buildApp(false))
  await app.listen({ port: 0, host: '127.0.0.1' })
  port = (app.server.address() as { port: number }).port
  // socket.io-client is a mobile dependency; resolve it from there instead of adding it to the server.
  const from = require.resolve('socket.io-client', { paths: [`${__dirname}/../../mobile`] })
  io = require(from).io
})
afterAll(async () => {
  sockets.forEach((s) => s.close())
  await app.close()
})
beforeEach(() => {
  mocks.subscribed.clear()
  mocks.used.clear()
  mocks.ask.mockReset().mockResolvedValue(answer)
  mocks.search.mockReset().mockResolvedValue({ translation: 'asv', mode: 'hybrid', passages: [] })
})

describe('GET /health', () => {
  it('200 with the translation', async () => {
    const res = await inject({ method: 'GET', url: '/health' })
    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual({ ok: true, translation: 'asv' })
  })
})

describe('POST /search', () => {
  const post = (body: unknown, headers: Record<string, string> = auth('s')) =>
    inject({ method: 'POST', url: '/search', payload: body as object, headers })

  it('200 with results', async () => {
    const res = await post({ query: 'peace' })
    expect(res.statusCode).toBe(200)
    expect(res.json()).toMatchObject({ mode: 'hybrid' })
  })
  it('401 without a valid token', async () => {
    expect((await post({ query: 'peace' }, {})).statusCode).toBe(401)
    expect((await post({ query: 'peace' }, { authorization: 'Bearer nope' })).statusCode).toBe(401)
  })
  it('400 when neither query nor mood is given', async () => {
    expect((await post({})).statusCode).toBe(400)
  })
  it('503 when search throws', async () => {
    mocks.search.mockRejectedValue(new Error('db down'))
    expect((await post({ query: 'peace' })).statusCode).toBe(503)
  })
})

describe('POST /ask', () => {
  const post = (body: unknown, user = 'a', headers: Record<string, string> = auth(user)) =>
    inject({ method: 'POST', url: '/ask', payload: body as object, headers })

  it('200 with the answer', async () => {
    const res = await post(askBody)
    expect(res.statusCode).toBe(200)
    expect(res.json()).toEqual(answer)
  })
  it('401 without a valid token', async () => {
    expect((await post(askBody, 'a', {})).statusCode).toBe(401)
  })
  it('400 on a bad body, and when chat rejects the input', async () => {
    expect((await post({ message: '' })).statusCode).toBe(400)
    mocks.ask.mockRejectedValue(new AskInputError('Unknown conversation.'))
    expect(await post(askBody)).toMatchObject({ statusCode: 400 })
  })
  it('402 paywall once the free allowance is used, but not for subscribers', async () => {
    mocks.used.set('free', 2)
    const res = await post(askBody, 'free')
    expect(res.statusCode).toBe(402)
    expect(res.json()).toMatchObject({ code: 'paywall' })
    mocks.subscribed.add('free')
    expect((await post(askBody, 'free')).statusCode).toBe(200)
  })
  it('keeps counting asks in the usage counter, so deleting conversations never refunds them', async () => {
    // chat is mocked, so no message rows exist at all: the counter alone must block the third ask
    for (let i = 0; i < 2; i++) expect((await post(askBody, 'resetter')).statusCode).toBe(200)
    expect(mocks.used.get('resetter')).toBe(2)
    const res = await post(askBody, 'resetter')
    expect(res.statusCode).toBe(402)
    expect(mocks.used.get('resetter')).toBe(2)
  })
  it('429 after too many messages in a minute', async () => {
    mocks.subscribed.add('fast')
    for (let i = 0; i < 3; i++) expect((await post(askBody, 'fast')).statusCode).toBe(200)
    const res = await post(askBody, 'fast')
    expect(res.statusCode).toBe(429)
    expect(res.json()).toMatchObject({ code: 'rate_limited' })
  })
  it('503 when answering fails', async () => {
    mocks.ask.mockRejectedValue(new Error('boom'))
    expect((await post(askBody)).statusCode).toBe(503)
  })
})

describe('socket ask', () => {
  const connect = (token: string | undefined) => {
    const s = io(`http://127.0.0.1:${port}`, {
      auth: { token },
      reconnection: false,
      transports: ['websocket'],
    })
    sockets.push(s)
    return s
  }
  const once = <T>(s: Socket, event: string) => new Promise<T>((res) => s.once(event, res as never))

  it('rejects a connection with a bad token as unauthorized', async () => {
    const s = connect('bad')
    expect((await once<Error>(s, 'connect_error')).message).toBe('unauthorized')
  })

  it('streams chunks then done', async () => {
    mocks.ask.mockImplementation(async (_u, _r, emit: any) => {
      emit.delta('he')
      return answer
    })
    const s = connect('tok-sock1')
    const chunk = once(s, 'ask:chunk')
    const done = once(s, 'ask:done')
    s.emit('ask', askBody)
    expect(await chunk).toEqual({ requestId: 'r1', delta: 'he' })
    expect(await done).toEqual(answer)
  })

  it('answers a second ask while one is running with busy', async () => {
    let release!: () => void
    mocks.ask.mockImplementation(() => new Promise((r) => (release = () => r(answer))))
    const s = connect('tok-sock2')
    s.emit('ask', askBody)
    await new Promise((r) => setTimeout(r, 50))
    const err = once(s, 'ask:error')
    s.emit('ask', { ...askBody, requestId: 'r2' })
    expect(await err).toMatchObject({ requestId: 'r2', code: 'busy' })
    release()
  })

  it('sends gate and failure codes as ask:error', async () => {
    mocks.used.set('sock3', 2)
    const s = connect('tok-sock3')
    const paywall = once(s, 'ask:error')
    s.emit('ask', askBody)
    expect(await paywall).toMatchObject({ requestId: 'r1', code: 'paywall' })

    mocks.subscribed.add('sock3')
    mocks.ask.mockRejectedValue(new Error('boom'))
    const failed = once(s, 'ask:error')
    s.emit('ask', askBody)
    expect(await failed).toMatchObject({ code: 'failed' })
  })

  it('sends invalid for a malformed payload', async () => {
    const s = connect('tok-sock4')
    const err = once(s, 'ask:error')
    s.emit('ask', { message: '' })
    expect(await err).toMatchObject({ code: 'invalid' })
  })
})
