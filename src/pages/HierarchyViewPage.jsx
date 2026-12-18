import { useEffect, useState } from 'react'
import { useUserData } from '../UserContext.js'

function HierarchyViewPage() {
  const userData = useUserData()
  const connectionString = getUserValue(userData, 'ConnectionString', 'connectionString', 'connString')
  const authorization = getUserValue(userData, 'Authorization', 'authorization', 'token', 'Token')
  const hasCredentials =
    typeof connectionString === 'string' &&
    Boolean(connectionString.trim()) &&
    typeof authorization === 'string' &&
    Boolean(authorization.trim())
  const [members, setMembers] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [collapsedIds, setCollapsedIds] = useState(() => new Set())
  const memberIds = new Set(members.map((member) => member.id))

  useEffect(() => {
    if (!hasCredentials) return undefined

    const controller = new AbortController()
    const authorizationHeader = authorization.trim().toLowerCase().startsWith('bearer ')
      ? authorization
      : `Bearer ${authorization}`

    async function loadMembers() {
      setIsLoading(true)
      setLoadError('')

      try {
        const response = await fetch('https://api.azkopos.com/EverRoot/GetMember?TypeID=2', {
          headers: {
            ConnectionString: connectionString,
            Authorization: authorizationHeader,
          },
          signal: controller.signal,
        })

        let responseData
        try {
          responseData = await response.json()
        } catch {
          throw new Error('The family tree service returned an invalid family tree.')
        }

        if (!response.ok) {
          throw new Error(
            typeof responseData?.message === 'string'
              ? responseData.message
              : `Could not load the family tree (HTTP ${response.status}).`,
          )
        }

        if (
          !Array.isArray(responseData) ||
          responseData.some((member) => {
            const id = Number(member?.memberId)
            const fatherId = member?.fatherId == null ? null : Number(member.fatherId)
            return (
              !member ||
              typeof member.name !== 'string' ||
              !member.name.trim() ||
              !Number.isSafeInteger(id) ||
              id <= 0 ||
              (fatherId !== null && (!Number.isSafeInteger(fatherId) || fatherId < 0)) ||
              (member.profilePhoto != null && typeof member.profilePhoto !== 'string')
            )
          })
        ) {
          throw new Error('The family tree service returned unexpected member data.')
        }

        setMembers(responseData.map((member) => {
          const id = String(member.memberId)
          const fatherId = member.fatherId == null ? null : String(member.fatherId)
          return {
            id,
            name: member.name.trim(),
            fatherId: fatherId === id ? null : fatherId,
            photo: member.profilePhoto,
          }
        }))
      } catch (error) {
        if (error.name !== 'AbortError') {
          setMembers([])
          setLoadError(
            error instanceof Error
              ? error.message
              : 'Could not load the family tree. Please try again.',
          )
        }
      } finally {
        if (!controller.signal.aborted) setIsLoading(false)
      }
    }

    loadMembers()
    return () => controller.abort()
  }, [authorization, connectionString, hasCredentials, loadAttempt])

  const childrenByFather = members.reduce((children, member) => {
    if (member.fatherId && memberIds.has(member.fatherId)) {
      children[member.fatherId] ??= []
      children[member.fatherId].push(member)
    }
    return children
  }, {})
  const roots = members.filter(
    (member) => !member.fatherId || !memberIds.has(member.fatherId),
  )

  function toggleCollapsed(id) {
    setCollapsedIds((currentIds) => {
      const nextIds = new Set(currentIds)
      if (nextIds.has(id)) {
        nextIds.delete(id)
      } else {
        nextIds.add(id)
      }
      return nextIds
    })
  }

  return (
    <section className="tree-page">
      <div className="tree-heading">
        <div className="page-heading">
          <span className="eyebrow">YOUR FAMILY, CONNECTED</span>
          <h1>Your family tree</h1>
          <p>A living picture of the people and stories that make you.</p>
        </div>
      </div>

      <div className="tree-toolbar">
        <div className="tree-summary">
          <span className="summary-dot" />
          <strong>{members.length} family members</strong>
          <span className="summary-divider">·</span>
          <span>{getGenerationCount(roots, childrenByFather)} generations</span>
        </div>
        <span className="tree-hint">
          <span aria-hidden="true">↗</span> Follow a branch to explore
        </span>
      </div>

      <div className="tree-canvas">
        <div className="tree-canvas-caption">
          <span className="caption-line" />
          FAMILY TREE
        </div>
        <div className="tree-scroll">
          {!hasCredentials ? (
            <div className="tree-empty" role="status">
              <h2>Sign in to view your family tree</h2>
              <p>Your saved family members will appear here.</p>
            </div>
          ) : isLoading ? (
            <div className="tree-empty" role="status">
              <h2>Loading your family tree…</h2>
            </div>
          ) : loadError ? (
            <div className="tree-empty" role="alert">
              <h2>Could not load your family tree</h2>
              <p>{loadError}</p>
              <button
                className="button button-secondary"
                onClick={() => setLoadAttempt((attempt) => attempt + 1)}
                type="button"
              >
                Try again
              </button>
            </div>
          ) : roots.length ? (
            <ul className="family-tree">
              {roots.map((member) => (
                <TreeNode
                  collapsedIds={collapsedIds}
                  childrenByFather={childrenByFather}
                  key={member.id}
                  member={member}
                  onToggleCollapse={toggleCollapsed}
                />
              ))}
            </ul>
          ) : (
            <div className="tree-empty">
              <span className="empty-tree-icon" aria-hidden="true">✳</span>
              <h2>Your family tree is ready to grow</h2>
              <p>Add your first family member to start connecting the branches.</p>
            </div>
          )}
        </div>
      </div>
      <p className="tree-footer-note">
        <span aria-hidden="true">✦</span> Every branch begins with a story.
      </p>
    </section>
  )
}

