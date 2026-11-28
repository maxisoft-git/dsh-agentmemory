/**
 * dsh-agentmemory — Host half.
 *
 * Read-only bridge between the Web GUI and the local agentmemory daemon
 * (default `http://localhost:3111`). The Client half renders the «Память» row
 * in the left sidebar and the full-height page behind it; this half is what
 * actually talks to the daemon, so the page never needs a CORS grant and the
 * bearer key never reaches the browser.
 *
 *   GET  /api/agentmemory/overview                  counts, projects, server state
 *   GET  /api/agentmemory/memories?q&project&limit&offset
 *   GET  /api/agentmemory/lessons?q&project&limit&offset
 *   GET  /api/agentmemory/sessions?project&limit&cursor
 *   GET  /api/agentmemory/slots?q&limit
 *   POST /api/agentmemory/refresh                   drop the local caches
 *
 * Nothing writes to the daemon: the panel inspects memory, it never changes it.
 */
import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'

/** Stable Loader row id. */
export const name = 'agentmemory-view'

/** The routes ride the Web host's HTTP server. */
export const inject = ['webServer']

/** Public route prefix, mirrored by the Client half. */
const PREFIX = '/api/agentmemory'

/** Where the daemon listens unless the row config or the environment says otherwise. */
const DEFAULT_BASE_URL = 'http://localhost:3111'

/** The conventional secret location written by `am-project` and the compose setup. */
const DEFAULT_SECRET_FILE = join(homedir(), '.agentmemory', 'secret')

/** Upstream timeout for one daemon call. */
const REQUEST_TIMEOUT_MS = 20_000

/** How long a resolved key is trusted before the file is read again. */
const SECRET_TTL_MS = 15_000

/** How long a daemon listing is served from memory (the full list is ~1.4 MB). */
const LIST_TTL_MS = 20_000

/** Largest accepted page size. */
const MAX_LIMIT = 100

/** Per-process caches, reset by `/refresh`. */
const caches = new Map()

/** Resolved key cache: `null` means unresolved. */
let secretCache = { value: null, at: 0 }

class UpstreamError extends Error {
  constructor(kind, message, status = 0) {
    super(message)
    this.name = 'UpstreamError'
    this.kind = kind
    this.status = status
  }
}

/** Trim a configured string, or return the fallback. */
function text(value, fallback = '') {
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : fallback
}

/** The daemon root as configured for this row, validated. */
function baseUrl(config) {
  const raw = text(config?.baseUrl, text(process.env.AGENTMEMORY_URL, DEFAULT_BASE_URL)).replace(/\/+$/, '')
  return validateBaseUrl(raw)
}

/**
 * Reject a base URL that would leak the bearer key: credentials in the URL are
 * refused, and plain http is allowed only for a loopback daemon.
 * @param raw - Configured base URL.
 * @returns The normalised URL without a trailing slash.
 */
function validateBaseUrl(raw) {
  let url
  try {
    url = new URL(raw)
  } catch {
    throw new UpstreamError('config', `baseUrl не является URL: ${raw}`)
  }
  if (url.username !== '' || url.password !== '') {
    throw new UpstreamError('config', 'baseUrl не должен содержать логин или пароль')
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new UpstreamError('config', 'baseUrl: поддерживаются только http:// и https://')
  }
  const host = url.hostname.toLowerCase()
  const loopback = host === 'localhost' || host === '::1' || host === '[::1]' || isIPv4Loopback(host)
  if (url.protocol === 'http:' && !loopback) {
    throw new UpstreamError('config', 'baseUrl: http:// разрешён только для loopback — для внешнего хоста нужен https://')
  }
  return url.href.replace(/\/+$/, '')
}

/** The base URL safe to show in the UI and in errors: no credentials, query or hash. */
function diagnosticBaseUrl(config) {
  try {
    const url = new URL(baseUrl(config))
    url.username = ''
    url.password = ''
    url.search = ''
    url.hash = ''
    return url.href.replace(/\/+$/, '')
  } catch {
    return '(baseUrl не задан корректно)'
  }
}

