function HierarchyViewPage({ members, onAddMember }) {
  const childrenByFather = members.reduce((children, member) => {
    if (member.fatherId) {
      children[member.fatherId] ??= []
      children[member.fatherId].push(member)
    }
    return children
  }, {})
  const roots = members.filter((member) => !member.fatherId)

  return (
    <section className="tree-page">
      <div className="tree-heading">
        <div className="page-heading">
          <span className="eyebrow">YOUR FAMILY, CONNECTED</span>
          <h1>The Bennett family tree</h1>
          <p>A living picture of the people and stories that make you.</p>
        </div>
        <button className="button button-primary" onClick={onAddMember}>
          <span className="button-plus" aria-hidden="true">+</span>
          Add a member
        </button>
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
          BENNETT FAMILY
        </div>
        <div className="tree-scroll">
          {roots.length ? (
            <ul className="family-tree">
              {roots.map((member) => (
                <TreeNode
                  childrenByFather={childrenByFather}
                  key={member.id}
                  member={member}
                />
              ))}
            </ul>
          ) : (
            <div className="tree-empty">
              <span className="empty-tree-icon" aria-hidden="true">✳</span>
              <h2>Your family tree is ready to grow</h2>
              <p>Add your first family member to start connecting the branches.</p>
              <button className="button button-primary" onClick={onAddMember}>
                Add a member
              </button>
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

function TreeNode({ member, childrenByFather }) {
  const children = childrenByFather[member.id] ?? []
  const initials = member.name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()

  return (
    <li className="tree-node">
      <article className={`person-card ${member.gender}`}>
        <span className="person-avatar">{initials}</span>
        <span className="person-info">
          <strong>{member.name}</strong>
          <span>{member.gender === 'male' ? 'Father' : 'Family member'}</span>
        </span>
        <span className="person-menu" aria-hidden="true">···</span>
      </article>
      {children.length > 0 && (
        <ul>
          {children.map((child) => (
            <TreeNode
              childrenByFather={childrenByFather}
              key={child.id}
              member={child}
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

export default HierarchyViewPage
