import { useEffect, useState } from 'react'
import { API_BASE_URL } from '../apiConfig.js'
import { useUserData } from '../UserContext.js'

function HierarchyViewPage() {
  const userData = useUserData()
  const connectionString =
    getUserValue(userData, 'ConnectionString', 'connectionString', 'connString')
    || import.meta.env.VITE_CONNECTION_STRING
    || ''
  const hasConnectionString =
    typeof connectionString === 'string' && Boolean(connectionString.trim())
  const [members, setMembers] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [loadAttempt, setLoadAttempt] = useState(0)
  const [collapsedIds, setCollapsedIds] = useState(() => new Set())

  useEffect(() => {
    const controller = new AbortController()

    async function loadMembers() {
      setIsLoading(true)
      setLoadError('')

      try {
        if (!hasConnectionString) {
          throw new Error(
            'ConnectionString is missing. Sign in or configure VITE_CONNECTION_STRING to load the family tree.',
          )
        }

        const response = await fetch(`${API_BASE_URL}/EverRoot/GetMember?TypeID=2`, {
          headers: { ConnectionString: connectionString.trim() },
          signal: controller.signal,
        })

        let responseData
        try {
          responseData = await response.json()
        } catch {
          throw new Error('The family tree service returned an invalid response.')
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
            fatherName: typeof member.fatherName === 'string' ? member.fatherName.trim() : '',
            photo: getPhotoDataUrl(member.profilePhoto),
            gender: typeof member.gender === 'string' ? member.gender.toLowerCase() : '',
            dateOfBirth: member.dateOfBirth,
            isAlive: member.isAlive,
            description: typeof member.description === 'string' ? member.description.trim() : '',
          }
        }))
      } catch (error) {
        if (!(error instanceof Error) || error.name !== 'AbortError') {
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
  }, [connectionString, hasConnectionString, loadAttempt])

  const treeMembers = members
  const memberIds = new Set(treeMembers.map((member) => member.id))
  const childrenByFather = treeMembers.reduce((children, member) => {
    if (member.fatherId && memberIds.has(member.fatherId)) {
      children[member.fatherId] ??= []
      children[member.fatherId].push(member)
    }
    return children
  }, {})
  const roots = treeMembers.filter(
    (member) => !member.fatherId || !memberIds.has(member.fatherId),
  )
  const descendantCounts = new Map()
  roots.forEach((member) => getDescendantCount(member.id, childrenByFather, descendantCounts))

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
          <strong>{treeMembers.length} family members</strong>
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
          {isLoading ? (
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
                  descendantCounts={descendantCounts}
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

function TreeNode({
  member,
  childrenByFather,
  descendantCounts,
  collapsedIds,
  onToggleCollapse,
}) {
  const children = childrenByFather[member.id] ?? []
  const descendantCount = descendantCounts.get(member.id) ?? 0
  const isCollapsed = collapsedIds.has(member.id)
  const descendantsId = `descendants-${member.id}`
  const [isDetailsHovered, setIsDetailsHovered] = useState(false)
  const [detailsDismissed, setDetailsDismissed] = useState(false)
  const genderLabel = member.gender === 'female' ? 'Female' : 'Male'
  const birthDate = formatDateForDisplay(member.dateOfBirth)
  const lifeStatus = member.isAlive === false || member.isAlive === 0 || member.isAlive === 'false'
    ? 'Deceased'
    : 'Alive'
  const detailValue = (value) => value || 'Not available'
  const cardClassName = `person-card ${member.gender}${isDetailsHovered && !detailsDismissed ? ' show-details' : ''}`

  function handleDetailsMouseEnter() {
    setIsDetailsHovered(true)
    setDetailsDismissed(false)
  }

  function handleDetailsMouseLeave() {
    setIsDetailsHovered(false)
    setDetailsDismissed(false)
  }

  function handleNodeClick() {
    setDetailsDismissed(true)
    onToggleCollapse(member.id)
  }

  const cardContent = (
    <>
      {member.photo ? (
        <img className="person-avatar" src={member.photo} alt="" />
      ) : (
        <GenderPhotoPlaceholder gender={member.gender} />
      )}
      <span className="person-info">
        <strong>{member.name}</strong>
        <span>
          {descendantCount} {descendantCount === 1 ? 'descendant' : 'descendants'}
        </span>
      </span>
      {children.length > 0 ? (
        <span
          aria-label={isCollapsed ? 'Open node' : 'Close node'}
          className="tree-toggle"
          onClick={(event) => {
            event.stopPropagation()
            handleNodeClick()
          }}
          role="img"
          title={isCollapsed ? 'Open node' : 'Close node'}
        >
          {isCollapsed ? '↓' : '↑'}
        </span>
      ) : (
        <span className="person-menu" aria-hidden="true">···</span>
      )}
      <span
        aria-label={`Show details for ${member.name}`}
        className="person-detail-trigger"
        onClick={(event) => event.stopPropagation()}
        onMouseEnter={handleDetailsMouseEnter}
        onMouseLeave={handleDetailsMouseLeave}
        role="img"
        title="Show member details"
      >
        <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <circle cx="10.5" cy="10.5" r="6.5" />
          <path d="m15.5 15.5 5 5" />
        </svg>
      </span>
      <span
        aria-hidden="true"
        className="person-hover-details"
        onMouseEnter={handleDetailsMouseEnter}
        onMouseLeave={handleDetailsMouseLeave}
      >
        <strong>{member.name}</strong>
        <span className="person-hover-row">
          <b>Father</b>
          <span>{detailValue(member.fatherName)}</span>
        </span>
        <span className="person-hover-row">
          <b>Gender</b>
          <span>{genderLabel}</span>
        </span>
        <span className="person-hover-row">
          <b>Date of birth</b>
          <span>{birthDate}</span>
        </span>
        <span className="person-hover-row">
          <b>Life status</b>
          <span>{lifeStatus}</span>
        </span>
        <span className="person-hover-row">
          <b>Descendants</b>
          <span>{descendantCount}</span>
        </span>
        <span className="person-hover-row description">
          <b>Description</b>
          <span>{detailValue(member.description)}</span>
        </span>
      </span>
    </>
  )

  return (
    <li className="tree-node">
      {children.length > 0 ? (
        <button
          aria-controls={descendantsId}
          aria-expanded={!isCollapsed}
          aria-label={`${isCollapsed ? 'Expand' : 'Collapse'} descendants of ${member.name}`}
          className={cardClassName}
          onClick={handleNodeClick}
          type="button"
        >
          {cardContent}
        </button>
      ) : (
        <article
          className={cardClassName}
        >
          {cardContent}
        </article>
      )}
      {children.length > 0 && (
        <ul className="tree-children" hidden={isCollapsed} id={descendantsId}>
          {children.map((child) => (
            <TreeNode
              collapsedIds={collapsedIds}
              childrenByFather={childrenByFather}
              descendantCounts={descendantCounts}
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

function GenderPhotoPlaceholder({ gender }) {
  const isFemale = gender === 'female'
  const background = isFemale ? '#f4edf1' : '#edf2f6'
  const clothing = isFemale ? '#c99eaf' : '#9eb3c5'
  const hair = isFemale ? '#976d83' : '#647f97'

  return (
    <svg
      aria-hidden="true"
      className="person-avatar"
      viewBox="0 0 80 80"
    >
      <circle cx="40" cy="40" r="40" fill={background} />
      {isFemale ? (
        <path
          d="M17 77c1-13 8-20 17-22h12c9 2 16 9 17 22H17ZM22 39V30c0-14 8-22 18-22s18 8 18 22v10c0 13-7 22-12 26l-6-7-6 7c-5-4-12-13-12-26v-5Z"
          fill={hair}
        />
      ) : (
        <path
          d="M17 77c1-13 8-20 17-22h12c9 2 16 9 17 22H17ZM23 33c0-15 7-24 17-24s17 9 17 24c-5-2-9-5-12-10-5 5-12 8-22 10Z"
          fill={hair}
        />
      )}
      <path
        d="M25 77c1-10 6-16 15-19 9 3 14 9 15 19H25Z"
        fill={clothing}
      />
      <ellipse cx="40" cy="35" rx="13" ry="16" fill="#f1cbb8" />
      <path
        d={isFemale ? 'M27 29c3-10 8-15 13-15s10 5 13 15c-6-2-10-5-13-9-3 4-7 7-13 9Z' : 'M27 27c2-12 7-18 13-18s11 6 13 18c-5-2-9-5-12-10-4 5-8 8-14 10Z'}
        fill={hair}
      />
    </svg>
  )
}

function formatDateForDisplay(value) {
  if (!value) return 'Not available'

  const datePart = String(value).slice(0, 10)
  const [year, month, day] = datePart.split('-')
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

  if (!year || !month || !day || !monthNames[Number(month) - 1]) return 'Not available'
  return `${day}-${monthNames[Number(month) - 1]}-${year}`
}

function getDescendantCount(memberId, childrenByFather, counts) {
  const children = childrenByFather[memberId] ?? []
  const count = children.reduce(
    (total, child) => total + 1 + getDescendantCount(child.id, childrenByFather, counts),
    0,
  )
  counts.set(memberId, count)
  return count
}

function getGenerationCount(roots, childrenByFather) {
  function getDepth(member) {
    const children = childrenByFather[member.id] ?? []
    return children.length ? 1 + Math.max(...children.map(getDepth)) : 1
  }

  return roots.length ? Math.max(...roots.map(getDepth)) : 0
}

function getPhotoDataUrl(photo) {
  if (!photo) return null
  if (photo.startsWith('data:image/')) return photo

  const mimeType = photo.startsWith('R0lGOD')
    ? 'image/gif'
    : photo.startsWith('iVBOR')
      ? 'image/png'
      : photo.startsWith('/9j/')
        ? 'image/jpeg'
        : photo.startsWith('UklGR')
          ? 'image/webp'
          : 'image/png'

  return `data:${mimeType};base64,${photo}`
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