/** The bearer key: row config, then the environment, then `~/.agentmemory/secret`. */
async function resolveSecret(config) {
  const configured = text(config?.secret)
  if (configured !== '') return configured

  const fromEnv = text(process.env.AGENTMEMORY_SECRET)
  if (fromEnv !== '') return fromEnv

  const now = Date.now()
  if (secretCache.value !== null && now - secretCache.at < SECRET_TTL_MS) return secretCache.value

  const file = text(config?.secretFile, DEFAULT_SECRET_FILE)
  let value = ''
  try {
    value = (await readFile(file, 'utf8')).trim()
  } catch {
    value = ''
  }
  secretCache = { value, at: now }
  return value
}

/** Forget the resolved key so the next call reads the file again. */
function invalidateSecret() {
  secretCache = { value: null, at: 0 }
}

/**
 * One daemon request, retried once after a rejected key because the file may
 * have been rotated since the cached read.
 */
async function callDaemon(config, path) {
  const url = `${baseUrl(config)}${path}`
  const timeout = Number(config?.timeoutMs) > 0 ? Number(config.timeoutMs) : REQUEST_TIMEOUT_MS

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const secret = await resolveSecret(config)
    const headers = { accept: 'application/json' }
    if (secret !== '') headers.authorization = `Bearer ${secret}`

    let response
    try {
      response = await fetch(url, { headers, signal: AbortSignal.timeout(timeout) })
    } catch (error) {
      const reason = error?.cause?.code ?? error?.code ?? error?.message ?? String(error)
      throw new UpstreamError(
        'unreachable',
        `Демон agentmemory не отвечает по ${diagnosticBaseUrl(config)} (${reason}).`,
      )
    }

    if (response.status === 401 || response.status === 403) {
      if (attempt === 0) {
        invalidateSecret()
        continue
      }
      throw new UpstreamError(
        'unauthorized',
        'Демон agentmemory отклонил ключ. Проверьте AGENTMEMORY_SECRET и файл ~/.agentmemory/secret.',
        response.status,
      )
    }

    if (!response.ok) {
      const detail = await response.text().catch(() => '')
      throw new UpstreamError(
        'upstream',
        `agentmemory ответил ${response.status}${detail === '' ? '' : `: ${detail.slice(0, 240)}`}`,
        response.status,
      )
    }

    return response.json()
  }

  throw new UpstreamError('unauthorized', 'Демон agentmemory отклонил ключ.', 401)
}

/** Serve one cached listing, loading it on a miss. */
async function listing(config, key, ttl, loader, refresh) {
  // The key carries the base URL: two rows pointed at different daemons must
  // never serve each other's records or send each other's bearer key.
  const scoped = `${diagnosticBaseUrl(config)}|${key}`
  const now = Date.now()
  if (!refresh) {
    const hit = caches.get(scoped)
    if (hit !== undefined && now - hit.at < ttl) return hit.value
  }
  const value = await loader()
  caches.set(scoped, { at: Date.now(), value })
  return value
}

/** Every memory in one snapshot: the page filters and pages it locally. */
function loadMemories(config, refresh) {
  return listing(config, 'memories', LIST_TTL_MS, async () => {
    const page = await callDaemon(config, '/agentmemory/memories?limit=1000')
    const items = Array.isArray(page?.memories) ? page.memories : []
    return { items, total: Number(page?.total) > 0 ? Number(page.total) : items.length }
  }, refresh)
}

/** Every lesson in one snapshot. */
function loadLessons(config, refresh) {
  return listing(config, 'lessons', LIST_TTL_MS, async () => {
    const page = await callDaemon(config, '/agentmemory/lessons?limit=500')
    const items = Array.isArray(page?.lessons) ? page.lessons : []
    return { items, total: items.length }
  }, refresh)
}

/** Every memory slot, content included. */
function loadSlots(config, refresh) {
  return listing(config, 'slots', LIST_TTL_MS, async () => {
    const page = await callDaemon(config, '/agentmemory/slots')
    const items = Array.isArray(page?.slots) ? page.slots : []
    return { items, total: items.length }
  }, refresh)
}

/** Read one query parameter as a bounded integer. */
function intParam(url, key, fallback, min, max) {
  const raw = Number(url.searchParams.get(key))
  if (!Number.isFinite(raw)) return fallback
  return Math.min(max, Math.max(min, Math.trunc(raw)))
}

/** The haystack a `q` filter matches against. */
function haystack(...parts) {
  return parts
    .flat()
    .filter(part => typeof part === 'string' && part !== '')
    .join('\n')
    .toLowerCase()
}

