// A short message over the game. It does not stop the game. A new one replaces the old one.
let current = null

export function notice (text, label, action) {
  current?.remove()
  const root = current = document.createElement('div')
  root.className = 'notice'
  root.setAttribute('role', 'status')
  const message = document.createElement('span')
  message.textContent = text
  root.appendChild(message)

  const button = (content, onclick, title) => {
    const b = document.createElement('button')
    b.type = 'button'
    b.className = 'button'
    b.title = title
    b.textContent = content
    b.addEventListener('click', onclick)
    root.appendChild(b)
    return b
  }
  if (label) button(label, () => { root.remove(); action() }, 'Bewaar alle profielen in een bestand')
  button('×', () => root.remove(), 'Sluiten').setAttribute('aria-label', 'Sluiten')
  document.getElementById('stage').appendChild(root)
}
