// All project links remain accessible without JavaScript.
(() => {
  const byId = id => document.getElementById(id)
  const search = byId('search')
  const buttons = [...document.querySelectorAll('[data-filter]')]
  const groups = [...document.querySelectorAll('[data-group]')].map(section => ({
    section,
    entries: [...section.querySelectorAll('article')].map(article => ({
      article,
      text: [section.querySelector('h3').textContent, article.id, article.dataset.terms,
        article.querySelector('h4').textContent, article.querySelector('p').textContent].join(' ').toLowerCase()
    }))
  }))
  const requested = new URL(location.href).searchParams.get('area')
  let area = buttons.some(b => b.dataset.filter === requested) ? requested : 'all'

  function render() {
    const terms = search.value.toLowerCase().trim().split(/\s+/).filter(Boolean)
    let count = 0
    for (const button of buttons) button.setAttribute('aria-pressed', String(area === button.dataset.filter))
    for (const {section, entries} of groups) {
      let visible = 0
      for (const {article, text} of entries) {
        article.hidden = (area !== 'all' && area !== section.dataset.group) || !terms.every(term => text.includes(term))
        if (!article.hidden) visible++
      }
      section.hidden = !visible
      count += visible
    }
    byId('result').textContent = count ? count + (count === 1 ? ' project' : ' projects') : 'No matches. Try another category or search.'
    byId('reset').hidden = !terms.length && area === 'all'
  }
  function update() {
    const url = new URL(location.href)
    if (area === 'all') url.searchParams.delete('area')
    else url.searchParams.set('area', area)
    if (url.hash && url.hash !== '#projects') url.hash = 'projects'
    history.replaceState(null, '', url)
    render()
  }
  function reset() {
    search.value = ''
    area = 'all'
    update()
  }
  search.addEventListener('input', render)
  for (const button of buttons) button.addEventListener('click', () => {
    area = button.dataset.filter
    update()
  })
  byId('reset').addEventListener('click', () => { reset(); search.focus() })
  const reveal = () => {
    const item = byId(location.hash.slice(1))
    if (item?.matches('article[data-terms]') && item.hidden) {
      reset()
      item.scrollIntoView()
    }
  }
  window.addEventListener('hashchange',reveal)
  byId('search-box').hidden = false
  document.querySelector('.categories').hidden = false
  document.querySelector('.summary').hidden = false
  render()
  reveal()
})()
