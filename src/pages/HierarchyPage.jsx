import { useEffect, useRef, useState } from 'react'
import { useUserData } from '../UserContext.js'

function HierarchyPage({ members, onAddMember }) {
  const userData = useUserData()
  const dateInputRef = useRef(null)
  const [fathers, setFathers] = useState([])
  const [isLoadingFathers, setIsLoadingFathers] = useState(true)
  const [fatherLoadError, setFatherLoadError] = useState('')
  const [fatherLoadAttempt, setFatherLoadAttempt] = useState(0)
  const [memberName, setMemberName] = useState('')
  const [gender, setGender] = useState('male')
  const [dateOfBirth, setDateOfBirth] = useState('')
  const [isAlive, setIsAlive] = useState(true)
  const [photo, setPhoto] = useState('')
  const [description, setDescription] = useState('')
  const [fatherSearch, setFatherSearch] = useState('')
  const [fatherId, setFatherId] = useState('')
  const [isFatherListOpen, setIsFatherListOpen] = useState(false)
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const connectionString = getUserValue(userData, 'ConnectionString', 'connectionString', 'connString')
  const authorization = getUserValue(userData, 'Authorization', 'authorization', 'token', 'Token')
  const hasCredentials =
    typeof connectionString === 'string' &&
    Boolean(connectionString.trim()) &&
    typeof authorization === 'string' &&
    Boolean(authorization.trim())
  const filteredFathers = fathers.filter((father) =>
    father.name.toLowerCase().includes(fatherSearch.toLowerCase()),
  )

  useEffect(() => {
    if (!hasCredentials) return undefined

    const controller = new AbortController()
    const authorizationHeader = authorization.trim().toLowerCase().startsWith('bearer ')
      ? authorization
      : `Bearer ${authorization}`

    async function loadFathers() {
      setIsLoadingFathers(true)
      setFatherLoadError('')

      try {
        const response = await fetch('https://api.azkopos.com/EverRoot/GetMember?TypeID=1', {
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
          throw new Error('The family tree service returned an invalid father list.')
        }

        if (!response.ok) {
          throw new Error(
            typeof responseData?.message === 'string'
              ? responseData.message
              : `Could not load family members (HTTP ${response.status}).`,
          )
        }

        if (
          !Array.isArray(responseData) ||
          responseData.some((member) => {
            const id = Number(member?.memberId)
            return (
              !member ||
              typeof member.name !== 'string' ||
              !member.name.trim() ||
              !Number.isSafeInteger(id) ||
              id <= 0
            )
          })
        ) {
          throw new Error('The family tree service returned unexpected father data.')
        }

        setFathers(responseData.map((member) => ({
          id: String(member.memberId),
          name: member.name.trim(),
        })))
      } catch (loadError) {
        if (loadError.name !== 'AbortError') {
          setFathers([])
          setFatherLoadError(
            loadError instanceof Error
              ? loadError.message
              : 'Could not load family members. Please try again.',
          )
        }
      } finally {
        if (!controller.signal.aborted) setIsLoadingFathers(false)
      }
    }

    loadFathers()
    return () => controller.abort()
  }, [authorization, connectionString, fatherLoadAttempt, hasCredentials])

  function selectFather(father) {
    setFatherId(father.id)
    setFatherSearch(father.name)
    setIsFatherListOpen(false)
    setError('')
  }

  function handlePhotoChange(event) {
    const file = event.target.files?.[0]
    if (!file) {
      setPhoto('')
      return
    }

    if (!file.type.startsWith('image/')) {
      setError('Choose an image file for the family member’s picture.')
      event.target.value = ''
      return
    }

    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        setError('The selected picture could not be loaded.')
        return
      }

      setPhoto(reader.result)
      setError('')
    }
    reader.onerror = () => setError('The selected picture could not be read.')
    reader.readAsDataURL(file)
  }

  function openDatePicker() {
    const dateInput = dateInputRef.current
    if (!dateInput) return

    if (typeof dateInput.showPicker === 'function') {
      dateInput.showPicker()
    } else {
      dateInput.click()
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const selectedFather = fatherId
      ? fathers.find((father) => father.id === fatherId)
      : null

    if (!selectedFather) {
      setError('Select a father from the suggestions before adding a family member.')
      setIsFatherListOpen(true)
      return
    }

    const name = memberName.trim()
    if (!name) {
      setError('Enter the family member’s name.')
      return
    }

    setError('')
    setIsSubmitting(true)
    try {
      await onAddMember({
        name,
        gender,
        fatherId: selectedFather?.id ?? null,
        dateOfBirth: dateOfBirth || null,
        isAlive,
        photo,
        description: description.trim(),
      })
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : 'Could not add the family member. Please try again.',
      )
    } finally {
      setIsSubmitting(false)
    }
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
                placeholder="Select Father"
                role="combobox"
                aria-controls="father-options"
                aria-expanded={isFatherListOpen}
                aria-autocomplete="list"
                value={fatherSearch}
              />
              {isFatherListOpen && (
                <div className="suggestion-list" id="father-options" role="listbox">
                  {!hasCredentials ? (
                    <p className="no-suggestions" role="status">Sign in to load saved family members.</p>
                  ) : isLoadingFathers ? (
                    <p className="no-suggestions" role="status">Loading saved family members…</p>
                  ) : fatherLoadError ? (
                    <div className="no-suggestions" role="alert">
                      <p>{fatherLoadError}</p>
                      <button
                        className="button button-secondary"
                        onClick={() => setFatherLoadAttempt((attempt) => attempt + 1)}
                        onMouseDown={(event) => event.preventDefault()}
                        type="button"
                      >
                        Try again
                      </button>
                    </div>
                  ) : filteredFathers.length ? (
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
                      </button>
                    ))
                  ) : (
                    <p className="no-suggestions">
                      {fathers.length
                        ? 'No family members match your search.'
                        : 'No saved family members were found.'}
                    </p>
                  )}
                </div>
              )}
            </div>
            <span className="field-hint">
              Search for and select a saved family member.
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

          <div className="field-group">
            <span className="date-field-label">Date of birth</span>
            <div className="date-picker-wrap">
              <button
                aria-label={dateOfBirth
                  ? `Date of birth ${formatDateForDisplay(dateOfBirth)}. Open calendar`
                  : 'Choose date of birth'}
                className={`date-picker-trigger${dateOfBirth ? '' : ' placeholder'}`}
                onClick={openDatePicker}
                type="button"
              >
                <span>{dateOfBirth ? formatDateForDisplay(dateOfBirth) : 'DD-MMM-YYYY'}</span>
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <rect x="3.5" y="5" width="17" height="16" rx="2" />
                  <path d="M7.5 3v4M16.5 3v4M3.5 10h17" />
                </svg>
              </button>
              <input
                aria-label="Date of birth"
                className="date-picker-native"
                id="date-of-birth"
                onChange={(event) => setDateOfBirth(event.target.value)}
                ref={dateInputRef}
                tabIndex="-1"
                type="date"
                value={dateOfBirth}
              />
            </div>
          </div>

          <fieldset className="field-group gender-field">
            <legend>Gender</legend>
            <div className="gender-options">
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
            </div>
          </fieldset>

          <fieldset className="field-group gender-field">
            <legend>Life status</legend>
            <div className="gender-options">
              <label className={isAlive ? 'gender-option selected' : 'gender-option'}>
                <input
                  checked={isAlive}
                  name="life-status"
                  onChange={() => setIsAlive(true)}
                  type="radio"
                  value="alive"
                />
                <span className="gender-symbol alive-symbol" aria-hidden="true">♥</span>
                <span>Alive</span>
              </label>
              <label className={!isAlive ? 'gender-option selected' : 'gender-option'}>
                <input
                  checked={!isAlive}
                  name="life-status"
                  onChange={() => setIsAlive(false)}
                  type="radio"
                  value="deceased"
                />
                <span className="gender-symbol deceased-symbol" aria-hidden="true">🕯️</span>
                <span>Deceased</span>
              </label>
            </div>
          </fieldset>

          <label className="field-group photo-field">
            <span className="photo-field-label">Picture</span>
            <span className="photo-upload">
              {photo ? (
                <img className="photo-upload-avatar" src={photo} alt="" />
              ) : (
                <GenderPhotoPlaceholder gender={gender} />
              )}
              <span className="photo-upload-copy">
                <strong>{photo ? 'Change picture' : 'Add picture'}</strong>
                <span>Click the portrait to choose an image</span>
              </span>
              <input
                accept="image/*"
                className="photo-file-input"
                id="member-photo"
                onChange={handlePhotoChange}
                type="file"
              />
            </span>
          </label>

          <div className="field-group">
            <label htmlFor="member-description">Description</label>
            <textarea
              id="member-description"
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Add a few details about this family member..."
              rows="4"
              value={description}
            />
          </div>

          {error && <p className="form-error" role="alert">{error}</p>}

          <div className="form-actions">
            <button
              className="button button-secondary"
              disabled={isSubmitting}
              onClick={(event) => {
                event.currentTarget.form?.reset()
                setMemberName('')
                setDateOfBirth('')
                setIsAlive(true)
                setPhoto('')
                setDescription('')
                setFatherId('')
                setFatherSearch('')
                setGender('male')
                setError('')
              }}
              type="button"
            >
              Clear form
            </button>
            <button className="button button-primary" disabled={isSubmitting} type="submit">
              {isSubmitting ? 'Adding member…' : 'Add to family tree'}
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

function formatDateForDisplay(value) {
  const [year, month, day] = value.split('-')
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  return `${day}-${monthNames[Number(month) - 1]}-${year}`
}

function GenderPhotoPlaceholder({ gender }) {
  const isFemale = gender === 'female'
  const background = isFemale ? '#f4edf1' : '#edf2f6'
  const clothing = isFemale ? '#c99eaf' : '#9eb3c5'
  const hair = isFemale ? '#976d83' : '#647f97'

  return (
    <svg
      aria-hidden="true"
      className="photo-upload-avatar"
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

function getInitials(name) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase()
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

export default HierarchyPage
