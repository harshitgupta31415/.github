// With no JavaScript, every example still links to GitHub.
(() => {
  const byId = id => document.getElementById(id)
  const groups = Array.from(document.querySelectorAll('[data-project]'))
  const controls = ['project', 'kind', 'level'].map(byId)
  const [project, kind, level] = controls
  const params = new URLSearchParams(location.search)
  let checked = false
  let failed = false

  function render() {
    let count = 0
    for (const group of groups) {
      const match = !project.value || project.value === group.dataset.project
      let visible = 0
      for (const task of group.querySelectorAll('[data-issue]')) {
        const data = task.dataset
        task.hidden = !match || data.unavailable === 'yes' ||
          (kind.value !== '' && !data.kind.split(' ').includes(kind.value)) ||
          (level.value !== '' && level.value !== data.level)
        if (!task.hidden) visible++
      }
      const empty = group.querySelector('[data-empty]')
      group.hidden = visible === 0 && !(empty && group.dataset.project === project.value)
      count += visible
    }
    const label = count ? count + (count === 1 ? ' task' : ' tasks') : 'No matches. Try resetting the filters.'
    const status = !checked ? 'Checking availability…' :
      failed ? 'Check availability on GitHub.' : 'Open and unassigned on GitHub.'
    byId('result').textContent = count ? label + ' · ' + status : label
  }

  function change() {
    const url = new URL(location.href)
    for (const field of controls) {
      if (field.value) url.searchParams.set(field.id, field.value)
      else url.searchParams.delete(field.id)
    }
    history.replaceState(null, '', url)
    render()
  }
  for (const field of controls) {
    const value = params.get(field.id)
    if (Array.from(field.options).some(option => option.value === value)) field.value = value
    field.addEventListener('change', change)
  }
  byId('clear').addEventListener('click', () => {
    for (const field of controls) field.value = ''
    change()
    project.focus()
  })
  byId('filters').hidden = false
  render()

  // One organization search instead of a request per repository.
  // Never hide cards from a partial search or a failed request.
  async function check() {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 10000)
    try {
      const q = 'org:Bloodstride-Labs is:issue is:open no:assignee -linked:pr label:"good first issue","help wanted"'
      const free = new Set()
      for (let page=1; page<=10; page++) {
        const url = 'https://api.github.com/search/issues?q=' + encodeURIComponent(q) +
          '&per_page=100&page=' + page
        const res = await fetch(url, {
          signal: controller.signal, credentials:'omit', referrerPolicy:'no-referrer'
        })
        if (!res.ok) throw Error('GitHub unavailable')
        const {items, total_count, incomplete_results} = await res.json()
        if (!Array.isArray(items) || incomplete_results || !Number.isInteger(total_count) ||
            total_count < 0 || total_count > 1000 || items.some(i =>
              typeof i.html_url !== 'string' || !i.html_url.startsWith('https://github.com/Bloodstride-Labs/'))) {
          throw Error('Incomplete GitHub search')
        }
        for (const item of items) free.add(item.html_url)
        if (free.size === total_count) break
        if (items.length < 100 || page === 10) throw Error('Partial results')
      }
      for (const group of groups) {
        for (const task of group.querySelectorAll('[data-issue]')) {
          const link = 'https://github.com/Bloodstride-Labs/' + group.dataset.project + '/issues/' + task.dataset.issue
          task.dataset.unavailable = free.has(link) ? 'no' : 'yes'
        }
      }
    } catch {
      failed = true
    } finally {
      clearTimeout(timer)
      checked = true
      render()
    }
  }
  check()
})()
