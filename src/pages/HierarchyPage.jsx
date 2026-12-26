import { useEffect, useRef, useState } from 'react'
import { API_BASE_URL } from '../apiConfig.js'
import { useUserData } from '../UserContext.js'

const MAX_PHOTO_BYTES = 300 * 1024
const MAX_PHOTO_DIMENSION = 500

function HierarchyPage({ _members, onAddMember }) {
  const userData = useUserData()
  const dateInputRef = useRef(null)
  const deathDateInputRef = useRef(null)
  const formRef = useRef(null)
  const fatherInputRef = useRef(null)
  const fatherListRef = useRef(null)
  const fatherSearchWrapRef = useRef(null)
  const pendingFatherFocusRef = useRef(false)
  const skipNextFocusOpenRef = useRef(false)
  const spouseInputRef = useRef(null)
  const spouseListRef = useRef(null)
  const spouseSearchWrapRef = useRef(null)
  const pendingSpouseFocusRef = useRef(false)
  const skipNextSpouseFocusOpenRef = useRef(false)
  const photoProcessingRef = useRef(0)
  const [fathers, setFathers] = useState([])
  const [isLoadingFathers, setIsLoadingFathers] = useState(true)
  const [fatherLoadError, setFatherLoadError] = useState('')
  const [fatherLoadAttempt, setFatherLoadAttempt] = useState(0)
  const [familyMembers, setFamilyMembers] = useState([])
  const [memberSearch, setMemberSearch] = useState('')
  const [isLoadingMembers, setIsLoadingMembers] = useState(true)
  const [memberLoadError, setMemberLoadError] = useState('')
  const [memberLoadAttempt, setMemberLoadAttempt] = useState(0)
  const [memberName, setMemberName] = useState('')
  const [editingMemberId, setEditingMemberId] = useState(null)
  const [gender, setGender] = useState('male')
  const [dateOfBirth, setDateOfBirth] = useState('')
  const [dateOfDeath, setDateOfDeath] = useState('')
  const [isAlive, setIsAlive] = useState(true)
  const [photo, setPhoto] = useState('')
  const [isProcessingPhoto, setIsProcessingPhoto] = useState(false)
  const [description, setDescription] = useState('')
  const [fatherSearch, setFatherSearch] = useState('')
  const [fatherId, setFatherId] = useState('')
  const [spouseId, setSpouseId] = useState('')
  const [spouseName, setSpouseName] = useState('')
  const [loadSpouseFromFamilyTree, setLoadSpouseFromFamilyTree] = useState(false)
  const [isFatherListOpen, setIsFatherListOpen] = useState(false)
  const [isSpouseListOpen, setIsSpouseListOpen] = useState(false)
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [deletingMemberId, setDeletingMemberId] = useState(null)
  const [memberDeleteError, setMemberDeleteError] = useState('')

  const connectionString = getUserValue(userData, 'ConnectionString', 'connectionString', 'connString')
  const authorization = getUserValue(userData, 'Authorization', 'authorization', 'token', 'Token')
  const userId = Number(getUserValue(userData, 'UserID', 'userID', 'userId'))
  const hasCredentials =
    typeof connectionString === 'string' &&
    Boolean(connectionString.trim()) &&
    typeof authorization === 'string' &&
    Boolean(authorization.trim())
  const hasMemberConnection =
    typeof connectionString === 'string' && Boolean(connectionString.trim())
  const maleMembers = fathers.filter((member) => member.gender === 'male')
  const femaleMembers = fathers.filter((member) => member.gender === 'female')
  const filteredFathers = maleMembers.filter((father) =>
    father.name.toLowerCase().includes(fatherSearch.toLowerCase()),
  )
  const spouseCandidates = gender === 'male' ? femaleMembers : maleMembers
  const filteredSpouses = loadSpouseFromFamilyTree
    ? spouseCandidates.filter((member) =>
      member.name.toLowerCase().includes(spouseName.toLowerCase()),
    )
    : []
  const normalizedMemberSearch = memberSearch.trim().toLowerCase()
  const filteredFamilyMembers = normalizedMemberSearch
    ? familyMembers.filter((member) => [
      member.name,
      member.fatherName,
      member.spouseName,
      member.gender,
      member.details?.description,
    ].some((value) => String(value ?? '').toLowerCase().includes(normalizedMemberSearch)))
    : familyMembers

  useEffect(() => {
    if (!hasMemberConnection) return undefined

    const controller = new AbortController()

    async function loadFamilyMembers() {
      setIsLoadingMembers(true)
      setMemberLoadError('')

      try {
        const response = await fetch(`${API_BASE_URL}/EverRoot/GetMember?TypeID=2`, {
          headers: { ConnectionString: connectionString.trim() },
          signal: controller.signal,
        })

        let responseData
        try {
          responseData = await response.json()
        } catch {
          throw new Error('The family tree service returned an invalid member list.')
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
              id <= 0 ||
              (member.fatherName != null && typeof member.fatherName !== 'string') ||
              (member.gender != null && typeof member.gender !== 'string') ||
              (member.dateOfDeath != null && typeof member.dateOfDeath !== 'string') ||
              (member.spouseId != null && !Number.isSafeInteger(Number(member.spouseId))) ||
              (member.spouseName != null && typeof member.spouseName !== 'string') ||
              (member.profilePhoto != null && typeof member.profilePhoto !== 'string')
            )
          })
        ) {
          throw new Error('The family tree service returned unexpected member data.')
        }

        setFamilyMembers(responseData.map((member) => {
          const spouseIdValue = Number(member.spouseId)
          return {
            id: Number(member.memberId),
            name: member.name.trim(),
            fatherName: member.fatherName?.trim() || '—',
            fatherId: member.fatherId == null ? '' : String(member.fatherId),
            gender: typeof member.gender === 'string' ? member.gender.trim().toLowerCase() : '',
            dateOfDeath: member.dateOfDeath ?? null,
            spouseId: Number.isSafeInteger(spouseIdValue) && spouseIdValue > 0 ? String(spouseIdValue) : '',
            spouseName: typeof member.spouseName === 'string' ? member.spouseName.trim() : '',
            photo: getPhotoDataUrl(member.profilePhoto),
            details: member,
          }
        }))
      } catch (loadError) {
        if (!(loadError instanceof Error) || loadError.name !== 'AbortError') {
          setFamilyMembers([])
          setMemberLoadError(
            loadError instanceof Error
              ? loadError.message
              : 'Could not load family members. Please try again.',
          )
        }
      } finally {
        if (!controller.signal.aborted) setIsLoadingMembers(false)
      }
    }

    loadFamilyMembers()
    return () => controller.abort()
  }, [connectionString, hasMemberConnection, memberLoadAttempt])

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
        const response = await fetch(`${API_BASE_URL}/EverRoot/GetMember?TypeID=1`, {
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
              id <= 0 ||
              (member.gender != null && typeof member.gender !== 'string')
            )
          })
        ) {
          throw new Error('The family tree service returned unexpected father data.')
        }

        setFathers(responseData.map((member) => ({
          id: String(member.memberId),
          name: member.name.trim(),
          gender: typeof member.gender === 'string' ? member.gender.trim().toLowerCase() : '',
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

  useEffect(() => {
    if (!isFatherListOpen || !pendingFatherFocusRef.current) return
    pendingFatherFocusRef.current = false
    const firstOption = fatherListRef.current?.querySelector('.suggestion-option')
    firstOption?.focus()
  }, [isFatherListOpen])

  useEffect(() => {
    if (!isSpouseListOpen || !pendingSpouseFocusRef.current) return
    pendingSpouseFocusRef.current = false
    const firstOption = spouseListRef.current?.querySelector('.suggestion-option')
    firstOption?.focus()
  }, [isSpouseListOpen])

  function selectSpouse(spouse) {
    const wasFocusInList = Boolean(spouseListRef.current?.contains(document.activeElement))
    setSpouseId(spouse.id)
    setSpouseName(spouse.name)
    setIsSpouseListOpen(false)
    setError('')
    if (wasFocusInList) {
      skipNextSpouseFocusOpenRef.current = true
      spouseInputRef.current?.focus()
    }
  }

  function handleSpouseBlur(event) {
    const nextFocused = event.relatedTarget
    if (nextFocused && spouseSearchWrapRef.current?.contains(nextFocused)) {
      return
    }
    window.setTimeout(() => {
      if (
        spouseSearchWrapRef.current &&
        !spouseSearchWrapRef.current.contains(document.activeElement)
      ) {
        setIsSpouseListOpen(false)
      }
    }, 120)
  }

  function handleSpouseInputKeyDown(event) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (!isSpouseListOpen) {
        pendingSpouseFocusRef.current = true
        setIsSpouseListOpen(true)
        return
      }
      const firstOption = spouseListRef.current?.querySelector('.suggestion-option')
      firstOption?.focus()
    } else if (event.key === 'Escape' && isSpouseListOpen) {
      event.preventDefault()
      setIsSpouseListOpen(false)
    }
  }

  function handleSpouseOptionKeyDown(event, index) {
    const options = spouseListRef.current?.querySelectorAll('.suggestion-option')
    if (!options?.length) return

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      const nextOption = options[index + 1]
      nextOption?.focus()
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      if (index > 0) {
        options[index - 1]?.focus()
      } else {
        spouseInputRef.current?.focus()
      }
    } else if (event.key === 'Escape') {
      event.preventDefault()
      skipNextSpouseFocusOpenRef.current = true
      setIsSpouseListOpen(false)
      spouseInputRef.current?.focus()
    }
  }

  function selectFather(father) {
    const wasFocusInList = Boolean(fatherListRef.current?.contains(document.activeElement))
    setFatherId(father.id)
    setFatherSearch(father.name)
    setIsFatherListOpen(false)
    setError('')
    if (wasFocusInList) {
      skipNextFocusOpenRef.current = true
      fatherInputRef.current?.focus()
    }
  }

  function handleFatherBlur(event) {
    const nextFocused = event.relatedTarget
    if (nextFocused && fatherSearchWrapRef.current?.contains(nextFocused)) {
      return
    }
    window.setTimeout(() => {
      if (
        fatherSearchWrapRef.current &&
        !fatherSearchWrapRef.current.contains(document.activeElement)
      ) {
        setIsFatherListOpen(false)
      }
    }, 120)
  }

  function handleFatherInputKeyDown(event) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      if (!isFatherListOpen) {
        pendingFatherFocusRef.current = true
        setIsFatherListOpen(true)
        return
      }
      const firstOption = fatherListRef.current?.querySelector('.suggestion-option')
      firstOption?.focus()
    } else if (event.key === 'Escape' && isFatherListOpen) {
      event.preventDefault()
      setIsFatherListOpen(false)
    }
  }

  function handleFatherOptionKeyDown(event, index) {
    const options = fatherListRef.current?.querySelectorAll('.suggestion-option')
    if (!options?.length) return

    if (event.key === 'ArrowDown') {
      event.preventDefault()
      const nextOption = options[index + 1]
      nextOption?.focus()
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      if (index > 0) {
        options[index - 1]?.focus()
      } else {
        fatherInputRef.current?.focus()
      }
    } else if (event.key === 'Escape') {
      event.preventDefault()
      skipNextFocusOpenRef.current = true
      setIsFatherListOpen(false)
      fatherInputRef.current?.focus()
    }
  }

  function clearForm() {
    photoProcessingRef.current += 1
    formRef.current?.reset()
    setMemberName('')
    setDateOfBirth('')
    setDateOfDeath('')
    setIsAlive(true)
    setPhoto('')
    setIsProcessingPhoto(false)
    setDescription('')
    setFatherId('')
    setFatherSearch('')
    setSpouseId('')
    setSpouseName('')
    setLoadSpouseFromFamilyTree(false)
    setIsSpouseListOpen(false)
    setGender('male')
    setEditingMemberId(null)
    setError('')
  }

  function startEditing(member) {
    photoProcessingRef.current += 1
    setIsProcessingPhoto(false)
    const details = member.details
    const fatherIdValue = getMemberValue(details, 'fatherId', 'FatherId')
    const matchingFather = fatherIdValue != null
      ? maleMembers.find((father) => father.id === String(fatherIdValue))
      : maleMembers.find((father) => father.name.toLowerCase() === member.fatherName.toLowerCase())
    const birthDate = getMemberValue(details, 'dateOfBirth', 'DateOfBirth', 'dob', 'DOB')
    const deathDate = getMemberValue(details, 'dateOfDeath', 'DateOfDeath', 'dod', 'DOD')
    const memberGender = getMemberValue(details, 'gender', 'Gender')
    const aliveValue = getMemberValue(details, 'isAlive', 'IsAlive')
    const memberIsAlive = aliveValue === false || aliveValue === 0 || aliveValue === 'false' ? false : true
    const memberPhoto = getMemberValue(details, 'profilePhoto', 'ProfilePhoto')
    const memberDescription = getMemberValue(details, 'description', 'Description')
    const memberSpouseId = Number(getMemberValue(details, 'spouseId', 'SpouseId', 'SpouseID'))
    const hasSpouseId = Number.isSafeInteger(memberSpouseId) && memberSpouseId > 0
    const memberSpouseName = getMemberValue(details, 'spouseName', 'SpouseName')
    const normalizedSpouseName = typeof memberSpouseName === 'string' ? memberSpouseName.trim() : ''
    const matchingSpouse = hasSpouseId
      ? fathers.find((candidate) => candidate.id === String(memberSpouseId))
      : null

    setEditingMemberId(member.id)
    setMemberName(member.name)
    setFatherId(matchingFather?.id ?? '')
    setLoadSpouseFromFamilyTree(hasSpouseId)
    setSpouseId(hasSpouseId ? String(memberSpouseId) : '')
    setSpouseName(matchingSpouse?.name ?? normalizedSpouseName)
    setIsSpouseListOpen(false)
    setFatherSearch(matchingFather?.name ?? (member.fatherName === '—' ? '' : member.fatherName))
    setDateOfBirth(typeof birthDate === 'string' ? birthDate.slice(0, 10) : '')
    setDateOfDeath(
      memberIsAlive ? '' : (typeof deathDate === 'string' ? deathDate.slice(0, 10) : ''),
    )
    setGender(typeof memberGender === 'string' && memberGender.toLowerCase() === 'female' ? 'female' : 'male')
    setIsAlive(memberIsAlive)
    setPhoto(typeof memberPhoto === 'string' ? getPhotoDataUrl(memberPhoto) ?? '' : '')
    setDescription(typeof memberDescription === 'string' ? memberDescription : '')
    setError('')
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  async function handlePhotoChange(event) {
    const file = event.currentTarget.files?.[0]
    if (!file) return

    const input = event.currentTarget
    const processingId = photoProcessingRef.current + 1
    photoProcessingRef.current = processingId

    if (!file.type.startsWith('image/')) {
      setIsProcessingPhoto(false)
      setError('Choose an image file for the family member’s picture.')
      input.value = ''
      return
    }

    setIsProcessingPhoto(true)
    setError('')

    try {
      const processedPhoto = await processPhoto(file)
      if (processingId !== photoProcessingRef.current) return
      setPhoto(processedPhoto)
    } catch (photoError) {
      if (processingId !== photoProcessingRef.current) return
      setError(
        photoError instanceof Error
          ? photoError.message
          : 'Could not process the selected picture. Please try another image.',
      )
      input.value = ''
    } finally {
      if (processingId === photoProcessingRef.current) setIsProcessingPhoto(false)
    }
  }

  function openDatePicker(inputRef = dateInputRef) {
    const dateInput = inputRef.current
    if (!dateInput) return

    if (typeof dateInput.showPicker === 'function') {
      dateInput.showPicker()
    } else {
      dateInput.click()
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    if (isProcessingPhoto) {
      setError('Wait for the picture to finish processing before submitting.')
      return
    }
    const selectedFather = fatherId
      ? maleMembers.find((father) => father.id === fatherId)
      : null

    if (fatherId && !selectedFather) {
      setError('Select a father from the suggestions before adding a family member.')
      setIsFatherListOpen(true)
      return
    }
    if (!fatherId && fatherSearch.trim()) {
      setError('Select a father from the suggestions, or clear the father field.')
      setIsFatherListOpen(true)
      return
    }

    const selectedSpouse = loadSpouseFromFamilyTree && spouseId
      ? spouseCandidates.find((candidate) => candidate.id === spouseId)
      : null

    if (loadSpouseFromFamilyTree && spouseId && !selectedSpouse) {
      setError('Select a spouse from the suggestions before adding a family member.')
      setIsSpouseListOpen(true)
      return
    }
    if (loadSpouseFromFamilyTree && !spouseId && spouseName.trim()) {
      setError('Select a spouse from the suggestions, or uncheck Spouse From Family.')
      setIsSpouseListOpen(true)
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
        memberId: editingMemberId,
        name,
        gender,
        fatherId: selectedFather?.id ?? null,
        spouseId: selectedSpouse ? Number(selectedSpouse.id) : 0,
        spouseName: loadSpouseFromFamilyTree ? (selectedSpouse?.name ?? '') : spouseName.trim(),
        dateOfBirth: dateOfBirth || null,
        dateOfDeath: isAlive ? null : (dateOfDeath || null),
        isAlive,
        photo,
        description: description.trim(),
      })
      if (editingMemberId !== null) {
        setFatherLoadAttempt((attempt) => attempt + 1)
      }
      clearForm()
      setMemberLoadAttempt((attempt) => attempt + 1)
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

  async function handleDelete(member) {
    if (!window.confirm(`Are you sure you want to delete ${member.name}?`)) return

    const hasDescendants = memberHasDescendants(member, familyMembers)
    if (hasDescendants) {
      setMemberDeleteError('This member cannot be deleted because they have descendants.')
      return
    }

    if (!Number.isSafeInteger(userId) || userId <= 0) {
      setMemberDeleteError('Your sign-in did not provide a valid user ID. Please sign in again.')
      return
    }
    if (typeof connectionString !== 'string' || !connectionString.trim()) {
      setMemberDeleteError('Your sign-in did not provide a connection string. Please sign in again.')
      return
    }
    if (typeof authorization !== 'string' || !authorization.trim()) {
      setMemberDeleteError('Your sign-in did not provide an authorization token. Please sign in again.')
      return
    }

    const authorizationHeader = authorization.trim().toLowerCase().startsWith('bearer ')
      ? authorization.trim()
      : `Bearer ${authorization.trim()}`

    setMemberDeleteError('')
    setDeletingMemberId(member.id)

    try {
      const response = await fetch(
        `${API_BASE_URL}/EverRoot/DeleteMember?MemberID=${encodeURIComponent(member.id)}&UserID=${encodeURIComponent(userId)}`,
        {
          method: 'POST',
          headers: {
            ConnectionString: connectionString.trim(),
            Authorization: authorizationHeader,
          },
        },
      )

      let responseData = null
      const responseText = await response.text()
      if (responseText.trim()) {
        try {
          responseData = JSON.parse(responseText)
        } catch {
          responseData = null
        }
      }

      const deleteStatus = getMemberValue(responseData, 'status', 'Status')
      const deleteMessage = getMemberValue(responseData, 'message', 'Message')
      const deleteFailed = deleteStatus === false || deleteStatus === 0 || deleteStatus === 'false'

      if (!response.ok || deleteFailed) {
        throw new Error(
          typeof deleteMessage === 'string'
            ? deleteMessage
            : `Could not delete ${member.name} (HTTP ${response.status}).`,
        )
      }

      setFamilyMembers((currentMembers) => currentMembers.filter((current) => current.id !== member.id))
      setFathers((currentFathers) => currentFathers.filter((father) => father.id !== String(member.id)))
      if (editingMemberId === member.id) clearForm()
      setFatherLoadAttempt((attempt) => attempt + 1)
    } catch (deleteError) {
      setMemberDeleteError(
        deleteError instanceof Error
          ? deleteError.message
          : `Could not delete ${member.name}. Please try again.`,
      )
    } finally {
      setDeletingMemberId(null)
    }
  }

  return (
    <section className="form-page">
      <div className="page-heading">
        <span className="eyebrow">GROW YOUR FAMILY TREE</span>
        <h1>{editingMemberId ? 'Edit a family member' : 'Add a family member'}</h1>
        <p>Every new name adds another branch to your family’s story.</p>
      </div>

      <div className="form-layout">
        <form className="member-form-card" onSubmit={handleSubmit} ref={formRef}>
          <div className="form-card-heading">
            <span className="form-icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </span>
            <div>
              <h2>Member details</h2>
              <p>{editingMemberId ? 'Update this member’s details.' : 'Tell us who you’d like to add.'}</p>
            </div>
          </div>
          <fieldset className="field-group gender-field">
            <legend>Gender</legend>
            <div className="gender-options">
              <label className={gender === 'male' ? 'gender-option selected' : 'gender-option'}>
                <input
                  checked={gender === 'male'}
                  name="gender"
                  onChange={() => {
                    setGender('male')
                    setSpouseId('')
                    setIsSpouseListOpen(false)
                  }}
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
                  onChange={() => {
                    setGender('female')
                    setSpouseId('')
                    setIsSpouseListOpen(false)
                  }}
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
                  onChange={() => {
                    setIsAlive(true)
                    setDateOfDeath('')
                  }}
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
          <div className="field-group">
            <label htmlFor="member-name">Family member’s name</label>
            <input
              autoComplete="off"
              id="member-name"
              inputMode="text"
              onChange={(event) => setMemberName(event.target.value)}
              placeholder="e.g. Jamie Bennett"
              type="text"
              value={memberName}
            />
          </div>
          <div className="field-group father-field">
            <label htmlFor="father-search">Father’s name</label>
            <div
              className="search-input-wrap"
              onBlur={handleFatherBlur}
              ref={fatherSearchWrapRef}
            >
              <svg className="field-search-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="10.8" cy="10.8" r="6.3" />
                <path d="m15.5 15.5 4 4" />
              </svg>
              <input
                autoComplete="off"
                id="father-search"
                inputMode="text"
                onChange={(event) => {
                  setFatherSearch(event.target.value)
                  setFatherId('')
                  setIsFatherListOpen(true)
                  setError('')
                }}
                onFocus={() => {
                  if (skipNextFocusOpenRef.current) {
                    skipNextFocusOpenRef.current = false
                    return
                  }
                  setIsFatherListOpen(true)
                }}
                onKeyDown={handleFatherInputKeyDown}
                placeholder="Select Father"
                ref={fatherInputRef}
                role="combobox"
                aria-controls="father-options"
                aria-expanded={isFatherListOpen}
                aria-autocomplete="list"
                type="text"
                value={fatherSearch}
              />
              {isFatherListOpen && (
                <div className="suggestion-list" id="father-options" ref={fatherListRef} role="listbox">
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
                    filteredFathers.map((father, index) => (
                      <button
                        className="suggestion-option"
                        key={father.id}
                        onKeyDown={(event) => handleFatherOptionKeyDown(event, index)}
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
                      {maleMembers.length
                        ? 'No family members match your search.'
                        : 'No saved male family members were found.'}
                    </p>
                  )}
                </div>
              )}
            </div>
            <span className="field-hint">
              Select a saved family member, or leave blank if there is no father.
            </span>
          </div>
          <div className="field-group">
            <label className="checkbox-field" htmlFor="load-spouse-from-family-tree">
              <input
                checked={loadSpouseFromFamilyTree}
                id="load-spouse-from-family-tree"
                onChange={(event) => {
                  const checked = event.target.checked
                  setLoadSpouseFromFamilyTree(checked)
                  if (!checked) {
                    setSpouseId('')
                    setIsSpouseListOpen(false)
                  }
                }}
                type="checkbox"
              />
              <span>Spouse From Family</span>
            </label>
            <label htmlFor="spouse-name">Spouse name</label>
            {loadSpouseFromFamilyTree ? (
              <div
                className="search-input-wrap"
                onBlur={handleSpouseBlur}
                ref={spouseSearchWrapRef}
              >
                <svg className="field-search-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <circle cx="10.8" cy="10.8" r="6.3" />
                  <path d="m15.5 15.5 4 4" />
                </svg>
                <input
                  autoComplete="off"
                  id="spouse-name"
                  inputMode="text"
                  onChange={(event) => {
                    setSpouseName(event.target.value)
                    setSpouseId('')
                    setIsSpouseListOpen(true)
                    setError('')
                  }}
                  onFocus={() => {
                    if (skipNextSpouseFocusOpenRef.current) {
                      skipNextSpouseFocusOpenRef.current = false
                      return
                    }
                    setIsSpouseListOpen(true)
                  }}
                  onKeyDown={handleSpouseInputKeyDown}
                  placeholder="Search spouse name"
                  ref={spouseInputRef}
                  role="combobox"
                  aria-controls="spouse-options"
                  aria-expanded={isSpouseListOpen}
                  aria-autocomplete="list"
                  type="text"
                  value={spouseName}
                />
                {isSpouseListOpen && (
                  <div className="suggestion-list" id="spouse-options" ref={spouseListRef} role="listbox">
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
                    ) : filteredSpouses.length ? (
                      filteredSpouses.map((spouse, index) => (
                        <button
                          className="suggestion-option"
                          key={spouse.id}
                          onKeyDown={(event) => handleSpouseOptionKeyDown(event, index)}
                          onMouseDown={(event) => event.preventDefault()}
                          onClick={() => selectSpouse(spouse)}
                          role="option"
                          aria-selected={spouse.id === spouseId || (!spouseId && spouse.name.toLowerCase() === spouseName.trim().toLowerCase())}
                          type="button"
                        >
                          <span className="mini-avatar">{getInitials(spouse.name)}</span>
                          <span>{spouse.name}</span>
                        </button>
                      ))
                    ) : (
                      <p className="no-suggestions">
                        {spouseCandidates.length
                          ? 'No family members match your search.'
                          : `No saved ${gender === 'male' ? 'female' : 'male'} family members were found.`}
                      </p>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <input
                autoComplete="off"
                id="spouse-name"
                inputMode="text"
                onChange={(event) => setSpouseName(event.target.value)}
                placeholder="Enter spouse name"
                type="text"
                value={spouseName}
              />
            )}
          </div>
          <div className="field-group">
            <span className="date-field-label">Date of birth</span>
            <div className="date-picker-wrap">
              <button
                aria-label={dateOfBirth
                  ? `Date of birth ${formatDateForDisplay(dateOfBirth)}. Open calendar`
                  : 'Choose date of birth'}
                className={`date-picker-trigger${dateOfBirth ? '' : ' placeholder'}`}
                onClick={() => openDatePicker(dateInputRef)}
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

          {!isAlive && (
            <div className="field-group">
              <span className="date-field-label">Date of death</span>
              <div className="date-picker-wrap">
                <button
                  aria-label={dateOfDeath
                    ? `Date of death ${formatDateForDisplay(dateOfDeath)}. Open calendar`
                    : 'Choose date of death'}
                  className={`date-picker-trigger${dateOfDeath ? '' : ' placeholder'}`}
                  onClick={() => openDatePicker(deathDateInputRef)}
                  type="button"
                >
                  <span>{dateOfDeath ? formatDateForDisplay(dateOfDeath) : 'DD-MMM-YYYY'}</span>
                  <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                    <rect x="3.5" y="5" width="17" height="16" rx="2" />
                    <path d="M7.5 3v4M16.5 3v4M3.5 10h17" />
                  </svg>
                </button>
                <input
                  aria-label="Date of death"
                  className="date-picker-native"
                  id="date-of-death"
                  onChange={(event) => setDateOfDeath(event.target.value)}
                  ref={deathDateInputRef}
                  tabIndex="-1"
                  type="date"
                  value={dateOfDeath}
                />
              </div>
            </div>
          )}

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
                <span>{isProcessingPhoto
                  ? 'Resizing and compressing picture…'
                  : 'Max 300 KB · 500 × 500 px'}</span>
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
              inputMode="text"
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
              onClick={clearForm}
              type="button"
            >
              Clear form
            </button>
            <button
              className="button button-primary"
              disabled={isSubmitting || isProcessingPhoto}
              type="submit"
            >
              {isSubmitting
                ? editingMemberId ? 'Updating member…' : 'Adding member…'
                : isProcessingPhoto
                  ? 'Processing picture…'
                  : editingMemberId ? 'Update family member' : 'Add to family tree'}
              <span aria-hidden="true">→</span>
            </button>
          </div>
        </form>
        <section className="member-grid-section" aria-labelledby="member-grid-heading">
          <div className="member-grid-heading">
            <div>
              <span className="eyebrow">YOUR FAMILY DIRECTORY</span>
              <h2 id="member-grid-heading">Family members</h2>
            </div>
            <span className="member-grid-count">
              {memberSearch.trim()
                ? `${filteredFamilyMembers.length} of ${familyMembers.length} members`
                : `${familyMembers.length} members`}
            </span>
          </div>
          <div className="member-grid-search">
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <circle cx="10.8" cy="10.8" r="6.3" />
              <path d="m15.5 15.5 4 4" />
            </svg>
            <input
              aria-label="Search family members"
              inputMode="search"
              onChange={(event) => setMemberSearch(event.target.value)}
              placeholder="Search family members..."
              type="search"
              value={memberSearch}
            />
          </div>
          {memberDeleteError && <p className="form-error" role="alert">{memberDeleteError}</p>}
          <div className={`member-grid-scroll${familyMembers.length > 20 ? ' member-grid-scroll-scrollable' : ''}`}>
            {!hasMemberConnection ? (
              <p className="member-grid-message" role="status">
                ConnectionString is missing. Sign in to load family members.
              </p>
            ) : isLoadingMembers ? (
              <p className="member-grid-message" role="status">Loading family members…</p>
            ) : memberLoadError ? (
              <div className="member-grid-message" role="alert">
                <p>{memberLoadError}</p>
                <button
                  className="button button-secondary"
                  onClick={() => setMemberLoadAttempt((attempt) => attempt + 1)}
                  type="button"
                >
                  Try again
                </button>
              </div>
            ) : (
              <table className="member-grid">
                <thead>
                  <tr>
                    <th scope="col">Member Name</th>
                    <th scope="col">Father Name</th>
                    <th scope="col">Picture</th>
                    <th scope="col">Edit</th>
                    <th scope="col">Delete</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredFamilyMembers.length ? filteredFamilyMembers.map((member) => (
                    <tr key={member.id}>
                      <td data-label="Member Name">{member.name}</td>
                      <td data-label="Father Name">{member.fatherName}</td>
                      <td data-label="Picture">
                        <MemberGridPhoto member={member} />
                      </td>
                      <td data-label="Edit">
                        <button
                          aria-label={`Edit ${member.name}`}
                          className="member-grid-action"
                          onClick={() => startEditing(member)}
                          type="button"
                        >
                          <svg className="member-grid-action-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                            <path d="m4 16.5-.8 4.3 4.3-.8L19 8.5 15.5 5 4 16.5Z" />
                            <path d="m13.8 6.7 3.5 3.5M4 20.8l3.5-.7" />
                          </svg>
                          Edit
                        </button>
                      </td>
                      <td data-label="Delete">
                        <button
                          aria-label={`Delete ${member.name}`}
                          className="member-grid-action delete"
                          disabled={deletingMemberId === member.id || memberHasDescendants(member, familyMembers)}
                          onClick={() => handleDelete(member)}
                          title={memberHasDescendants(member, familyMembers)
                            ? 'Members with descendants cannot be deleted'
                            : `Delete ${member.name}`}
                          type="button"
                        >
                          <svg className="member-grid-action-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                            <path d="M4 7h16M9 7V4h6v3M7 7l1 13h8l1-13M10 11v5M14 11v5" />
                          </svg>
                          {deletingMemberId === member.id ? 'Deleting…' : 'Delete'}
                        </button>
                      </td>
                    </tr>
                  )) : (
                    <tr>
                      <td className="member-grid-empty" colSpan="5">
                        {memberSearch.trim() ? 'No family members match your search.' : 'No family members found.'}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}
          </div>
        </section>
      </div>
    </section>
  )
}

function MemberGridPhoto({ member }) {
  const [hasPhotoError, setHasPhotoError] = useState(false)
  const gender = getMemberValue(member.details, 'gender', 'Gender')
  const isFemale = typeof gender === 'string' && gender.toLowerCase() === 'female'

  if (member.photo && !hasPhotoError) {
    return (
      <img
        alt={`${member.name}'s profile`}
        className="member-grid-photo"
        onError={() => setHasPhotoError(true)}
        src={member.photo}
      />
    )
  }

  return (
    <span
      aria-label={`${isFemale ? 'Female' : 'Male'} profile placeholder for ${member.name}`}
      className={`member-grid-photo-placeholder${isFemale ? ' female' : ' male'}`}
      role="img"
    >
      <GenderPhotoPlaceholder gender={isFemale ? 'female' : 'male'} />
    </span>
  )
}

function getMemberValue(member, ...keys) {
  for (const key of keys) {
    if (member?.[key] !== undefined && member[key] !== null) return member[key]
  }
  return null
}

function memberHasDescendants(member, familyMembers) {
  return familyMembers.some(
    (candidate) => candidate.fatherId === String(member.id),
  )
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

async function processPhoto(file) {
  const sourceDataUrl = await readFileAsDataUrl(file)
  const image = await loadImage(sourceDataUrl)
  const sourceWidth = image.naturalWidth
  const sourceHeight = image.naturalHeight

  if (!sourceWidth || !sourceHeight) {
    throw new Error('The selected picture has invalid dimensions.')
  }

  const scale = Math.min(1, MAX_PHOTO_DIMENSION / sourceWidth, MAX_PHOTO_DIMENSION / sourceHeight)
  if (file.size <= MAX_PHOTO_BYTES && scale === 1) return sourceDataUrl

  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(sourceWidth * scale))
  canvas.height = Math.max(1, Math.round(sourceHeight * scale))
  const context = canvas.getContext('2d')
  if (!context) {
    throw new Error('Could not prepare the picture for upload. Please try another image.')
  }
  context.drawImage(image, 0, 0, canvas.width, canvas.height)

  const preferredType = file.type === 'image/png' || file.type === 'image/gif'
    ? 'image/png'
    : file.type === 'image/webp'
      ? 'image/webp'
      : 'image/jpeg'
  let blob = await canvasToBlob(canvas, preferredType, 0.9)

  if (blob.size > MAX_PHOTO_BYTES) {
    context.clearRect(0, 0, canvas.width, canvas.height)
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)

    for (const quality of [0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3]) {
      blob = await canvasToBlob(canvas, 'image/jpeg', quality)
      if (blob.size <= MAX_PHOTO_BYTES) break
    }
  }

  if (blob.size > MAX_PHOTO_BYTES) {
    throw new Error('Could not reduce the picture below 300 KB. Choose a smaller image.')
  }

  return blobToDataUrl(blob)
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result)
      } else {
        reject(new Error('The selected picture could not be loaded.'))
      }
    }
    reader.onerror = () => reject(new Error('The selected picture could not be read.'))
    reader.readAsDataURL(file)
  })
}

function loadImage(source) {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('The selected picture is not a valid image.'))
    image.src = source
  })
}

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) {
          resolve(blob)
        } else {
          reject(new Error('The selected picture could not be compressed.'))
        }
      },
      type,
      quality,
    )
  })
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result)
      } else {
        reject(new Error('The processed picture could not be read.'))
      }
    }
    reader.onerror = () => reject(new Error('The processed picture could not be read.'))
    reader.readAsDataURL(blob)
  })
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
