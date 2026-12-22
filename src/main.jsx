import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import './index.css'
import './i18n' // We'll create this later

import { ThemeProvider } from './context/ThemeContext'
import { registerSW } from 'virtual:pwa-register'

const pwaTestBuildId = import.meta.env.VITE_PWA_TEST_BUILD_ID
if (pwaTestBuildId && typeof document !== 'undefined') {
    document.documentElement.dataset.pwaTestBuild = pwaTestBuildId
}

const UPDATE_CHECK_MIN_INTERVAL_MS = 60 * 60 * 1000
const UPDATE_NOTICE_ID = 'doctorya-pwa-update'
const UPDATE_CONTROLLER_CHANGE_TIMEOUT_MS = 10000

const requestStoragePersistence = async () => {
    if (!navigator.storage?.persisted || !navigator.storage?.persist) return
    try {
        if (!(await navigator.storage.persisted())) {
            await navigator.storage.persist()
        }
    } catch {
        // Persistence is a best-effort reliability enhancement, never a startup gate.
    }
}

if (import.meta.env.DEV && typeof window !== 'undefined') {
    const originalRemoveItem = window.sessionStorage.removeItem.bind(window.sessionStorage)
    const originalClear = window.sessionStorage.clear.bind(window.sessionStorage)
    window.sessionStorage.removeItem = (key) => {
        if (key === 'currentDoctorId') {
            console.log('TRACE: clearing currentDoctorId')
            console.trace()
        }
        return originalRemoveItem(key)
    }
    window.sessionStorage.clear = () => {
        console.log('TRACE: clearing currentDoctorId')
        console.trace()
        return originalClear()
    }
}

const removePwaNotice = (id) => {
    if (typeof document === 'undefined') return
    const existing = document.getElementById(id)
    if (existing && existing.parentNode) {
        existing.parentNode.removeChild(existing)
    }
}

const showPwaNotice = ({ id, message, actionLabel, onAction, autoHideMs }) => {
    if (typeof document === 'undefined') return
    if (document.getElementById(id)) return

    const notice = document.createElement('div')
    notice.id = id
    notice.style.position = 'fixed'
    notice.style.left = '16px'
    notice.style.right = '16px'
    notice.style.bottom = '16px'
    notice.style.zIndex = '2147483647'
    notice.style.maxWidth = '420px'
    notice.style.margin = '0 auto'
    notice.style.padding = '10px 12px'
    notice.style.borderRadius = '10px'
    notice.style.background = '#111827'
    notice.style.color = '#ffffff'
    notice.style.display = 'flex'
    notice.style.alignItems = 'center'
    notice.style.justifyContent = 'space-between'
    notice.style.gap = '10px'
    notice.style.boxShadow = '0 12px 30px rgba(0, 0, 0, 0.25)'

    const text = document.createElement('span')
    text.textContent = message
    text.style.fontSize = '13px'
    text.style.lineHeight = '1.4'
    notice.appendChild(text)

    if (actionLabel && typeof onAction === 'function') {
        const button = document.createElement('button')
        button.type = 'button'
        button.textContent = actionLabel
        button.style.border = 'none'
        button.style.borderRadius = '8px'
        button.style.padding = '6px 10px'
        button.style.background = '#2563eb'
        button.style.color = '#ffffff'
        button.style.fontWeight = '700'
        button.style.cursor = 'pointer'
        button.addEventListener('click', async () => {
            button.disabled = true
            try {
                await onAction()
            } finally {
                button.disabled = false
            }
        })
        notice.appendChild(button)
    }

    document.body.appendChild(notice)

    if (autoHideMs && autoHideMs > 0) {
        setTimeout(() => {
            removePwaNotice(id)
        }, autoHideMs)
    }
}