function TreeNode({ member, childrenByFather, collapsedIds, onToggleCollapse }) {
  const children = childrenByFather[member.id] ?? []
  const isCollapsed = collapsedIds.has(member.id)
  const descendantsId = `descendants-${member.id}`
  const initials = member.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
  const cardContent = (
    <>
      {member.photo ? (
        <img className="person-avatar" src={member.photo} alt="" />
      ) : (
        <span className="person-avatar">{initials}</span>
      )}
      <span className="person-info">
        <strong>{member.name}</strong>
        <span>Family member</span>
      </span>
      {children.length > 0 ? (
        <span className="tree-toggle" aria-hidden="true">
          {isCollapsed ? '+' : '−'}
        </span>
      ) : (
        <span className="person-menu" aria-hidden="true">···</span>
      )}
    </>
  )

  return (
    <li className="tree-node">
      {children.length > 0 ? (
        <button
          aria-controls={descendantsId}
          aria-expanded={!isCollapsed}
          aria-label={`${isCollapsed ? 'Expand' : 'Collapse'} descendants of ${member.name}`}
          className={`person-card ${member.gender}`}
          onClick={() => onToggleCollapse(member.id)}
          type="button"
        >
          {cardContent}
        </button>
      ) : (
        <article className={`person-card ${member.gender}`}>
          {cardContent}
        </article>
      )}
      {children.length > 0 && (
        <ul className="tree-children" hidden={isCollapsed} id={descendantsId}>
          {children.map((child) => (
            <TreeNode
              collapsedIds={collapsedIds}
              childrenByFather={childrenByFather}
              key={child.id}
              member={child}
              onToggleCollapse={onToggleCollapse}
            />
          ))}
        </ul>
      )}
    </li>
  )
}

function getGenerationCount(roots, childrenByFather) {
  function getDepth(member) {
    const children = childrenByFather[member.id] ?? []
    return children.length ? 1 + Math.max(...children.map(getDepth)) : 1
  }

  return roots.length ? Math.max(...roots.map(getDepth)) : 0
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

export default HierarchyViewPage
