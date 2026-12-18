import { useState } from 'react'
import HierarchyPage from './pages/HierarchyPage.jsx'
import HierarchyViewPage from './pages/HierarchyViewPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import './App.css'

const initialMembers = [
  { id: 'arthur', name: 'Arthur Bennett', gender: 'male', fatherId: null },
  { id: 'margot', name: 'Margot Bennett', gender: 'female', fatherId: 'arthur' },
  { id: 'henry', name: 'Henry Bennett', gender: 'male', fatherId: 'arthur' },
  { id: 'ava', name: 'Ava Bennett', gender: 'female', fatherId: 'henry' },
]

function App() {
  const [user, setUser] = useState('')
  const [page, setPage] = useState('tree')
  const [members, setMembers] = useState(initialMembers)

  function addMember(member) {
    setMembers((currentMembers) => [
      ...currentMembers,
      { ...member, id: crypto.randomUUID() },
    ])
    setPage('tree')
  }

  if (!user) {
    return <LoginPage onSignIn={setUser} />
  }

  return (
    <div className="workspace">
      <header className="topbar">
        <a className="brand" href="#" onClick={() => setPage('tree')}>
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 32 32" fill="none">
              <path d="M16 27V14m0 4c-4.5 0-7-2.5-7-6m7 4c4.5 0 7-2.5 7-6M16 14c-3.5 0-5.5-2-5.5-5m5.5 3c3.5 0 5.5-2 5.5-5M8 24h16" />
            </svg>
          </span>
          <span>everroot</span>
        </a>

        <nav className="main-nav" aria-label="Main navigation">
          <button
            className={page === 'tree' ? 'nav-link active' : 'nav-link'}
            onClick={() => setPage('tree')}
          >
            Family tree
          </button>
          <button
            className={page === 'add' ? 'nav-link active' : 'nav-link'}
            onClick={() => setPage('add')}
          >
            Add a member
          </button>
        </nav>

        <div className="account">
          <span className="account-avatar">{user.slice(0, 1).toUpperCase()}</span>
          <span className="account-name">{user}</span>
          <button className="sign-out" onClick={() => setUser('')}>
            Sign out
          </button>
        </div>
      </header>

      <main className="page-content">
        {page === 'add' ? (
          <HierarchyPage members={members} onAddMember={addMember} />
        ) : (
          <HierarchyViewPage members={members} onAddMember={() => setPage('add')} />
        )}
      </main>
    </div>
  )
}

export default App
