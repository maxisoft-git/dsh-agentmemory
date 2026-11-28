/**
 * dsh-agentmemory — Client half (browser).
 *
 * One left-sidebar row («Память») and the page behind it: a read-only browser
 * over the local agentmemory daemon — memories, lessons, sessions and slots,
 * with a project filter, search, and per-record detail.
 *
 * The page talks only to the Host half's same-origin routes, so the daemon's
 * bearer key never reaches this code and the daemon needs no CORS grant.
 *
 * Styling uses host theme tokens with literal fallbacks only: a renamed token
 * degrades the look, it never breaks the page.
 */
window.__ModuleLoader__.load({
  id: 'dsh-agentmemory',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const {
      useCallback, useEffect, useMemo, useRef, useState,
    } = React

    /** Locale namespace; also the panel key and the Loader row id's kin. */
    const NS = 'dsh-agentmemory'

    /** List id in `sidebar.panellist` and the matching key in `main`. */
    const PANEL_ID = 'dsh-agentmemory'

    /** Same-origin routes served by the Host half. */
    const API = '/api/agentmemory'

    /** Where the page remembers the last tab and project filter. */
    const STORE_KEY = 'dsh-agentmemory:view'

    const DICT = {
      en: {
        title: 'Memory',
        subtitle: 'The agent’s local memory from agentmemory',
        'action.refresh': 'Refresh',
        'action.retry': 'Try again',
        'action.copy': 'Copy',
        'action.copied': 'Copied',
        'action.clear': 'Clear search',
        'action.more': 'Show more',
        'action.loading': 'Loading…',
        'search.memories': 'Search memories',
        'search.lessons': 'Search lessons',
        'search.sessions': 'Search sessions',
        'search.slots': 'Search slots',
        'filter.all': 'All projects',
        'filter.project': 'Project filter',
        'tab.memories': 'Memories',
        'tab.lessons': 'Lessons',
        'tab.sessions': 'Sessions',
        'tab.slots': 'Slots',
        'metric.memories': 'memories',
        'metric.lessons': 'lessons',
        'metric.sessions': 'sessions',
        'metric.slots': 'slots',
        'status.loading': 'connecting…',
        'status.online': 'online',
        'status.offline': 'offline',
        'status.denied': 'key rejected',
        'status.updated': 'updated',
        'state.loading': 'Reading memory…',
        'state.empty': 'Nothing found',
        'state.emptyHint': 'Try another query, or clear the project filter.',
        'error.title': 'Agent memory is unavailable',
        'error.hint': 'Check the daemon with `am-project health`; it listens on 127.0.0.1:3111 by default.',
        'error.retry': 'Try again',
        'card.id': 'id',
        'card.type': 'type',
        'card.project': 'project',
        'card.created': 'created',
        'card.updated': 'updated',
        'card.strength': 'strength',
        'card.concepts': 'concepts',
        'card.files': 'files',
        'card.sessions': 'sessions',
        'card.confidence': 'confidence',
        'card.tags': 'tags',
        'card.context': 'context',
        'card.source': 'source',
        'card.observations': 'observations',
        'card.started': 'started',
        'card.cwd': 'directory',
        'card.agent': 'agent',
        'card.scope': 'scope',
        'card.limit': 'size limit',
        'card.chars': 'characters',
        'card.pinned': 'pinned',
        'card.readOnly': 'read-only',
        'card.status': 'status',
        'card.open': 'Open record',
        'when.now': 'now',
        'when.yesterday': 'yesterday',
        'when.minute': 'min',
        'chip.chars': '{used} of {size}',
        'count.memories': 'memories: {n}',
        'count.lessons': 'lessons: {n}',
        'count.sessions': 'sessions: {n}',
        'count.slots': 'slots: {n}',
        'card.obsShort': 'obs.',
        'sessionState.active': 'active',
        'sessionState.completed': 'completed',
        'sessionState.idle': 'idle',
        'sessionState.abandoned': 'abandoned',
        'sessionState.archived': 'archived',
        'count.filtered': '{n} of {total}',
        'count.sessionsApprox': '{n} latest',
        'type.fact': 'fact',
        'type.architecture': 'architecture',
        'type.workflow': 'workflow',
        'type.bug': 'bug',
        'type.pattern': 'pattern',
        'type.preference': 'preference',
      },
      ru: {
        title: 'Память',
        subtitle: 'Локальная память агента из agentmemory',
        'action.refresh': 'Обновить',
        'action.retry': 'Повторить',
        'action.copy': 'Копировать',
        'action.copied': 'Скопировано',
        'action.clear': 'Очистить поиск',
        'action.more': 'Показать ещё',
        'action.loading': 'Загружаем…',
        'search.memories': 'Поиск по записям',
        'search.lessons': 'Поиск по урокам',
        'search.sessions': 'Поиск по сессиям',
        'search.slots': 'Поиск по слотам',
        'filter.all': 'Все проекты',
        'filter.project': 'Фильтр по проекту',
        'tab.memories': 'Записи',
        'tab.lessons': 'Уроки',
        'tab.sessions': 'Сессии',
        'tab.slots': 'Слоты',
        'metric.memories': 'записей',
        'metric.lessons': 'уроков',
        'metric.sessions': 'сессий',
        'metric.slots': 'слотов',
        'status.loading': 'подключение…',
        'status.online': 'онлайн',
        'status.offline': 'нет связи',
        'status.denied': 'ключ отклонён',
        'status.updated': 'обновлено',
        'state.loading': 'Читаем память…',
        'state.empty': 'Ничего не найдено',
        'state.emptyHint': 'Измените запрос или сбросьте фильтр проекта.',
        'error.title': 'Память недоступна',
        'error.hint': 'Проверьте демон: `am-project health`. По умолчанию он слушает 127.0.0.1:3111.',
        'error.retry': 'Повторить',
        'card.id': 'id',
        'card.type': 'тип',
        'card.project': 'проект',
        'card.created': 'создано',
        'card.updated': 'обновлено',
        'card.strength': 'вес',
        'card.concepts': 'концепты',
        'card.files': 'файлы',
        'card.sessions': 'сессии',
        'card.confidence': 'уверенность',
        'card.tags': 'теги',
        'card.context': 'контекст',
        'card.source': 'источник',
        'card.observations': 'наблюдений',
        'card.started': 'начата',
        'card.cwd': 'каталог',
        'card.agent': 'агент',
        'card.scope': 'скоуп',
        'card.limit': 'лимит',
        'card.chars': 'символов',
        'card.pinned': 'закреплён',
        'card.readOnly': 'только чтение',
        'card.status': 'статус',
        'card.open': 'Открыть запись',
        'when.now': 'сейчас',
        'when.yesterday': 'вчера',
        'when.minute': 'мин',
        'chip.chars': '{used} из {size}',
        'count.memories': 'записей: {n}',
        'count.lessons': 'уроков: {n}',
        'count.sessions': 'сессий: {n}',
        'count.slots': 'слотов: {n}',
        'card.obsShort': 'набл.',
        'sessionState.active': 'активна',
        'sessionState.completed': 'завершена',
        'sessionState.idle': 'ожидание',
        'sessionState.abandoned': 'прервана',
        'sessionState.archived': 'в архиве',
        'count.filtered': '{n} из {total}',
        'count.sessionsApprox': 'последние {n}',
        'type.fact': 'факт',
        'type.architecture': 'архитектура',
        'type.workflow': 'сценарий',
        'type.bug': 'баг',
        'type.pattern': 'паттерн',
        'type.preference': 'предпочтение',
      },
    }

    /** Bound translator; replaced by the locale service in `apply`. */
    let translate = key => key

    /** Translate one key, tolerating a missing dictionary entry. */
    function t(key, params) {
      const value = translate(key, params)
      return typeof value === 'string' ? value : key
    }

    /** Read the remembered tab and project filter. */
    function readStored() {
      try {
        const raw = window.localStorage.getItem(STORE_KEY)
        const parsed = raw === null ? null : JSON.parse(raw)
        return parsed !== null && typeof parsed === 'object' ? parsed : {}
      } catch {
        return {}
      }
    }

    /** Remember one preference without letting storage failures matter. */
    function writeStored(patch) {
      try {
        window.localStorage.setItem(STORE_KEY, JSON.stringify({ ...readStored(), ...patch }))
      } catch {
        /* private mode and quota errors are not worth a broken page */
      }
    }

    /** Format a number for the current browser locale. */
    function num(value) {
      return new Intl.NumberFormat().format(Number(value) || 0)
    }

    /** Compact timestamp: time today, «вчера», then a short date. */
    function when(iso) {
      if (typeof iso !== 'string' || iso === '') return ''
      const date = new Date(iso)
      if (Number.isNaN(date.getTime())) return ''
      const now = Date.now()
      const delta = now - date.getTime()
      if (delta >= 0 && delta < 60_000) return t('when.now')
      if (delta >= 0 && delta < 3_600_000) return `${Math.round(delta / 60_000)} ${t('when.minute')}`
      const clock = date.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
      const today = new Date()
      if (today.toDateString() === date.toDateString()) return clock
      const yesterday = new Date(today.getTime() - 86_400_000)
      if (yesterday.toDateString() === date.toDateString()) return `${t('when.yesterday')} ${clock}`
      const sameYear = today.getFullYear() === date.getFullYear()
      return date.toLocaleDateString(undefined, {
        day: 'numeric',
        month: 'short',
        ...(sameYear ? {} : { year: 'numeric' }),
      })
    }

    /** The body text left after the title, so a card never repeats itself. */
    function previewOf(title, content) {
      const text = String(content ?? '').trim()
      if (title === '' || text === '') return text
      // The record title is the first line, sometimes truncated: drop that
      // whole line rather than cutting the heading mid-word.
      const line = firstLine(text)
      if (line !== '' && line.startsWith(title)) {
        return text.slice(text.indexOf(line) + line.length).trim()
      }
      return text
    }

    /** Split content into a short heading and the rest that follows it. */
    function splitHeading(content, max) {
      const text = String(content ?? '').trim()
      const line = firstLine(text)
      if (line === '') return { title: '', rest: '' }
      const cut = line.length > max ? line.slice(0, max).replace(/\s+\S*$/, '') : line
      const title = cut === line ? cut : `${cut}…`
      return { title, rest: cut === '' ? text : text.slice(cut.length).trim() }
    }

    /** First non-empty line of a long text, for a title fallback. */
    function firstLine(text) {
      const line = String(text ?? '').split('\n').map(part => part.trim()).find(Boolean)
      return line === undefined ? '' : line
    }

    /** Join a list value for a metadata cell. */
    function joinList(value) {
      return Array.isArray(value) ? value.filter(Boolean).join(', ') : String(value ?? '')
    }

    /** Copy text and flash the button label. */
    function useCopy() {
      const [copiedKey, setCopiedKey] = useState('')
      const timer = useRef(0)
      const copy = useCallback((key, text) => {
        const write = navigator.clipboard?.writeText?.(text)
        const done = () => {
          setCopiedKey(key)
          window.clearTimeout(timer.current)
          timer.current = window.setTimeout(() => setCopiedKey(''), 1600)
        }
        if (write === undefined) done()
        else write.then(done, () => {})
      }, [])
      useEffect(() => () => window.clearTimeout(timer.current), [])
      return { copiedKey, copy }
    }

    /** Debounce a fast-changing value. */
    function useDebounced(value, delay) {
      const [settled, setSettled] = useState(value)
      useEffect(() => {
        const id = window.setTimeout(() => setSettled(value), delay)
        return () => window.clearTimeout(id)
      }, [value, delay])
      return settled
    }

    /** Fetch one same-origin JSON route, keeping stale data during a reload. */
    function useJson(path) {
      const [state, setState] = useState({ status: 'loading', data: null, error: null })
      const [nonce, setNonce] = useState(0)
      useEffect(() => {
        let alive = true
        setState(previous => ({ status: previous.data === null ? 'loading' : 'refreshing', data: previous.data, error: null }))
        fetch(path, { headers: { accept: 'application/json' } })
          .then(async response => {
            const body = await response.json().catch(() => null)
            if (!response.ok || body?.ok === false) {
              throw new Error(body?.error?.message ?? `HTTP ${response.status}`)
            }
            return body
          })
          .then(body => {
            if (alive) setState({ status: 'ready', data: body, error: null })
          })
          .catch(error => {
            if (!alive) return
            setState(previous => ({
              status: previous.data === null ? 'error' : 'ready',
              data: previous.data,
              error: String(error?.message ?? error),
            }))
          })
        return () => { alive = false }
      }, [path, nonce])
      return [state, useCallback(() => setNonce(value => value + 1), [])]
    }

    /** Cursor-paged sessions: the first page replaces, later pages append. */
    function useSessions(project, revision) {
      const [items, setItems] = useState([])
      const [cursor, setCursor] = useState('')
      const [status, setStatus] = useState('loading')
      const [error, setError] = useState(null)

      const load = useCallback(async (nextCursor) => {
        setStatus('loading')
        setError(null)
        const params = new URLSearchParams({ limit: '25', rev: String(revision) })
        if (project !== '') params.set('project', project)
        if (nextCursor !== '') params.set('cursor', nextCursor)
        try {
          const response = await fetch(`${API}/sessions?${params.toString()}`, {
            headers: { accept: 'application/json' },
          })
          const body = await response.json().catch(() => null)
          if (!response.ok || body?.ok === false) {
            throw new Error(body?.error?.message ?? `HTTP ${response.status}`)
          }
          setItems(previous => (nextCursor === '' ? body.items : [...previous, ...body.items]))
          setCursor(typeof body.nextCursor === 'string' ? body.nextCursor : '')
          setStatus('ready')
        } catch (failure) {
          setError(String(failure?.message ?? failure))
          setStatus('ready')
        }
      }, [project, revision])

      useEffect(() => {
        setItems([])
        setCursor('')
        load('')
      }, [load])

      return { items, cursor, status, error, more: () => load(cursor), reload: () => load('') }
    }

    // ---------------------------------------------------------------- styles

    const CSS = `
      .amx-page {
        --amx-inset: clamp(20px, 3.4vw, 44px);
        display: flex;
        flex-direction: column;
        height: 100%;
        min-height: 0;
        box-sizing: border-box;
        background: var(--dsw-alias-bg-base, #ffffff);
        color: var(--dsw-alias-label-primary, #17181a);
      }
      .amx-col { width: 100%; max-width: 960px; margin: 0 auto; }

      .amx-head {
        flex: none;
        box-sizing: border-box;
        padding: calc(var(--dsh-frame-top-clearance, 0px) + 22px) var(--amx-inset) 0;
      }
      .amx-titleRow { display: flex; align-items: center; gap: 10px; min-width: 0; flex-wrap: wrap; }
      .amx-title {
        margin: 0;
        font-size: 20px;
        font-weight: 500;
        line-height: 28px;
        letter-spacing: -0.01em;
      }
      .amx-status {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        height: 22px;
        padding: 0 9px 0 7px;
        border-radius: 999px;
        border: 1px solid var(--dsw-alias-border-l2, #e4e4e4);
        background: var(--dsw-alias-bg-layer-1, #ffffff);
        color: var(--dsw-alias-label-secondary, #66696e);
        font-size: 11.5px;
        line-height: 1;
        white-space: nowrap;
      }
      .amx-dot { width: 6px; height: 6px; border-radius: 50%; flex: none; background: var(--dsw-alias-label-tertiary, #9a9da3); }
      .amx-dot[data-state='online'] { background: var(--dsw-alias-state-success-primary, #16a34a); }
      .amx-dot[data-state='offline'], .amx-dot[data-state='denied'] { background: var(--dsw-alias-state-error-primary, #dc2626); }
      .amx-dot[data-state='loading'] { animation: amx-blink 1.1s ease-in-out infinite; }

      .amx-headActions { margin-left: auto; display: flex; align-items: center; gap: 10px; }
      .amx-updated { font-size: 11.5px; color: var(--dsw-alias-label-tertiary, #9a9da3); white-space: nowrap; }

      .amx-btn {
        appearance: none;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 6px;
        height: 30px;
        padding: 0 11px;
        border-radius: 9px;
        border: 1px solid var(--dsw-alias-border-l2, #e4e4e4);
        background: var(--dsw-alias-bg-layer-1, #ffffff);
        color: inherit;
        font: inherit;
        font-size: 12.5px;
        line-height: 1;
        cursor: pointer;
        white-space: nowrap;
      }
      .amx-btn:hover { background: var(--dsw-alias-interactive-bg-hover, #f4f4f5); border-color: var(--dsw-alias-border-l4, #cfcfd2); }
      .amx-btn:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary, #3d63b8); outline-offset: 2px; }
      .amx-btn[aria-busy='true'] { opacity: 0.7; }
      .amx-btn:disabled { opacity: 0.55; cursor: default; }

      .amx-sub { margin: 4px 0 0; font-size: 13px; line-height: 20px; color: var(--dsw-alias-label-secondary, #66696e); }
      .amx-mono { font-family: var(--ds-font-family-code, ui-monospace, SFMono-Regular, Menlo, monospace); font-size: 0.94em; }

      .amx-controls { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; margin-top: 16px; }
      .amx-search { position: relative; flex: 1 1 260px; max-width: 420px; min-width: 180px; }
      .amx-searchInput {
        width: 100%;
        height: 34px;
        box-sizing: border-box;
        padding: 0 30px 0 33px;
        border-radius: 10px;
        border: 1px solid var(--dsw-alias-border-l2, #e4e4e4);
        background: var(--dsw-alias-bg-layer-1, #ffffff);
        color: inherit;
        font: inherit;
        font-size: 13px;
      }
      .amx-searchInput::placeholder { color: var(--dsw-alias-label-tertiary, #9a9da3); }
      .amx-searchInput::-webkit-search-cancel-button, .amx-searchInput::-webkit-search-decoration { display: none; }
      .amx-searchInput:focus {
        outline: none;
        border-color: var(--dsw-alias-border-selected, var(--dsw-alias-brand-primary, #3d63b8));
        box-shadow: 0 0 0 3px color-mix(in srgb, var(--dsw-alias-brand-primary, #3d63b8) 14%, transparent);
      }
      .amx-searchIcon {
        position: absolute;
        left: 10px;
        top: 50%;
        transform: translateY(-50%);
        color: var(--dsw-alias-label-tertiary, #9a9da3);
        pointer-events: none;
        display: flex;
      }
      .amx-clear {
        position: absolute;
        right: 6px;
        top: 50%;
        transform: translateY(-50%);
        width: 22px;
        height: 22px;
        display: flex;
        align-items: center;
        justify-content: center;
        border: 0;
        border-radius: 6px;
        background: transparent;
        color: var(--dsw-alias-label-tertiary, #9a9da3);
        cursor: pointer;
      }
      .amx-clear:hover { background: var(--dsw-alias-interactive-bg-hover, #f4f4f5); color: var(--dsw-alias-label-primary, #17181a); }

      .amx-select {
        height: 34px;
        max-width: 260px;
        min-width: 150px;
        box-sizing: border-box;
        padding: 0 30px 0 10px;
        border-radius: 10px;
        border: 1px solid var(--dsw-alias-border-l2, #e4e4e4);
        background-color: var(--dsw-alias-bg-layer-1, #ffffff);
        color: inherit;
        font: inherit;
        font-size: 12.5px;
        cursor: pointer;
        appearance: none;
        background-image: linear-gradient(45deg, transparent 50%, currentColor 50%), linear-gradient(135deg, currentColor 50%, transparent 50%);
        background-position: calc(100% - 15px) 14px, calc(100% - 10px) 14px;
        background-size: 5px 5px, 5px 5px;
        background-repeat: no-repeat;
      }
      .amx-select:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary, #3d63b8); outline-offset: 2px; }
      .amx-select:disabled { opacity: 0.5; cursor: default; }

      .amx-metrics { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 8px; margin-top: 16px; }
      .amx-metric {
        appearance: none;
        text-align: left;
        border: 1px solid var(--dsw-alias-border-l2, #e4e4e4);
        background: var(--dsw-alias-bg-layer-1, #ffffff);
        border-radius: 12px;
        padding: 9px 12px 10px;
        font: inherit;
        color: inherit;
        cursor: pointer;
        min-width: 0;
      }
      .amx-metric:hover { border-color: var(--dsw-alias-border-l4, #cfcfd2); }
      .amx-metric:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary, #3d63b8); outline-offset: 2px; }
      .amx-metric[aria-pressed='true'] {
        border-color: color-mix(in srgb, var(--dsw-alias-brand-primary, #3d63b8) 50%, var(--dsw-alias-border-l2, #e4e4e4));
        background: color-mix(in srgb, var(--dsw-alias-brand-primary, #3d63b8) 6%, var(--dsw-alias-bg-layer-1, #ffffff));
      }
      .amx-metricValue { font-size: 22px; font-weight: 550; line-height: 1.15; font-variant-numeric: tabular-nums; }
      .amx-metricLabel {
        margin-top: 2px;
        font-size: 11.5px;
        line-height: 1.3;
        color: var(--dsw-alias-label-secondary, #66696e);
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .amx-tabs {
        display: inline-flex;
        gap: 2px;
        padding: 2px;
        margin-top: 16px;
        border-radius: 10px;
        background: var(--dsw-alias-bg-layer-2, #f4f4f5);
        max-width: 100%;
        overflow-x: auto;
      }
      .amx-tab {
        appearance: none;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        height: 28px;
        padding: 0 12px;
        border: 0;
        border-radius: 8px;
        background: transparent;
        color: var(--dsw-alias-label-secondary, #66696e);
        font: inherit;
        font-size: 12.5px;
        line-height: 1;
        cursor: pointer;
        white-space: nowrap;
      }
      .amx-tab:hover { color: var(--dsw-alias-label-primary, #17181a); }
      .amx-tab:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary, #3d63b8); outline-offset: 2px; }
      .amx-tab[aria-selected='true'] {
        background: var(--dsw-alias-bg-layer-1, #ffffff);
        color: var(--dsw-alias-label-primary, #17181a);
        font-weight: 550;
        box-shadow: 0 1px 2px rgba(0, 0, 0, 0.08);
      }
      .amx-tabCount { font-size: 10.5px; font-variant-numeric: tabular-nums; color: var(--dsw-alias-label-tertiary, #9a9da3); }

      .amx-body { flex: 1; min-height: 0; overflow: auto; padding: 14px var(--amx-inset) 48px; }
      .amx-list { display: flex; flex-direction: column; gap: 8px; }

      .amx-card {
        border: 1px solid var(--dsw-alias-border-l2, #e4e4e4);
        border-radius: 12px;
        background: var(--dsw-alias-bg-layer-1, #ffffff);
        overflow: hidden;
      }
      .amx-card:hover { border-color: var(--dsw-alias-border-l3, #dedee1); }
      .amx-card[data-open='true'] { border-color: var(--dsw-alias-border-l4, #cfcfd2); }

      .amx-cardHead {
        display: flex;
        align-items: flex-start;
        gap: 10px;
        width: 100%;
        box-sizing: border-box;
        padding: 11px 13px 6px;
        background: none;
        border: 0;
        color: inherit;
        font: inherit;
        text-align: left;
        cursor: pointer;
      }
      .amx-cardHead:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary, #3d63b8); outline-offset: -2px; border-radius: 10px; }
      .amx-cardMain { flex: 1; min-width: 0; }
      .amx-titleLine { display: flex; align-items: baseline; gap: 8px; min-width: 0; }
      .amx-cardTitle {
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        font-size: 13.5px;
        font-weight: 550;
        line-height: 1.4;
        overflow-wrap: anywhere;
        overflow: hidden;
      }
      .amx-cardPreview {
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;
        margin: 4px 0 0;
        font-size: 12.5px;
        line-height: 1.5;
        color: var(--dsw-alias-label-secondary, #66696e);
        white-space: normal;
        overflow: hidden;
      }
      .amx-chev { flex: none; color: var(--dsw-alias-label-tertiary, #9a9da3); display: flex; padding-top: 3px; transition: transform 0.16s ease; }
      .amx-cardHead[aria-expanded='true'] .amx-chev { transform: rotate(90deg); }

      .amx-cardFoot { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 0 13px 11px; }
      .amx-cardBody { border-top: 1px solid var(--dsw-alias-border-l2, #e4e4e4); padding: 12px 13px 13px; }

      .amx-badge {
        display: inline-flex;
        align-items: center;
        height: 18px;
        padding: 0 6px;
        border-radius: 6px;
        font-size: 10.5px;
        font-weight: 600;
        line-height: 1;
        letter-spacing: 0.01em;
        flex: none;
        color: var(--dsw-alias-label-secondary, #66696e);
        border: 1px solid color-mix(in srgb, currentColor 26%, transparent);
        background: color-mix(in srgb, currentColor 8%, transparent);
      }
      .amx-badge[data-type='bug'] { color: var(--dsw-alias-state-error-primary, #dc2626); }
      .amx-badge[data-type='workflow'] { color: var(--dsw-alias-state-success-primary, #16a34a); }
      .amx-badge[data-type='pattern'] { color: var(--dsw-alias-state-warn-primary, #b45309); }
      .amx-badge[data-type='architecture'] { color: var(--dsw-alias-state-business-primary, #7c3aed); }
      .amx-badge[data-type='preference'] { color: var(--dsw-alias-brand-primary, #3d63b8); }

      .amx-chip {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        max-width: 100%;
        height: 20px;
        padding: 0 7px;
        border-radius: 999px;
        background: var(--dsw-alias-bg-layer-2, #f4f4f5);
        color: var(--dsw-alias-label-secondary, #66696e);
        font-size: 11px;
        line-height: 1;
      }
      .amx-chip > span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
      .amx-chip[data-tone='project'] { background: color-mix(in srgb, var(--dsw-alias-brand-primary, #3d63b8) 10%, transparent); color: var(--dsw-alias-brand-primary, #3d63b8); }
      .amx-when { font-size: 11.5px; color: var(--dsw-alias-label-tertiary, #9a9da3); white-space: nowrap; }

      .amx-full { margin: 0; font-size: 12.5px; line-height: 1.6; white-space: pre-wrap; overflow-wrap: anywhere; }
      .amx-pre {
        margin: 0;
        padding: 10px 12px;
        border-radius: 10px;
        border: 1px solid var(--dsw-alias-border-l2, #e4e4e4);
        background: var(--dsw-alias-bg-layer-2, #f4f4f5);
        font-family: var(--ds-font-family-code, ui-monospace, SFMono-Regular, Menlo, monospace);
        font-size: 11.5px;
        line-height: 1.55;
        white-space: pre-wrap;
        overflow-wrap: anywhere;
        max-height: 380px;
        overflow: auto;
      }
      .amx-metaGrid { display: grid; grid-template-columns: max-content minmax(0, 1fr); gap: 5px 14px; margin: 12px 0 0; font-size: 11.5px; line-height: 1.45; }
      .amx-metaKey { color: var(--dsw-alias-label-tertiary, #9a9da3); white-space: nowrap; }
      .amx-metaVal { color: var(--dsw-alias-label-secondary, #66696e); overflow-wrap: anywhere; }
      .amx-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }

      .amx-empty { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 56px 20px; text-align: center; }
      .amx-emptyMark { color: var(--dsw-alias-label-tertiary, #9a9da3); display: flex; margin-bottom: 2px; }
      .amx-emptyTitle { font-size: 14px; font-weight: 550; }
      .amx-emptyText { font-size: 12.5px; line-height: 1.5; color: var(--dsw-alias-label-secondary, #66696e); max-width: 420px; }

      .amx-banner {
        display: flex;
        align-items: flex-start;
        gap: 10px;
        margin-bottom: 12px;
        padding: 12px 14px;
        border-radius: 12px;
        border: 1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary, #dc2626) 34%, var(--dsw-alias-border-l2, #e4e4e4));
        background: color-mix(in srgb, var(--dsw-alias-state-error-primary, #dc2626) 6%, var(--dsw-alias-bg-layer-1, #ffffff));
      }
      .amx-bannerIcon { flex: none; color: var(--dsw-alias-state-error-primary, #dc2626); display: flex; padding-top: 1px; }
      .amx-bannerTitle { font-size: 13px; font-weight: 550; }
      .amx-bannerText { margin: 2px 0 0; font-size: 12px; line-height: 1.5; color: var(--dsw-alias-label-secondary, #66696e); }
      .amx-banner .amx-btn { margin-top: 8px; }

      .amx-skelCard { border: 1px solid var(--dsw-alias-border-l2, #e4e4e4); border-radius: 12px; padding: 13px; display: flex; flex-direction: column; gap: 8px; }
      .amx-skel { height: 11px; border-radius: 6px; background: var(--dsw-alias-bg-skeleton, var(--dsw-alias-bg-layer-2, #f4f4f5)); animation: amx-pulse 1.4s ease-in-out infinite; }
      .amx-skel[data-w='70'] { width: 70%; }
      .amx-skel[data-w='45'] { width: 45%; }
      .amx-skel[data-w='30'] { width: 30%; }

      .amx-footerRow { display: flex; align-items: center; justify-content: center; gap: 10px; padding: 16px 0 0; }

      @keyframes amx-pulse { 0%, 100% { opacity: 0.55; } 50% { opacity: 1; } }
      @keyframes amx-blink { 0%, 100% { opacity: 0.35; } 50% { opacity: 1; } }

      @media (prefers-reduced-motion: reduce) {
        .amx-skel, .amx-dot[data-state='loading'] { animation: none; }
        .amx-chev { transition: none; }
      }
      @media (max-width: 767px) {
        .amx-page { --amx-inset: 16px; }
        .amx-metrics { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .amx-search { max-width: none; flex-basis: 100%; }
        .amx-select { max-width: none; }
      }
      @media (pointer: coarse) {
        .amx-searchInput, .amx-select { font-size: 16px; }
      }
    `

    // ----------------------------------------------------------------- icons

    /** The memory-chip mark used in the sidebar row. */
    function MemoryMark({ size = 18 }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.7,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
        focusable: 'false',
        style: { display: 'block' },
      },
      h('rect', { x: 6.5, y: 6.5, width: 11, height: 11, rx: 3 }),
      h('path', {
        d: 'M9.5 3.5v3M14.5 3.5v3M9.5 17.5v3M14.5 17.5v3M3.5 9.5h3M3.5 14.5h3M17.5 9.5h3M17.5 14.5h3',
      }))
    }

    /** Small line icons used by the page chrome. */
    const Path = {
      search: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14Zm5 12 4 4',
      close: 'M6 6l12 12M18 6 6 18',
      refresh: 'M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7',
      chevron: 'M9 6l6 6-6 6',
      alert: 'M12 8v5M12 16.5h.01M10.3 3.9 2.6 17.2A2 2 0 0 0 4.3 20h15.4a2 2 0 0 0 1.7-2.8L13.7 3.9a2 2 0 0 0-3.4 0Z',
      copy: 'M9 9V6a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-3M6 9h7a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2Z',
      stack: 'M12 3 3 8l9 5 9-5-9-5ZM3 12l9 5 9-5M3 16l9 5 9-5',
    }

    /** One stroke icon. */
    function Icon({ name, size = 14, style }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.8,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
        focusable: 'false',
        style: { display: 'block', ...(style ?? {}) },
      }, h('path', { d: Path[name] ?? '' }))
    }

    // ------------------------------------------------------------ small bits

    /** A label chip that can carry a project tone. */
    function Chip({ tone, title, children }) {
      return h('span', { className: 'amx-chip', 'data-tone': tone ?? undefined, title }, h('span', null, children))
    }

    /** One metadata row inside an expanded record. */
    function MetaRow({ label, value }) {
      if (value === null || value === undefined || value === '') return null
      return h(React.Fragment, null,
        h('span', { className: 'amx-metaKey' }, label),
        h('span', { className: 'amx-metaVal' }, value))
    }

    /** Metadata grid built from label/value pairs. */
    function MetaGrid({ rows }) {
      const visible = rows.filter(row => row.value !== null && row.value !== undefined && row.value !== '')
      if (visible.length === 0) return null
      return h('dl', { className: 'amx-metaGrid' },
        visible.map((row, index) => h(MetaRow, { key: index, label: row.label, value: row.value })))
    }

    /** Copy-to-clipboard action bound to one record. */
    function CopyButton({ id, text }) {
      const { copiedKey, copy } = useCopy()
      const copied = copiedKey === id
      return h('button', {
        type: 'button',
        className: 'amx-btn',
        onClick: () => copy(id, text),
      }, h(Icon, { name: 'copy' }), copied ? t('action.copied') : t('action.copy'))
    }

    /** The expandable shell shared by every record kind. */
    function RecordCard({ open, onToggle, badge, title, preview, chips, whenText, body }) {
      const panelId = `amx-body-${React.useId()}`
      return h('article', { className: 'amx-card', 'data-open': open ? 'true' : 'false' },
        h('button', {
          type: 'button',
          className: 'amx-cardHead',
          'aria-expanded': open ? 'true' : 'false',
          'aria-controls': panelId,
          'aria-label': title === '' ? t('card.open') : undefined,
          onClick: onToggle,
        },
        h('span', { className: 'amx-cardMain' },
          h('span', { className: 'amx-titleLine' },
            badge === null ? null : badge,
            h('span', { className: 'amx-cardTitle' }, title)),
          preview === null ? null : h('span', { className: 'amx-cardPreview' }, preview)),
        h('span', { className: 'amx-chev' }, h(Icon, { name: 'chevron', size: 13 }))),
        h('div', { className: 'amx-cardFoot' },
          chips.map((chip, index) => h(Chip, { key: index, tone: chip.tone, title: chip.title }, chip.text)),
          whenText === '' ? null : h('span', { className: 'amx-when' }, whenText)),
        open ? h('div', { className: 'amx-cardBody', id: panelId }, body) : null)
    }

    /** A card-shaped loading placeholder. */
    function SkeletonCard() {
      return h('div', { className: 'amx-skelCard', 'aria-hidden': 'true' },
        h('div', { className: 'amx-skel', 'data-w': '45' }),
        h('div', { className: 'amx-skel', 'data-w': '70' }),
        h('div', { className: 'amx-skel', 'data-w': '30' }))
    }

    /** The empty-result state. */
    function EmptyState({ title }) {
      return h('div', { className: 'amx-empty' },
        h('span', { className: 'amx-emptyMark' }, h(MemoryMark, { size: 22 })),
        h('div', { className: 'amx-emptyTitle' }, title ?? t('state.empty')),
        h('div', { className: 'amx-emptyText' }, t('state.emptyHint')))
    }

    /** The failure banner with its retry action. */
    function ErrorBanner({ message, onRetry }) {
      return h('div', { className: 'amx-banner', role: 'alert' },
        h('span', { className: 'amx-bannerIcon' }, h(Icon, { name: 'alert', size: 16 })),
        h('div', null,
          h('div', { className: 'amx-bannerTitle' }, t('error.title')),
          h('p', { className: 'amx-bannerText' }, t('error.hint')),
          message === '' ? null : h('p', { className: 'amx-bannerText', style: { opacity: 0.75 } }, message),
          h('button', { type: 'button', className: 'amx-btn', onClick: onRetry },
            h(Icon, { name: 'refresh' }), t('error.retry'))))
    }

    /** The memory-type badge for an unknown type falls back to the raw value. */
    function typeLabel(type) {
      const key = `type.${type}`
      const value = t(key)
      return value === key ? type : value
    }

    /** A session state as a localized word, or the raw value. */
    function sessionState(value) {
      const key = `sessionState.${value}`
      const label = t(key)
      return label === key ? value : label
    }

    /** Badge that always falls back to the raw type. */
    function TypeChip({ type }) {
      if (typeof type !== 'string' || type === '') return null
      return h('span', { className: 'amx-badge', 'data-type': type }, typeLabel(type))
    }

    // ------------------------------------------------------------ record kinds

    /** One memory record. */
    function MemoryRecord({ memory, open, onToggle }) {
      const chips = []
      chips.push({ text: memory.project === '' ? '—' : memory.project, tone: 'project', title: t('card.project') })
      if (memory.concepts.length > 0) {
        chips.push({ text: memory.concepts.slice(0, 3).map(concept => `#${concept}`).join(' '), title: t('card.concepts') })
        if (memory.concepts.length > 3) chips.push({ text: `+${memory.concepts.length - 3}`, title: t('card.concepts') })
      }
      const rows = [
        { label: t('card.id'), value: h('span', { className: 'amx-mono' }, memory.id) },
        { label: t('card.type'), value: typeLabel(memory.type) },
        { label: t('card.project'), value: memory.project },
        { label: t('card.created'), value: when(memory.createdAt) },
        { label: t('card.updated'), value: when(memory.updatedAt) },
        { label: t('card.strength'), value: memory.strength === null ? null : String(memory.strength) },
        { label: t('card.concepts'), value: joinList(memory.concepts) },
        { label: t('card.files'), value: joinList(memory.files) },
        { label: t('card.sessions'), value: joinList(memory.sessionIds) },
      ]
      const heading = memory.title === '' ? splitHeading(memory.content, 120) : null
      const title = heading === null ? memory.title : heading.title
      const rest = heading === null ? previewOf(title, memory.content) : heading.rest
      return h(RecordCard, {
        open,
        onToggle,
        badge: h(TypeChip, { type: memory.type }),
        title,
        preview: open || rest === '' ? null : rest,
        chips,
        whenText: when(memory.updatedAt),
        body: h(React.Fragment, null,
          h('p', { className: 'amx-full' }, rest === '' ? memory.content : rest),
          h(MetaGrid, { rows }),
          h('div', { className: 'amx-actions' }, h(CopyButton, { id: memory.id, text: memory.content }))),
      })
    }

    /** One lesson record. */
    function LessonRecord({ lesson, open, onToggle }) {
      const chips = []
      if (lesson.project !== '') chips.push({ text: lesson.project, tone: 'project', title: t('card.project') })
      if (lesson.confidence !== null) chips.push({ text: `${Math.round(lesson.confidence * 100)}%`, title: t('card.confidence') })
      for (const tag of lesson.tags.slice(0, 3)) chips.push({ text: `#${tag}`, title: t('card.tags') })
      const rows = [
        { label: t('card.id'), value: h('span', { className: 'amx-mono' }, lesson.id) },
        { label: t('card.project'), value: lesson.project },
        { label: t('card.confidence'), value: lesson.confidence === null ? null : `${Math.round(lesson.confidence * 100)}%` },
        { label: t('card.context'), value: lesson.context },
        { label: t('card.tags'), value: joinList(lesson.tags) },
        { label: t('card.source'), value: lesson.source },
        { label: t('card.updated'), value: when(lesson.updatedAt) },
      ]
      const heading = splitHeading(lesson.content, 130)
      return h(RecordCard, {
        open,
        onToggle,
        badge: null,
        title: heading.title,
        preview: open || heading.rest === '' ? null : heading.rest,
        chips,
        whenText: when(lesson.updatedAt),
        body: h(React.Fragment, null,
          h('p', { className: 'amx-full' }, heading.rest === '' ? lesson.content : heading.rest),
          h(MetaGrid, { rows }),
          h('div', { className: 'amx-actions' }, h(CopyButton, { id: lesson.id, text: lesson.content }))),
      })
    }

    /** One session record. */
    function SessionRecord({ session, open, onToggle }) {
      const chips = []
      if (session.project !== '') chips.push({ text: session.project, tone: 'project', title: t('card.project') })
      chips.push({ text: `${num(session.observationCount)} ${t('card.obsShort')}`, title: t('card.observations') })
      if (session.status !== '') chips.push({ text: sessionState(session.status), title: t('card.status') })
      const rows = [
        { label: t('card.id'), value: h('span', { className: 'amx-mono' }, session.id) },
        { label: t('card.agent'), value: session.agentId },
        { label: t('card.project'), value: session.project },
        { label: t('card.cwd'), value: h('span', { className: 'amx-mono' }, session.cwd) },
        { label: t('card.observations'), value: String(session.observationCount) },
        { label: t('card.status'), value: sessionState(session.status) },
        { label: t('card.started'), value: when(session.startedAt) },
        { label: t('card.updated'), value: when(session.updatedAt) },
      ]
      return h(RecordCard, {
        open,
        onToggle,
        badge: null,
        title: session.project === '' ? firstLine(session.cwd) : session.project,
        preview: open ? null : session.firstPrompt,
        chips,
        whenText: when(session.startedAt),
        body: h(React.Fragment, null,
          h('p', { className: 'amx-full' }, session.firstPrompt === '' ? session.cwd : session.firstPrompt),
          h(MetaGrid, { rows }),
          h('div', { className: 'amx-actions' }, h(CopyButton, { id: session.id, text: `${session.id}\n${session.cwd}` }))),
      })
    }

    /** One memory slot. */
    function SlotRecord({ slot, open, onToggle }) {
      const chips = []
      chips.push({ text: slot.scope === '' ? '—' : slot.scope, title: t('card.scope') })
      if (slot.pinned) chips.push({ text: t('card.pinned') })
      if (slot.readOnly) chips.push({ text: t('card.readOnly') })
      chips.push({
        text: slot.sizeLimit === null
          ? t('chip.chars', { used: num(slot.content.length), size: '—' })
          : t('chip.chars', { used: num(slot.content.length), size: num(slot.sizeLimit) }),
        title: t('card.chars'),
      })
      const rows = [
        { label: t('card.scope'), value: slot.scope },
        { label: t('card.chars'), value: num(slot.content.length) },
        { label: t('card.limit'), value: slot.sizeLimit === null ? null : num(slot.sizeLimit) },
        { label: t('card.created'), value: when(slot.createdAt) },
        { label: t('card.updated'), value: when(slot.updatedAt) },
      ]
      return h(RecordCard, {
        open,
        onToggle,
        badge: null,
        title: slot.label,
        preview: open ? null : (slot.description === '' ? slot.content : slot.description),
        chips,
        whenText: when(slot.updatedAt),
        body: h(React.Fragment, null,
          h('pre', { className: 'amx-pre' }, slot.content),
          h(MetaGrid, { rows }),
          h('div', { className: 'amx-actions' }, h(CopyButton, { id: slot.label, text: slot.content }))),
      })
    }

    // -------------------------------------------------------------- the page

    /** One metric tile; pressing it selects the matching tab. */
    function Metric({ value, label, active, onClick }) {
      return h('button', {
        type: 'button',
        className: 'amx-metric',
        'aria-pressed': active ? 'true' : 'false',
        onClick,
      },
      h('div', { className: 'amx-metricValue' }, value),
      h('div', { className: 'amx-metricLabel' }, label))
    }

    /** The page itself, registered into the layout's `main` slot. */
    function MemoryPanel() {
      const stored = useMemo(readStored, [])
      const [tab, setTab] = useState(['memories', 'lessons', 'sessions', 'slots'].includes(stored.tab) ? stored.tab : 'memories')
      const [project, setProject] = useState(typeof stored.project === 'string' ? stored.project : '')
      const [query, setQuery] = useState('')
      const [openId, setOpenId] = useState('')
      const [revision, setRevision] = useState(0)
      const [refreshing, setRefreshing] = useState(false)
      const search = useDebounced(query, 280)

      const projectParam = project === '' ? '' : `&project=${encodeURIComponent(project)}`
      const queryParam = search === '' ? '' : `&q=${encodeURIComponent(search)}`

      const [overview, reloadOverview] = useJson(`${API}/overview?rev=${revision}${projectParam}`)
      const [memories, reloadMemories] = useJson(`${API}/memories?limit=40&rev=${revision}${projectParam}${queryParam}`)
      const [lessons, reloadLessons] = useJson(`${API}/lessons?limit=60&rev=${revision}${projectParam}${queryParam}`)
      const [slots, reloadSlots] = useJson(`${API}/slots?rev=${revision}${queryParam}`)
      const sessions = useSessions(project, revision)

      /** Reset the open record whenever the visible list changes. */
      useEffect(() => { setOpenId('') }, [tab, project, search, revision])

      /** Keep the remembered view in sync with the controls. */
      useEffect(() => { writeStored({ tab, project }) }, [tab, project])

      const counts = overview.data?.counts
      const projects = overview.data?.projects ?? []
      const denied = overview.error !== null && /ключ|unauthorized|401/i.test(String(overview.error))
      const serverState = denied
        ? 'denied'
        : overview.status === 'error'
          ? 'offline'
          : overview.data === null
            ? 'loading'
            : 'online'
      const statusText = serverState === 'online'
        ? t('status.online')
        : serverState === 'denied'
          ? t('status.denied')
          : serverState === 'offline'
            ? t('status.offline')
            : t('status.loading')

      /** Drop the daemon caches, then reload everything. */
      const refresh = useCallback(async () => {
        setRefreshing(true)
        try {
          await fetch(`${API}/refresh`, { method: 'POST', headers: { accept: 'application/json' } })
        } catch {
          /* the reload below reports the real problem */
        }
        setRevision(value => value + 1)
        setRefreshing(false)
      }, [])

      /** Retry the failed listing only. */
      const retry = useCallback(() => {
        reloadOverview()
        reloadMemories()
        reloadLessons()
        reloadSlots()
        sessions.reload()
      }, [reloadOverview, reloadMemories, reloadLessons, reloadSlots, sessions])

      const tabs = [
        { id: 'memories', label: t('tab.memories'), count: counts?.memories },
        { id: 'lessons', label: t('tab.lessons'), count: counts?.lessons },
        { id: 'sessions', label: t('tab.sessions'), count: counts?.sessions },
        { id: 'slots', label: t('tab.slots'), count: counts?.slots },
      ]

      const searchPlaceholder = tab === 'memories'
        ? t('search.memories')
        : tab === 'lessons'
          ? t('search.lessons')
          : tab === 'sessions'
            ? t('search.sessions')
            : t('search.slots')

      const sessionFilter = search.toLowerCase()
      const sessionItems = sessionFilter === ''
        ? sessions.items
        : sessions.items.filter(session => `${session.firstPrompt}\n${session.project}\n${session.cwd}\n${session.id}`
          .toLowerCase().includes(sessionFilter))

      const nowText = overview.data?.refreshedAt === undefined ? '' : when(overview.data.refreshedAt)

      const totalLabelKey = tab === 'memories'
        ? 'count.memories'
        : tab === 'lessons'
          ? 'count.lessons'
          : tab === 'sessions'
            ? 'count.sessions'
            : 'count.slots'

      /** One list body: skeletons, the error banner, the empty state, or records. */
      function listArea({ status, error, data, render }) {
        if (status === 'loading' || status === 'refreshing') {
          return h('div', { className: 'amx-list' },
            h(SkeletonCard, { key: 1 }), h(SkeletonCard, { key: 2 }), h(SkeletonCard, { key: 3 }))
        }
        // The page-level banner above already explains a dead daemon; one more
        // copy per list would just stack identical messages.
        if (status === 'error' || error !== null) {
          return overview.status === 'error' ? null : h(ErrorBanner, { message: error ?? '', onRetry: retry })
        }
        if (data === undefined || data.length === 0) return h(EmptyState, null)
        return h('div', { className: 'amx-list' }, data.map(render))
      }

      const list = tab === 'memories'
        ? listArea({
          status: memories.status,
          error: memories.error,
          data: memories.data?.items ?? [],
          render: memory => h(MemoryRecord, {
            key: memory.id,
            memory,
            open: openId === memory.id,
            onToggle: () => setOpenId(openId === memory.id ? '' : memory.id),
          }),
        })
        : tab === 'lessons'
          ? listArea({
            status: lessons.status,
            error: lessons.error,
            data: lessons.data?.items ?? [],
            render: lesson => h(LessonRecord, {
              key: lesson.id,
              lesson,
              open: openId === lesson.id,
              onToggle: () => setOpenId(openId === lesson.id ? '' : lesson.id),
            }),
          })
          : tab === 'sessions'
            ? listArea({
              status: sessions.status,
              error: sessions.error,
              data: sessionItems,
              render: session => h(SessionRecord, {
                key: session.id,
                session,
                open: openId === session.id,
                onToggle: () => setOpenId(openId === session.id ? '' : session.id),
              }),
            })
            : listArea({
              status: slots.status,
              error: slots.error,
              data: slots.data?.items ?? [],
              render: slot => h(SlotRecord, {
                key: slot.label,
                slot,
                open: openId === slot.label,
                onToggle: () => setOpenId(openId === slot.label ? '' : slot.label),
              }),
            })

      const moreButton = tab === 'sessions' && sessionFilter === '' && sessions.cursor !== ''
        ? h('div', { className: 'amx-footerRow' },
          h('button', {
            type: 'button',
            className: 'amx-btn',
            disabled: sessions.status === 'loading',
            onClick: sessions.more,
          }, sessions.status === 'loading' ? t('action.loading') : t('action.more')))
        : null

      const total = tab === 'memories'
        ? memories.data?.total
        : tab === 'lessons'
          ? lessons.data?.total
          : tab === 'slots'
            ? slots.data?.total
            : sessionItems.length

      return h('div', { className: 'amx-page' },
        h('style', null, CSS),
        h('header', { className: 'amx-head' },
          h('div', { className: 'amx-col' },
            h('div', { className: 'amx-titleRow' },
              h('h1', { className: 'amx-title' }, t('title')),
              h('span', { className: 'amx-status', role: 'status', 'aria-live': 'polite' },
                h('span', { className: 'amx-dot', 'data-state': serverState }),
                statusText),
              h('div', { className: 'amx-headActions' },
                nowText === '' ? null : h('span', { className: 'amx-updated' }, `${t('status.updated')} ${nowText}`),
                h('button', {
                  type: 'button',
                  className: 'amx-btn',
                  'aria-busy': refreshing ? 'true' : 'false',
                  onClick: refresh,
                }, h(Icon, { name: 'refresh' }), t('action.refresh')))),
            h('p', { className: 'amx-sub' },
              t('subtitle'),
              overview.data?.server?.baseUrl === undefined
                ? null
                : h(React.Fragment, null,
                  ' · ',
                  h('span', { className: 'amx-mono' }, String(overview.data.server.baseUrl).replace(/^https?:\/\//, ''))),
              total === undefined || total === null
                ? null
                : h(React.Fragment, null, ' · ', search === '' || counts === undefined
                  ? t(totalLabelKey, { n: num(total) })
                  : t('count.filtered', { n: num(total), total: num(counts[tab]) }))),
            h('div', { className: 'amx-controls' },
              h('div', { className: 'amx-search' },
                h('span', { className: 'amx-searchIcon' }, h(Icon, { name: 'search', size: 15 })),
                h('input', {
                  className: 'amx-searchInput',
                  type: 'search',
                  value: query,
                  placeholder: searchPlaceholder,
                  'aria-label': searchPlaceholder,
                  onChange: event => setQuery(event.target.value),
                  onKeyDown: event => {
                    if (event.key === 'Escape') setQuery('')
                  },
                }),
                query === '' ? null : h('button', {
                  type: 'button',
                  className: 'amx-clear',
                  'aria-label': t('action.clear'),
                  onClick: () => setQuery(''),
                }, h(Icon, { name: 'close', size: 13 }))),
              h('select', {
                className: 'amx-select',
                value: project,
                'aria-label': t('filter.project'),
                disabled: tab === 'slots',
                title: tab === 'slots' ? t('card.scope') : t('filter.project'),
                onChange: event => setProject(event.target.value),
              },
              h('option', { value: '' }, t('filter.all')),
              projects.map(entry => h('option', { key: entry.name, value: entry.name },
                `${entry.name} · ${num(entry.memories)}`)))),
            h('div', { className: 'amx-metrics' },
              h(Metric, {
                value: counts === undefined ? '—' : num(counts.memories),
                label: t('metric.memories'),
                active: tab === 'memories',
                onClick: () => setTab('memories'),
              }),
              h(Metric, {
                value: counts === undefined ? '—' : num(counts.lessons),
                label: t('metric.lessons'),
                active: tab === 'lessons',
                onClick: () => setTab('lessons'),
              }),
              h(Metric, {
                value: counts === undefined ? '—' : num(counts.sessions),
                label: t('metric.sessions'),
                active: tab === 'sessions',
                onClick: () => setTab('sessions'),
              }),
              h(Metric, {
                value: counts === undefined ? '—' : num(counts.slots),
                label: t('metric.slots'),
                active: tab === 'slots',
                onClick: () => setTab('slots'),
              })),
            h('div', { className: 'amx-tabs', role: 'tablist', 'aria-label': t('title') },
              tabs.map(entry => h('button', {
                key: entry.id,
                type: 'button',
                role: 'tab',
                className: 'amx-tab',
                'aria-selected': tab === entry.id ? 'true' : 'false',
                'aria-controls': `amx-panel-${entry.id}`,
                onClick: () => setTab(entry.id),
              },
              entry.label,
              entry.count === undefined ? null : h('span', { className: 'amx-tabCount' }, num(entry.count))))))),
        h('div', { className: 'amx-body' },
          h('div', {
            className: 'amx-col',
            id: `amx-panel-${tab}`,
            role: 'tabpanel',
            'aria-label': tabs.find(entry => entry.id === tab)?.label ?? t('title'),
          },
            overview.data === null && overview.status === 'error'
              ? h(ErrorBanner, { message: overview.error ?? '', onRetry: retry })
              : null,
            list,
            moreButton)))
    }

    /** The sidebar row's mark. */
    function SidebarPanelIcon(props) {
      const size = typeof props?.size === 'number' ? props.size : 18
      return h(MemoryMark, { size })
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(
          () => ctx.locale.register(NS, { en: DICT.en, ru: DICT.ru }),
          'dsh-agentmemory: dictionaries',
        )
        translate = ctx.locale.bind(NS)

        ctx.effect(() => ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: PANEL_ID,
          order: 30,
          locale: NS,
          label: () => translate('title'),
        }, SidebarPanelIcon)), 'dsh-agentmemory: sidebar row')

        ctx.effect(() => ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: PANEL_ID,
          locale: NS,
        }, MemoryPanel)), 'dsh-agentmemory: memory page')
      },
    }
  },
})
