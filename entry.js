(() => {
  'use strict'

  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const field = document.querySelector('.entry input')
  const label = field.parentElement
  const alert = document.querySelector('[role="alert"]')
  const html = document.documentElement
  const view = window.visualViewport
  let restore = 0, say = 0, refusal

  function fit() {
    const h = Math.floor(view ? view.height : innerHeight)
    if (view && Math.abs(view.scale - 1) > .05 && document.activeElement === field) return
    const focused = document.activeElement === field
    const compact = focused && (h < 465 || (h < innerHeight - 60 && h < 570))
    const shallow = compact && h < 211 && innerWidth > 430
    html.classList.toggle('compact', compact)
    html.classList.toggle('shallow', shallow)
    if ((focused && h < innerHeight - 5) || compact) html.style.setProperty('--room', h + 'px')
    else html.style.removeProperty('--room')
  }

  function reset() {
    clearTimeout(restore)
    cancelAnimationFrame(say)
    field.removeAttribute('aria-invalid')
    alert.textContent = ''
    if (refusal) refusal.cancel()
  }
  function clear() {
    field.value = ''
    reset()
  }
  function reject(event) {
    if (event.isComposing) return
    event.preventDefault()
    if (event.repeat) return
    clear()
    field.setAttribute('aria-invalid','true')
    say = requestAnimationFrame(() => { alert.textContent = 'Incorrect password.' })
    restore = setTimeout(reset, 1500)
    if (!reduced.matches && label.animate) {
      refusal = label.animate([0, -3.5, 2.5, -1, 0].map(x => ({
        transform:'translateX(' + x + 'px)'
      })), {duration:270, easing:'ease-in-out'})
    }
  }
  // Deliberately outside a form. The only access to the value is an empty assignment.
  field.addEventListener('keydown', event => {
    if (event.key === 'Enter') reject(event)
  })
  field.addEventListener('beforeinput', event => {
    if (event.inputType === 'insertLineBreak' || event.inputType === 'insertParagraph') reject(event)
  })
  field.addEventListener('input', reset)
  field.addEventListener('focus', fit)
  field.addEventListener('blur', () => { clear(); fit() })
  window.addEventListener('pagehide', clear)
  window.addEventListener('pageshow', clear)
  window.addEventListener('resize', fit)
  if (view) view.addEventListener('resize', fit)
  field.disabled = false
  clear()
  fit()

})()