// DEV-only logging for PWA lifecycle and SW update flow
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
    const log = (...args) => {
        if (import.meta.env.DEV) console.log('[PWA]', ...args)
    }
    let isApplyingUpdate = false
    let serviceWorkerRegistration = null

    const getServiceWorkerRegistration = async () => {
        if (serviceWorkerRegistration) return serviceWorkerRegistration
        serviceWorkerRegistration = await navigator.serviceWorker.getRegistration('/') || null
        return serviceWorkerRegistration
    }

    const hasActionableWaitingWorker = (registration) => (
        registration?.waiting?.state === 'installed'
    )

    const waitForControllerChange = (previousController) => new Promise((resolve) => {
        if (navigator.serviceWorker.controller !== previousController) {
            resolve(true)
            return
        }
        let timeoutId
        const finish = (changed) => {
            navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange)
            if (timeoutId) window.clearTimeout(timeoutId)
            resolve(changed)
        }
        const handleControllerChange = () => finish(true)
        navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange)
        timeoutId = window.setTimeout(() => finish(false), UPDATE_CONTROLLER_CHANGE_TIMEOUT_MS)
    })

    const waitForWorkerInstall = (worker) => new Promise((resolve) => {
        if (!worker || ['installed', 'activated', 'redundant'].includes(worker.state)) {
            resolve()
            return
        }
        let timeoutId
        const finish = () => {
            worker.removeEventListener('statechange', handleStateChange)
            if (timeoutId) window.clearTimeout(timeoutId)
            resolve()
        }
        const handleStateChange = () => {
            if (['installed', 'activated', 'redundant'].includes(worker.state)) finish()
        }
        worker.addEventListener('statechange', handleStateChange)
        timeoutId = window.setTimeout(finish, UPDATE_CONTROLLER_CHANGE_TIMEOUT_MS)
    })

    const getLatestWaitingWorker = async (registration) => {
        await registration?.update().catch((error) => {
            log('SW latest-version check failed', error)
        })
        await waitForWorkerInstall(registration?.installing)
        return registration?.waiting || null
    }

    const reconcileUpdateNotice = async (candidateRegistration) => {
        const registration = candidateRegistration || await getServiceWorkerRegistration()
        if (!hasActionableWaitingWorker(registration)) {
            removePwaNotice(UPDATE_NOTICE_ID)
            return false
        }

        showPwaNotice({
            id: UPDATE_NOTICE_ID,
            message: 'Update available',
            actionLabel: 'Refresh',
            onAction: async () => {
                if (isApplyingUpdate) return
                isApplyingUpdate = true
                try {
                    const currentRegistration = await getServiceWorkerRegistration()
                    const latestWaitingWorker = await getLatestWaitingWorker(currentRegistration)
                    if (latestWaitingWorker?.state !== 'installed') {
                        await reconcileUpdateNotice(currentRegistration)
                        return
                    }

                    const previousController = navigator.serviceWorker.controller
                    const controllerChange = waitForControllerChange(previousController)
                    removePwaNotice(UPDATE_NOTICE_ID)
                    latestWaitingWorker.postMessage({ type: 'SKIP_WAITING' })
                    const controllerChanged = await controllerChange
                    if (controllerChanged) {
                        window.location.reload()
                    } else {
                        log('SW controller change timed out')
                        await reconcileUpdateNotice(currentRegistration)
                    }
                } catch (error) {
                    log('SW update activation failed', error)
                    await reconcileUpdateNotice()
                } finally {
                    isApplyingUpdate = false
                }
            }
        })
        return true
    }

    const trackWorker = (worker) => {
        if (!worker) return
        log('SW state', worker.state)
        worker.addEventListener('statechange', () => {
            log('SW state', worker.state)
            window.setTimeout(() => {
                void reconcileUpdateNotice()
            }, 0)
        })
    }

    registerSW({
        immediate: true,
        onNeedReload() {
            // The click handler owns the single controlled reload after controllerchange.
        },
        onRegistered(registration) {
            log('SW registered', { scope: registration?.scope })
            if (!registration) return
            serviceWorkerRegistration = registration
            void reconcileUpdateNotice(registration)
            if (registration.installing) trackWorker(registration.installing)
            registration.addEventListener('updatefound', () => {
                log('SW updatefound')
                trackWorker(registration.installing)
            })
            let lastUpdateCheckAt = 0
            const runUpdateCheck = () => {
                void reconcileUpdateNotice(registration)
                const now = Date.now()
                if (now - lastUpdateCheckAt < UPDATE_CHECK_MIN_INTERVAL_MS) return
                lastUpdateCheckAt = now
                registration.update()
                    .catch((error) => {
                        log('SW update check failed', error)
                    })
                    .finally(() => {
                        void reconcileUpdateNotice(registration)
                    })
            }
            window.addEventListener('focus', runUpdateCheck)
            document.addEventListener('visibilitychange', () => {
                if (document.visibilityState === 'visible') {
                    runUpdateCheck()
                }
            })
            setTimeout(runUpdateCheck, 1200)
        },
        onNeedRefresh() {
            log('SW update ready')
            void reconcileUpdateNotice()
        },
        onOfflineReady() {
            log('SW offline ready')
            showPwaNotice({
                id: 'doctorya-pwa-offline-ready',
                message: 'Offline mode is ready',
                autoHideMs: 3500
            })
        },
        onRegisterError(error) {
            log('SW register error', error)
            removePwaNotice(UPDATE_NOTICE_ID)
        }
    })

    navigator.serviceWorker.addEventListener('controllerchange', () => {
        log('SW controllerchange')
        removePwaNotice(UPDATE_NOTICE_ID)
        isApplyingUpdate = false
    })
}

ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
        <ErrorBoundary>
            <ThemeProvider>
                <App />
            </ThemeProvider>
        </ErrorBoundary>
    </React.StrictMode>,
)

if (typeof navigator !== 'undefined' && navigator.storage) {
    void requestStoragePersistence()
}

var el = document.getElementById('pre-react-fallback')
if (el) {
    if (typeof el.remove === 'function') el.remove()
    else if (el.parentNode) el.parentNode.removeChild(el)
}
