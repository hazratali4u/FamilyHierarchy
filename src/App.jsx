import { useEffect, useState } from 'react'
import { API_BASE_URL } from './apiConfig.js'
import HierarchyPage from './pages/HierarchyPage.jsx'
import HierarchyViewPage from './pages/HierarchyViewPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import UserContext from './UserContext.js'
import './App.css'

const pagePaths = {
  tree: '/tree',
  add: '/add-member',
  login: '/login',
}

const initialMembers = [
  { id: 'arthur', name: 'Arthur Bennett', gender: 'male', fatherId: null },
  { id: 'margot', name: 'Margot Bennett', gender: 'female', fatherId: 'arthur' },
  { id: 'henry', name: 'Henry Bennett', gender: 'male', fatherId: 'arthur' },
  { id: 'ava', name: 'Ava Bennett', gender: 'female', fatherId: 'henry' },
]

function App() {
  const [userData, setUserData] = useState(null)
  const [page, setPage] = useState(() => getPageFromPath(window.location.pathname))
  const [members, setMembers] = useState(initialMembers)

  useEffect(() => {
    const syncPage = () => setPage(getPageFromPath(window.location.pathname))
    const currentPage = getPageFromPath(window.location.pathname)
    const canonicalPath = pagePaths[currentPage]

    if (window.location.pathname !== canonicalPath) {
      window.history.replaceState(null, '', canonicalPath)
    }

    window.addEventListener('popstate', syncPage)
    return () => window.removeEventListener('popstate', syncPage)
  }, [])

  function navigateTo(nextPage) {
    const nextPath = pagePaths[nextPage]
    if (window.location.pathname !== nextPath) {
      window.history.pushState(null, '', nextPath)
    }
    setPage(nextPage)
  }

  async function addMember(member) {
    const userId = Number(getUserValue(userData, 'userID', 'UserID', 'userId'))
    const connectionString = getUserValue(
      userData,
      'ConnectionString',
      'connectionString',
      'connString',
    )
    const authorization = getUserValue(
      userData,
      'Authorization',
      'authorization',
      'token',
      'Token',
    )

    if (!Number.isInteger(userId)) {
      throw new Error('Your sign-in did not provide a valid user ID. Please sign in again.')
    }
    if (typeof connectionString !== 'string' || !connectionString.trim()) {
      throw new Error('Your sign-in did not provide a connection string. Please sign in again.')
    }
    if (typeof authorization !== 'string' || !authorization.trim()) {
      throw new Error('Your sign-in did not provide an authorization token. Please sign in again.')
    }

    let fatherId = null
    if (member.fatherId !== null) {
      fatherId = Number(member.fatherId)
      if (!Number.isInteger(fatherId)) {
        throw new Error('The selected father is not saved by the service. Choose a saved member or leave the father blank.')
      }
    }

    let spouseId = 0
    if (member.spouseId != null && member.spouseId !== '') {
      const parsedSpouseId = Number(member.spouseId)
      if (Number.isInteger(parsedSpouseId) && parsedSpouseId > 0) {
        spouseId = parsedSpouseId
      }
    }

    const payload = {
      MemberId: member.memberId ?? null,
      FatherId: fatherId,
      Name: member.name,
      Gender: member.gender === 'male' ? 'Male' : 'Female',
      DateOfBirth: member.dateOfBirth,
      DateOfDeath: member.isAlive ? null : (member.dateOfDeath ?? null),
      IsAlive: member.isAlive,
      ProfilePhoto: member.photo ? dataUrlToHex(member.photo) : null,
      Description: member.description,
      SpouseId: spouseId,
      SpouseName: member.spouseName ?? '',
    }

    const authorizationHeader = authorization.trim().toLowerCase().startsWith('bearer ')
      ? authorization
      : `Bearer ${authorization}`

    let response
    try {
      response = await fetch(`${API_BASE_URL}/EverRoot/InsertUpdatMember`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ConnectionString: connectionString,
          Authorization: authorizationHeader,
        },
        body: JSON.stringify({
          UserID: userId,
          TypeID: member.memberId == null ? 1 : 2,
          JsonString: JSON.stringify(payload),
        }),
      })
    } catch {
      throw new Error('Could not connect to the family tree service. Check your connection and try again.')
    }

    let responseText
    try {
      responseText = await response.text()
    } catch {
      throw new Error('Could not read the family tree service response. Please try again.')
    }

    let responseData
    try {
      responseData = JSON.parse(responseText)
    } catch {
      const responseSummary = responseText.trim().replace(/\s+/g, ' ').slice(0, 200)
      const status = `HTTP ${response.status}`
      throw new Error(
        responseSummary
          ? `The family tree service returned a non-JSON response (${status}): ${responseSummary}`
          : `The family tree service returned an empty, non-JSON response (${status}).`,
      )
    }

    if (!response.ok) {
      throw new Error(
        typeof responseData?.message === 'string'
          ? responseData.message
          : `Could not add the family member (HTTP ${response.status}).`,
      )
    }

    if (responseData?.status !== true) {
      throw new Error(
        typeof responseData?.message === 'string'
          ? responseData.message
          : 'The family tree service could not add this member.',
      )
    }

    const memberId = member.memberId ?? Number(responseData.purchaseID)
    if (!Number.isSafeInteger(memberId) || memberId <= 0) {
      throw new Error('The member was added, but the service did not return a valid member ID.')
    }

    setMembers((currentMembers) => {
      const updatedMember = { ...member, fatherId, id: memberId }
      return member.memberId
        ? currentMembers.map((current) => current.id === memberId ? updatedMember : current)
        : [...currentMembers, updatedMember]
    })
  }

  function handleSignIn(data) {
    setUserData(data)
    navigateTo('add')
  }

  if (page === 'login') {
    return (
      <UserContext.Provider value={userData}>
        <LoginPage
          onCancel={() => navigateTo('tree')}
          onSignIn={handleSignIn}
        />
      </UserContext.Provider>
    )
  }

  return (
    <UserContext.Provider value={userData}>
      <div className="workspace">
        <header className="topbar">
          <a
            className="brand"
            href={pagePaths.tree}
            onClick={(event) => {
              event.preventDefault()
              navigateTo('tree')
            }}
          >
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
              onClick={() => navigateTo('tree')}
            >
              Family tree
            </button>
          </nav>

          <div className="account">
            {userData ? (
              <>
                <span className="account-avatar">
                  {(userData.employeeName || 'U').slice(0, 1).toUpperCase()}
                </span>
                <span className="account-name">{userData.employeeName || 'User'}</span>
                <button
                  className="account-action"
                  onClick={() => {
                    setUserData(null)
                    navigateTo('tree')
                  }}
                >
                  Sign out
                </button>
              </>
            ) : (
              <button className="account-action" onClick={() => navigateTo('login')}>
                Sign in
              </button>
            )}
          </div>
        </header>

        <main className="page-content">
          {page === 'add' ? (
            <HierarchyPage members={members} onAddMember={addMember} />
          ) : (
            <HierarchyViewPage />
          )}
        </main>
      </div>
    </UserContext.Provider>
  )
}

function getPageFromPath(pathname) {
  const entry = Object.entries(pagePaths).find(([, path]) => path === pathname)
  return entry?.[0] ?? 'tree'
}

function getUserValue(userData, ...keys) {
  const expectedKeys = new Set(keys.map((key) => key.toLowerCase()))
  for (const [key, value] of Object.entries(userData ?? {})) {
    if (expectedKeys.has(key.toLowerCase()) && value !== undefined && value !== null) {
      return value
    }
  }
  return null
}

function dataUrlToHex(dataUrl) {
  const encodedData = dataUrl.split(',')[1]
  if (!encodedData) throw new Error('The selected picture is not in a supported format.')

  const binaryData = atob(encodedData)
  let hexData = ''
  for (let index = 0; index < binaryData.length; index += 1) {
    hexData += binaryData.charCodeAt(index).toString(16).padStart(2, '0')
  }
  return hexData
}

export default App