/** Keep one memory lean enough for the page while retaining everything it shows. */
function compactMemory(memory) {
  return {
    id: memory.id,
    title: memory.title ?? '',
    content: memory.content ?? '',
    type: memory.type ?? '',
    project: memory.project ?? '',
    concepts: Array.isArray(memory.concepts) ? memory.concepts : [],
    files: Array.isArray(memory.files) ? memory.files : [],
    sessionIds: Array.isArray(memory.sessionIds) ? memory.sessionIds : [],
    strength: typeof memory.strength === 'number' ? memory.strength : null,
    version: typeof memory.version === 'number' ? memory.version : null,
    createdAt: memory.createdAt ?? '',
    updatedAt: memory.updatedAt ?? memory.createdAt ?? '',
    origin: memory.origin?.channel ?? '',
  }
}

/** Keep one lesson lean. */
function compactLesson(lesson) {
  return {
    id: lesson.id,
    content: lesson.content ?? '',
    context: lesson.context ?? '',
    project: lesson.project ?? '',
    tags: Array.isArray(lesson.tags) ? lesson.tags : [],
    confidence: typeof lesson.confidence === 'number' ? lesson.confidence : null,
    reinforcements: typeof lesson.reinforcements === 'number' ? lesson.reinforcements : null,
    source: lesson.source ?? '',
    createdAt: lesson.createdAt ?? '',
    updatedAt: lesson.updatedAt ?? lesson.createdAt ?? '',
  }
}

/** Keep one slot, content included: it is what the user came to read. */
function compactSlot(slot) {
  return {
    label: slot.label ?? '',
    description: slot.description ?? '',
    scope: slot.scope ?? '',
    pinned: slot.pinned === true,
    readOnly: slot.readOnly === true,
    sizeLimit: typeof slot.sizeLimit === 'number' ? slot.sizeLimit : null,
    content: typeof slot.content === 'string' ? slot.content : '',
    createdAt: slot.createdAt ?? '',
    updatedAt: slot.updatedAt ?? slot.createdAt ?? '',
  }
}

/** Keep one session. */
function compactSession(session) {
  return {
    id: session.id,
    agentId: session.agentId ?? '',
    project: session.project ?? '',
    cwd: session.cwd ?? '',
    firstPrompt: session.firstPrompt ?? '',
    observationCount: typeof session.observationCount === 'number' ? session.observationCount : 0,
    status: session.status ?? '',
    startedAt: session.startedAt ?? '',
    updatedAt: session.updatedAt ?? session.startedAt ?? '',
  }
}

/** Distinct projects with their record counts, busiest first. */
function projectIndex(memories) {
  const index = new Map()
  for (const memory of memories) {
    const project = text(memory.project, 'без проекта')
    const entry = index.get(project) ?? { name: project, memories: 0, updatedAt: '' }
    entry.memories += 1
    if (typeof memory.updatedAt === 'string' && memory.updatedAt > entry.updatedAt) entry.updatedAt = memory.updatedAt
    index.set(project, entry)
  }
  return [...index.values()].sort((a, b) => b.memories - a.memories || a.name.localeCompare(b.name))
}

/** IPv4 127/8 predicate. */
function isIPv4Loopback(value) {
  const parts = value.split('.')
  return parts.length === 4
    && parts[0] === '127'
    && parts.every(part => /^\d{1,3}$/.test(part) && Number(part) <= 255)
}

/** The page answers the local GUI only; an unknown peer is not local. */
function isLocalSocket(request) {
  const address = request.socket?.remoteAddress
  if (address === undefined || address === null || address === '') return false
  const normalized = address.toLowerCase()
  if (normalized === '::1') return true
  if (normalized.startsWith('::ffff:')) return isIPv4Loopback(normalized.slice('::ffff:'.length))
  return isIPv4Loopback(normalized)
}

/** Loopback names accepted in the Host header. */
function isLoopbackHost(value) {
  const host = String(value ?? '').toLowerCase()
  if (host === 'localhost' || host === '::1' || host === '[::1]') return true
  return isIPv4Loopback(host)
}

/**
 * Exact plugin routes bypass the host's own `/api` browser-trust fence, so the
 * plugin enforces one: loopback peer, Host naming this very port on a loopback
 * name (DNS rebinding breaks this), no cross-site fetch context, and a
 * same-origin Origin on writes.
 */
