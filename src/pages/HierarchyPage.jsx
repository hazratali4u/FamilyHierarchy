import { useState } from 'react'

function HierarchyPage({ members, onAddMember }) {
  const [memberName, setMemberName] = useState('')
  const [gender, setGender] = useState('female')
  const [fatherSearch, setFatherSearch] = useState('')
  const [fatherId, setFatherId] = useState('')
  const [isFatherListOpen, setIsFatherListOpen] = useState(false)
  const [error, setError] = useState('')

  const fathers = members.filter((member) => member.gender === 'male')
  const filteredFathers = fathers.filter((father) =>
    father.name.toLowerCase().includes(fatherSearch.toLowerCase()),
  )

  function selectFather(father) {
    setFatherId(father.id)
    setFatherSearch(father.name)
    setIsFatherListOpen(false)
    setError('')
  }

  function handleSubmit(event) {
    event.preventDefault()
    const selectedFather = fathers.find((father) => father.id === fatherId)

    if (!selectedFather) {
      setError('Choose a father from the suggestions so the family connection is clear.')
      setIsFatherListOpen(true)
      return
    }

    const name = memberName.trim()
    if (!name) {
      setError('Enter the family member’s name.')
      return
    }

    onAddMember({
      name,
      gender,
      fatherId: selectedFather.id,
    })
  }

  return (
    <section className="form-page">
      <div className="page-heading">
        <span className="eyebrow">GROW YOUR FAMILY TREE</span>
        <h1>Add a family member</h1>
        <p>Every new name adds another branch to your family’s story.</p>
      </div>

      <div className="form-layout">
        <form className="member-form-card" onSubmit={handleSubmit}>
          <div className="form-card-heading">
            <span className="form-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </span>
            <div>
              <h2>Member details</h2>
              <p>Tell us who you’d like to add.</p>
            </div>
          </div>

          <div className="field-group father-field">
            <label htmlFor="father-search">Father’s name</label>
            <div className="search-input-wrap">
              <svg className="field-search-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="10.8" cy="10.8" r="6.3" />
                <path d="m15.5 15.5 4 4" />
              </svg>
              <input
                autoComplete="off"
                id="father-search"
                onBlur={() => window.setTimeout(() => setIsFatherListOpen(false), 120)}
                onChange={(event) => {
                  setFatherSearch(event.target.value)
                  setFatherId('')
                  setIsFatherListOpen(true)
                  setError('')
                }}
                onFocus={() => setIsFatherListOpen(true)}
                placeholder="Search for a father..."
                role="combobox"
                aria-controls="father-options"
                aria-expanded={isFatherListOpen}
                aria-autocomplete="list"
                value={fatherSearch}
              />
              {isFatherListOpen && (
                <div className="suggestion-list" id="father-options" role="listbox">
                  {filteredFathers.length ? (
                    filteredFathers.map((father) => (
                      <button
                        className="suggestion-option"
                        key={father.id}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => selectFather(father)}
                        role="option"
                        aria-selected={father.id === fatherId}
                        type="button"
                      >
                        <span className="mini-avatar">{getInitials(father.name)}</span>
                        <span>{father.name}</span>
                        <span className="suggestion-relation">
                          {father.fatherId ? 'Family member' : 'Family elder'}
                        </span>
                      </button>
                    ))
                  ) : (
                    <p className="no-suggestions">
                      No matching fathers yet. Add a male family member first.
                    </p>
                  )}
                </div>
              )}
            </div>
            <span className="field-hint">
              Search and choose an existing male family member.
            </span>
          </div>

          <div className="field-group">
            <label htmlFor="member-name">Family member’s name</label>
            <input
              autoComplete="off"
              id="member-name"
              onChange={(event) => setMemberName(event.target.value)}
              placeholder="e.g. Jamie Bennett"
              value={memberName}
            />
          </div>

          <fieldset className="field-group gender-field">
            <legend>Gender</legend>
            <div className="gender-options">
              <label className={gender === 'female' ? 'gender-option selected' : 'gender-option'}>
                <input
                  checked={gender === 'female'}
                  name="gender"
                  onChange={() => setGender('female')}
                  type="radio"
                  value="female"
                />
                <span className="gender-symbol female-symbol" aria-hidden="true">♀</span>
                <span>Female</span>
              </label>
              <label className={gender === 'male' ? 'gender-option selected' : 'gender-option'}>
                <input
                  checked={gender === 'male'}
                  name="gender"
                  onChange={() => setGender('male')}
                  type="radio"
                  value="male"
                />
                <span className="gender-symbol male-symbol" aria-hidden="true">♂</span>
                <span>Male</span>
              </label>
            </div>
          </fieldset>

          {error && <p className="form-error" role="alert">{error}</p>}

          <div className="form-actions">
            <button
              className="button button-secondary"
              onClick={() => {
                setMemberName('')
                setFatherId('')
                setFatherSearch('')
                setGender('female')
                setError('')
              }}
              type="button"
            >
              Clear form
            </button>
            <button className="button button-primary" type="submit">
              Add to family tree
              <span aria-hidden="true">→</span>
            </button>
          </div>
        </form>

        <aside className="form-aside">
          <div className="aside-leaf" aria-hidden="true">✳</div>
          <span className="eyebrow">A LITTLE REMINDER</span>
          <h2>Names connect us to where we come from.</h2>
          <p>
            Choose a father already in your tree, and this new member will appear
            in the right place across your family branches.
          </p>
          <div className="aside-divider" />
          <div className="member-count">
            <span className="count-icon" aria-hidden="true">⌂</span>
            <div>
              <strong>{members.length} members</strong>
              <span>already growing together</span>
            </div>
          </div>
        </aside>
      </div>
    </section>
  )
}

function getInitials(name) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
}

export default HierarchyPage
