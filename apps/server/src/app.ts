/** The Fastify app plus its Socket.IO server, built without listening so tests can drive it. */
import Fastify from 'fastify'
import cors from '@fastify/cors'
import { Server } from 'socket.io'
import { ASK_EVENTS, AskRequest, SearchRequest, type AskError } from '@biblemates/shared'
import { askGated, ASK_STATUS } from './ask-flow'
import { bearer, userIdFromToken } from './auth'
import { env } from './env'
import { searchScripture } from './scripture'

export async function buildApp(logger: boolean | object = { level: 'info' }) {
  const app = Fastify({ logger })
  await app.register(cors, { origin: true })

  app.get('/health', async () => ({ ok: true, translation: env.SCRIPTURE_TRANSLATION }))

  app.post('/search', async (req, reply) => {
    const userId = await userIdFromToken(bearer(req.headers.authorization))
    if (!userId) return reply.code(401).send({ error: 'Sign in to search Scripture.' })

    const parsed = SearchRequest.safeParse(req.body)
    if (!parsed.success) {
      return reply.code(400).send({ error: 'Invalid request', issues: parsed.error.issues })
    }

    try {
      return await searchScripture(parsed.data)
    } catch (err) {
      req.log.error(err, 'search failed')
      return reply
        .code(503)
        .send({ error: 'Scripture search is unavailable right now. Please try again.' })
    }
  })

  app.post('/ask', async (req, reply) => {
    const userId = await userIdFromToken(bearer(req.headers.authorization))
    if (!userId) return reply.code(401).send({ error: 'Please sign in again.' })

    const parsed = AskRequest.safeParse(req.body)
    if (!parsed.success)
      return reply.code(400).send({ error: 'Invalid request', issues: parsed.error.issues })

    const out = await askGated(userId, parsed.data, { start: () => {}, delta: () => {} }, req.log)
    if (out.ok) return out.res
    return reply
      .code(ASK_STATUS[out.error.code])
      .send({ error: out.error.message, code: out.error.code })
  })

  // ---------------------------------------------------------------- sockets

  const io = new Server(app.server, { cors: { origin: '*' } })

  io.use(async (socket, next) => {
    const userId = await userIdFromToken(socket.handshake.auth?.token)
    if (!userId) return next(new Error('unauthorized'))
    socket.data.userId = userId
    next()
  })

  io.on('connection', (socket) => {
    const userId: string = socket.data.userId
    let busy = false

    socket.on(ASK_EVENTS.ask, async (payload: unknown) => {
      const fail = (e: AskError) => socket.emit(ASK_EVENTS.error, e)
      const parsed = AskRequest.safeParse(payload)
      if (!parsed.success) return fail({ code: 'invalid', message: 'Invalid message.' })
      const { requestId } = parsed.data
      if (busy)
        return fail({ requestId, code: 'busy', message: 'Still answering your last message.' })

      busy = true
      try {
        const out = await askGated(
          userId,
          parsed.data,
          {
            start: (s) => socket.emit(ASK_EVENTS.start, s),
            delta: (delta) => socket.emit(ASK_EVENTS.chunk, { requestId, delta }),
          },
          app.log,
        )
        if (out.ok) socket.emit(ASK_EVENTS.done, out.res)
        else fail({ requestId, ...out.error })
      } finally {
        busy = false
      }
    })
  })

  return { app, io }
}
