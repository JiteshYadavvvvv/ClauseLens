import { StudioGrid } from './components/StudioGrid'

function App() {
  return (
    <div className="relative min-h-screen bg-background text-ink">
      <StudioGrid />
      <main className="relative z-10 flex min-h-screen items-center justify-center px-6">
        <h1 className="text-2xl font-semibold tracking-tight">ClauseLens</h1>
      </main>
    </div>
  )
}

export default App
