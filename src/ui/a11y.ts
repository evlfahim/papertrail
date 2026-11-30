/** Accessibility controls: high-contrast + reduced-motion toggles. */
export interface A11yOptions {
  root: HTMLElement
  storageKey?: string
}

export interface A11yControls {
  toggleHighContrast: () => void
  toggleReducedMotion: () => void
  isHighContrast: () => boolean
  isReducedMotion: () => boolean
  destroy: () => void
}

const DEFAULT_KEY = 'papertrail.a11y'

function loadPrefs(key: string): { highContrast?: boolean; reducedMotion?: boolean } {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : {}
  } catch { return {} }
}

function savePrefs(key: string, prefs: object): void {
  try { localStorage.setItem(key, JSON.stringify(prefs)) } catch { /* ignore */ }
}

export function createA11yControls(opts: A11yOptions): A11yControls {
  const key = opts.storageKey ?? DEFAULT_KEY
  const prefs = loadPrefs(key)
  const prefersReduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  let highContrast = prefs.highContrast ?? false
  let reducedMotion = prefs.reducedMotion ?? !!prefersReduced

  const wrap = document.createElement('div')
  wrap.className = 'a11y-controls'
  wrap.setAttribute('role', 'group')
  wrap.setAttribute('aria-label', 'Accessibility settings')

  const mkButton = (id: string, label: string, pressed: boolean) => {
    const b = document.createElement('button')
    b.id = id
    b.type = 'button'
    b.className = 'a11y-btn'
    b.textContent = label
    b.setAttribute('aria-pressed', String(pressed))
    b.setAttribute('aria-label', `${label} (toggle)`)
    return b
  }
  const hcBtn = mkButton('a11y-high-contrast', 'High contrast', highContrast)
  const rmBtn = mkButton('a11y-reduced-motion', 'Reduced motion', reducedMotion)
  wrap.append(hcBtn, rmBtn)

  const apply = () => {
    document.body.classList.toggle('high-contrast', highContrast)
    document.body.classList.toggle('reduced-motion', reducedMotion)
    hcBtn.setAttribute('aria-pressed', String(highContrast))
    rmBtn.setAttribute('aria-pressed', String(reducedMotion))
    savePrefs(key, { highContrast, reducedMotion })
  }

  hcBtn.addEventListener('click', () => { highContrast = !highContrast; apply() })
  rmBtn.addEventListener('click', () => { reducedMotion = !reducedMotion; apply() })

  // Keyboard shortcuts: Ctrl/Cmd+Shift+H / Ctrl/Cmd+Shift+M
  const onKey = (e: KeyboardEvent) => {
    if (!(e.ctrlKey || e.metaKey) || !e.shiftKey) return
    const k = e.key.toLowerCase()
    if (k === 'h') { e.preventDefault(); highContrast = !highContrast; apply(); hcBtn.focus() }
    if (k === 'm') { e.preventDefault(); reducedMotion = !reducedMotion; apply(); rmBtn.focus() }
  }
  window.addEventListener('keydown', onKey)

  apply()
  opts.root.appendChild(wrap)

  return {
    toggleHighContrast: () => { highContrast = !highContrast; apply() },
    toggleReducedMotion: () => { reducedMotion = !reducedMotion; apply() },
    isHighContrast: () => highContrast,
    isReducedMotion: () => reducedMotion,
    destroy: () => {
      window.removeEventListener('keydown', onKey)
      wrap.remove()
    },
  }
}