function isTrustedRequest(request) {
  if (!isLocalSocket(request)) return false
  const host = request.headers.host
  if (typeof host !== 'string' || host === '') return false
  const match = /^(\[[^\]]+\]|[^:]+):(\d+)$/.exec(host)
  if (match === null) return false
  if (!isLoopbackHost(match[1])) return false
  const localPort = request.socket?.localPort
  if (typeof localPort === 'number' && String(localPort) !== match[2]) return false
  const site = request.headers['sec-fetch-site']
  if (typeof site === 'string' && (site === 'cross-site' || site === 'same-site')) return false
  const origin = request.headers.origin
  if ((request.method ?? 'GET').toUpperCase() !== 'GET' && typeof origin !== 'string') return false
  if (typeof origin === 'string') {
    try {
      if (new URL(origin).host !== host) return false
    } catch {
      return false
    }
  }
  return true
}

/** Answer one JSON response. */
function sendJson(response, status, payload) {
  if (response.headersSent) return
  const body = `${JSON.stringify(payload)}\n`
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(body),
    'cache-control': 'no-store',
  })
  response.end(body)
}

/** `GET /api/agentmemory/overview` — daemon state, counts, project index. */
async function overview(config, url) {
  const refresh = url.searchParams.get('refresh') === '1'
  const scope = text(url.searchParams.get('project'))
  const startedAt = Date.now()

  const sessionQuery = new URLSearchParams({ limit: '200' })
  if (scope !== '') sessionQuery.set('project', scope)

  const [memories, lessons, slots, sessions] = await Promise.all([
    loadMemories(config, refresh),
    loadLessons(config, refresh),
    loadSlots(config, refresh),
    callDaemon(config, `/agentmemory/sessions?${sessionQuery.toString()}`),
  ])
  const latencyMs = Date.now() - startedAt

  // The project menu always lists every project; the tiles follow the filter.
  const projects = projectIndex(memories.items)
  const scopedMemories = scope === '' ? memories.items : memories.items.filter(item => (item.project ?? '') === scope)
  const scopedLessons = scope === '' ? lessons.items : lessons.items.filter(item => (item.project ?? '') === scope)
  const latest = scopedMemories.reduce((acc, item) => (item.updatedAt ?? '') > acc ? item.updatedAt : acc, '')

  return {
    ok: true,
    server: {
      baseUrl: diagnosticBaseUrl(config),
      authenticated: (await resolveSecret(config)) !== '',
      latencyMs,
    },
    scope: scope === '' ? null : scope,
    counts: {
      memories: scopedMemories.length,
      memoriesAll: memories.items.length,
      lessons: scopedLessons.length,
      lessonsAll: lessons.items.length,
      slots: slots.items.length,
      sessions: Array.isArray(sessions?.sessions) ? sessions.sessions.length : 0,
      sessionsApprox: true,
      projects: projects.length,
    },
    projects,
    latestMemoryAt: latest,
    refreshedAt: new Date().toISOString(),
  }
}

/** `GET /api/agentmemory/memories` — filtered, paginated memories. */
async function memoriesRoute(config, url) {
  const project = text(url.searchParams.get('project'))
  const query = text(url.searchParams.get('q')).toLowerCase()
  const limit = intParam(url, 'limit', 20, 1, MAX_LIMIT)
  const offset = intParam(url, 'offset', 0, 0, 1_000_000)
  const { items, total } = await loadMemories(config, url.searchParams.get('refresh') === '1')

  let list = items
  if (project !== '') list = list.filter(memory => (memory.project ?? '') === project)
  if (query !== '') {
    list = list.filter(memory => haystack(
      memory.title, memory.content, memory.concepts, memory.files, memory.type, memory.project,
    ).includes(query))
  }

  return {
    ok: true,
    total: list.length,
    matched: list.length,
    all: total,
    offset,
    limit,
    items: list.slice(offset, offset + limit).map(compactMemory),
  }
}

/** `GET /api/agentmemory/lessons` — filtered lessons. */
async function lessonsRoute(config, url) {
  const project = text(url.searchParams.get('project'))
  const query = text(url.searchParams.get('q')).toLowerCase()
  const limit = intParam(url, 'limit', 40, 1, 200)
  const offset = intParam(url, 'offset', 0, 0, 1_000_000)
  const { items } = await loadLessons(config, url.searchParams.get('refresh') === '1')

  let list = items
  if (project !== '') list = list.filter(lesson => (lesson.project ?? '') === project)
  if (query !== '') {
    list = list.filter(lesson => haystack(lesson.content, lesson.context, lesson.tags, lesson.project).includes(query))
  }

  return {
    ok: true,
    total: list.length,
    offset,
    limit,
    items: list.slice(offset, offset + limit).map(compactLesson),
  }
}

