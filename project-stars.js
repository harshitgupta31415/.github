// One organization request refreshes all public counts. A failed request leaves links intact.
(() => {
  const links = Array.from(document.querySelectorAll('a[data-star-repo]'))
  const cacheKey = 'bloodstride:project-stars:v1'
  const lifetime = 300000
  let next = 0

  function show(counts,time) {
    for (const link of links) {
      const name = link.dataset.starRepo
      const n = counts[name]
      if (!Number.isSafeInteger(n) || n < 0) continue
      const count = link.querySelector('.star-count')
      count.textContent = n.toLocaleString('en')
      count.hidden = false
      link.title = 'Star count checked ' + new Date(time).toLocaleString()
      link.setAttribute('aria-label', 'Star ' + name + ' on GitHub, ' + n + (n === 1 ? ' star' : ' stars'))
    }
  }
  async function refresh() {
    const now = Date.now()
    if (document.hidden || now < next) return
    next = now + lifetime
    try {
      const saved = JSON.parse(localStorage.getItem(cacheKey))
      if (saved && saved.time <= now && now - saved.time < 86400000) {
        show(saved.counts,saved.time)
        if (now - saved.time < lifetime) return
      }
    } catch { /* Caching is optional. */ }
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 8000)
    try {
      const response = await fetch('https://api.github.com/orgs/Bloodstride-Labs/repos?type=public&per_page=100', {
        credentials:'omit', referrerPolicy:'no-referrer', signal:controller.signal
      })
      if (!response.ok) return
      const repositories = await response.json()
      if (!Array.isArray(repositories)) return
      const counts = Object.fromEntries(repositories.map(r => [r.full_name,r.stargazers_count]))
      show(counts,now)
      localStorage.setItem(cacheKey, JSON.stringify({counts,time:now}))
    } catch { /* The repository link works without a count. */ }
    finally { clearTimeout(timer) }
  }
  document.addEventListener('visibilitychange',refresh)
  window.addEventListener('pageshow',refresh)
  setInterval(refresh,lifetime)
  refresh()
})()
