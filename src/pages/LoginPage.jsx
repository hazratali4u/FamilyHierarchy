import { useState } from 'react'
import { API_BASE_URL } from '../apiConfig.js'

function LoginPage({ onSignIn, onCancel }) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const username = formData.get('username').toString().trim()
    const password = formData.get('password').toString()

    setError('')
    setIsSubmitting(true)

    try {
      const response = await fetch(`${API_BASE_URL}/AzkoAPI/GetUserData`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          Username: username,
          Password: password,
          TypeID: 2,
        }),
      })

      let responseData
      try {
        responseData = await response.json()
      } catch {
        setError('The POS service returned an invalid response. Please try again.')
        return
      }

      if (!response.ok) {
        setError(
          typeof responseData?.message === 'string'
            ? responseData.message
            : `Sign-in failed (HTTP ${response.status}). Check your credentials and try again.`,
        )
        return
      }

      if (!responseData || typeof responseData !== 'object' || Array.isArray(responseData)) {
        setError('The POS service returned unexpected user data. Please try again.')
        return
      }

      if (
        (responseData.userID === undefined || responseData.userID === null) ||
        typeof responseData.employeeName !== 'string' ||
        !responseData.employeeName.trim()
      ) {
        setError(
          typeof responseData.message === 'string'
            ? responseData.message
            : 'The POS service did not return a valid user. Check your credentials and try again.',
        )
        return
      }

      const userData = { ...responseData }
      const connectionString = getResponseValue(responseData, 'ConnectionString', 'connString')
        || response.headers.get('ConnectionString')
      const authorization = getResponseValue(
        responseData,
        'Authorization',
        'Token',
        'AccessToken',
        'Access_Token',
      ) || response.headers.get('Authorization')

      if (connectionString) userData.ConnectionString = connectionString
      if (authorization) userData.Authorization = authorization

      onSignIn(userData)
    } catch {
      setError('Could not connect to the POS sign-in service. Check your connection and try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="login-page">
      <section className="login-story">
        <a className="brand login-brand" href="#">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 32 32" fill="none">
              <path d="M16 27V14m0 4c-4.5 0-7-2.5-7-6m7 4c4.5 0 7-2.5 7-6M16 14c-3.5 0-5.5-2-5.5-5m5.5 3c3.5 0 5.5-2 5.5-5M8 24h16" />
            </svg>
          </span>
          <span>everroot</span>
        </a>

        <div className="story-copy">
          <span className="eyebrow light-eyebrow">YOUR STORY, ROOTED</span>
          <h1>Every family has a story worth keeping.</h1>
          <p>
            Bring the branches together. Save the names, connections, and little
            pieces that make your family yours.
          </p>
        </div>

        <div className="story-note">
          <span className="note-avatar">B</span>
          <div>
            <strong>The Bennett family</strong>
            <span>Four generations, one shared story</span>
          </div>
          <span className="note-sparkle" aria-hidden="true">✳</span>
        </div>
        <span className="story-decoration story-decoration-one" aria-hidden="true" />
        <span className="story-decoration story-decoration-two" aria-hidden="true" />
      </section>

      <section className="login-panel">
        <div className="login-form-wrap">
          <span className="eyebrow">WELCOME TO EVERROOT</span>
          <h2>Make room for your roots.</h2>
          <p className="login-intro">
            Sign in to explore your family tree or add a new branch.
          </p>

          <form className="login-form" onSubmit={handleSubmit}>
            <label htmlFor="username">Username</label>
            <input
              autoComplete="username"
              id="username"
              name="username"
              placeholder="Enter your username"
              required
              type="text"
            />

            <div className="label-row">
              <label htmlFor="password">Password</label>
              <span className="demo-label">POS sign-in</span>
            </div>
            <input
              autoComplete="current-password"
              id="password"
              name="password"
              placeholder="Enter your password"
              required
              type="password"
            />
            {error && <p className="form-error" role="alert">{error}</p>}
            <button
              className="button button-primary login-submit"
              disabled={isSubmitting}
              type="submit"
            >
              {isSubmitting ? 'Signing in…' : 'Enter your family tree'}
              <span aria-hidden="true">→</span>
            </button>
          </form>

          <p className="login-footnote">
            Sign in with your POS account credentials.
          </p>
          <button className="login-back" onClick={onCancel} type="button">
            ← Back to family tree
          </button>
        </div>
        <div className="login-panel-footer">
          <span>Made for the stories that stay with us.</span>
          <span>© 2026 Everroot</span>
        </div>
      </section>
    </main>
  )
}

function getResponseValue(responseData, ...keys) {
  const expectedKeys = new Set(keys.map((key) => key.toLowerCase()))
  for (const [key, value] of Object.entries(responseData)) {
    if (expectedKeys.has(key.toLowerCase()) && value !== undefined && value !== null) {
      return value
    }
  }
  return null
}

export default LoginPage