/** `GET /api/agentmemory/sessions` — newest sessions, cursor paginated. */
async function sessionsRoute(config, url) {
  const project = text(url.searchParams.get('project'))
  const cursor = text(url.searchParams.get('cursor'))
  const limit = intParam(url, 'limit', 25, 1, MAX_LIMIT)

  const params = new URLSearchParams({ limit: String(limit) })
  if (project !== '') params.set('project', project)
  if (cursor !== '') params.set('cursor', cursor)

  const page = await callDaemon(config, `/agentmemory/sessions?${params.toString()}`)
  const items = Array.isArray(page?.sessions) ? page.sessions : []
  return {
    ok: true,
    total: items.length,
    nextCursor: typeof page?.nextCursor === 'string' ? page.nextCursor : '',
    items: items.map(compactSession),
  }
}

/** `GET /api/agentmemory/slots` — memory slots with their content. */
async function slotsRoute(config, url) {
  const query = text(url.searchParams.get('q')).toLowerCase()
  const { items } = await loadSlots(config, url.searchParams.get('refresh') === '1')
  const list = query === ''
    ? items
    : items.filter(slot => haystack(slot.label, slot.description, slot.content, slot.scope).includes(query))

  return { ok: true, total: list.length, limit: list.length, offset: 0, items: list.map(compactSlot) }
}

/** Route table. */
const ROUTES = {
  '/overview': overview,
  '/memories': memoriesRoute,
  '/lessons': lessonsRoute,
  '/sessions': sessionsRoute,
  '/slots': slotsRoute,
}

/** One request: local-only, GET-only except the cache reset. */
async function handleRequest(config, request, response) {
  if (!isTrustedRequest(request)) {
    sendJson(response, 403, { ok: false, error: { kind: 'forbidden', message: 'Маршрут доступен только локальному интерфейсу.' } })
    return
  }

  const url = new URL(request.url ?? '/', 'http://localhost')
  const path = url.pathname.startsWith(PREFIX) ? url.pathname.slice(PREFIX.length) : url.pathname

  if (path === '/refresh') {
    if (request.method !== 'POST') {
      sendJson(response, 405, { ok: false, error: { kind: 'method', message: 'Только POST.' } })
      return
    }
    caches.clear()
    invalidateSecret()
    sendJson(response, 200, { ok: true, refreshedAt: new Date().toISOString() })
    return
  }

  if (request.method !== 'GET' && request.method !== 'HEAD') {
    sendJson(response, 405, { ok: false, error: { kind: 'method', message: 'Только GET.' } })
    return
  }

  const handler = ROUTES[path]
  if (handler === undefined) {
    sendJson(response, 404, { ok: false, error: { kind: 'not-found', message: `Неизвестный маршрут: ${path}` } })
    return
  }

  try {
    sendJson(response, 200, await handler(config, url))
  } catch (error) {
    if (error instanceof UpstreamError) {
      const status = error.kind === 'unauthorized' ? 502 : 502
      sendJson(response, status, { ok: false, error: { kind: error.kind, message: error.message, status: error.status } })
      return
    }
    throw error
  }
}

/**
 * Mount the routes; unloading the plugin removes them.
 * @param ctx - Host context.
 * @param config - Optional row config.
 */
export function apply(ctx, config) {
  for (const [suffix, label] of Object.entries({
    '/overview': 'overview',
    '/memories': 'memories',
    '/lessons': 'lessons',
    '/sessions': 'sessions',
    '/slots': 'slots',
    '/refresh': 'refresh',
  })) {
    ctx.effect(() => ctx.webServer.register({
      kind: 'exact',
      path: `${PREFIX}${suffix}`,
      handler: (request, response) => {
        Promise.resolve(handleRequest(config, request, response)).catch(error => {
          ctx.logger?.warn?.(`agentmemory: ${label} route failed: ${String(error?.stack ?? error)}`)
          sendJson(response, 500, {
            ok: false,
            error: { kind: 'internal', message: String(error?.message ?? error) },
          })
        })
      },
    }), `agentmemory: ${PREFIX}${suffix} route`)
  }
}
