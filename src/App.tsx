import { useStore } from './store'
import Chat from './features/chat/ChatPage'
import TrackerPage from './features/tracker/TrackerPage'
import UploadPanel from './components/UploadPanel'
import Progress from './components/Progress'
import Results from './components/Results'
import AuthPanel from './components/AuthPanel'
import Account from './components/Account'
import Admin from './components/Admin'
import FeedbackPrompt from './components/FeedbackPrompt'

export default function App() {
  const phase = useStore((s) => s.phase)
  const error = useStore((s) => s.error)
  const reset = useStore((s) => s.reset)
  const user = useStore((s) => s.user)
  const view = useStore((s) => s.view)
  const setView = useStore((s) => s.setView)
  const logout = useStore((s) => s.logout)

  return (
    <div className="min-h-screen">
      <header className="bg-ink text-parchment">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <h1 className="text-2xl font-semibold">Case Gap <span className="text-gilt">Analyzer</span></h1>
          {user ? (
            <div className="flex items-center gap-4 text-sm">
              <button onClick={() => setView('chat')} className={view === 'chat' ? 'text-gilt' : 'hover:text-gilt'}>Chat</button>
              <button onClick={() => setView('analyze')} className={view === 'analyze' ? 'text-gilt' : 'hover:text-gilt'}>Gap analysis</button>
              <button onClick={() => setView('hearings')} className={view === 'hearings' ? 'text-gilt' : 'hover:text-gilt'}>Hearings</button>
              {user.role === 'ADMIN' && (
                <button onClick={() => setView('admin')} className="border border-gilt px-3 py-1 text-xs text-gilt hover:bg-gilt hover:text-ink">Admin</button>
              )}
              <button onClick={() => setView('account')} className="text-right hover:text-gilt">
                <div>{user.name}</div>
                <div className="text-xs text-parchment/60">{[user.city, user.state, user.country].filter(Boolean).join(', ')}</div>
              </button>
              <button onClick={logout} className="border border-parchment/30 px-3 py-1 text-xs hover:border-gilt">Sign out</button>
            </div>
          ) : (
            <span className="text-xs uppercase tracking-widest text-parchment/60">Supreme Court · High Courts</span>
          )}
        </div>
        <div className="h-1 bg-gilt" />
      </header>
      <main className="mx-auto max-w-6xl px-6 py-10">
        {!user && <AuthPanel />}
        {/* Keyed by user so a new sign-in checks again for calls to ask about. */}
        {user && <FeedbackPrompt key={user.id} />}
        {user && view === 'chat' && <Chat />}
        {user && view === 'hearings' && <TrackerPage />}
        {user && view === 'account' && <Account />}
        {user && user.role === 'ADMIN' && view === 'admin' && <Admin />}
        {user && view === 'analyze' && (
          <>
            {phase === 'idle' && <UploadPanel />}
            {phase === 'running' && <Progress />}
            {phase === 'done' && <Results />}
            {phase === 'error' && (
              <div className="mx-auto max-w-lg py-24 text-center">
                <h2 className="text-2xl text-gap-red">Analysis failed</h2>
                <p className="mt-2">{error}</p>
                <button onClick={reset} className="mt-6 bg-ink px-6 py-2 text-parchment">Start over</button>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  )
}
