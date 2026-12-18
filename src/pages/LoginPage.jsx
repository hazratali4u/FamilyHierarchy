function LoginPage({ onSignIn }) {
  function handleSubmit(event) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const email = formData.get('email').toString()
    const name = email
      .split('@')[0]
      .replace(/[._-]/g, ' ')
      .replace(/\b\w/g, (letter) => letter.toUpperCase())

    onSignIn(name || 'Guest')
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
            <label htmlFor="email">Email address</label>
            <input
              autoComplete="email"
              id="email"
              name="email"
              placeholder="you@example.com"
              required
              type="email"
            />

            <div className="label-row">
              <label htmlFor="password">Password</label>
              <span className="demo-label">Prototype sign-in</span>
            </div>
            <input
              autoComplete="current-password"
              id="password"
              name="password"
              placeholder="Enter any password"
              required
              type="password"
            />
            <button className="button button-primary login-submit" type="submit">
              Enter your family tree
              <span aria-hidden="true">→</span>
            </button>
          </form>

          <p className="login-footnote">
            This is a visual prototype. Any email and password will work.
          </p>
        </div>
        <div className="login-panel-footer">
          <span>Made for the stories that stay with us.</span>
          <span>© 2026 Everroot</span>
        </div>
      </section>
    </main>
  )
}

export default LoginPage
