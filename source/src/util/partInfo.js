// Part names, descriptions and sprite thumbnails for the DOM debug tools (debug panel, cheats panel).

/**
 * Cut a Director member out of its atlas as a data URL (the atlas can be upscaled, so the real
 * region is in customData.frame). Optionally shrink it so the longest side is `maxSide` px.
 * Returns '' when the image is not loaded.
 */
export function memberUrl (mulle, dir, num, maxSide) {
  try {
    const img = mulle.getDirectorImage(dir, num)
    const f = img && img.frame
    const r = f && f.customData && f.customData.frame
    if (!r || !f.source || !f.source.image) return ''
    const k = maxSide ? Math.min(1, maxSide / Math.max(r.w, r.h)) : 1
    const c = document.createElement('canvas')
    c.width = Math.max(1, Math.round(r.w * k))
    c.height = Math.max(1, Math.round(r.h * k))
    c.getContext('2d').drawImage(f.source.image, r.x, r.y, r.w, r.h, 0, 0, c.width, c.height)
    return c.toDataURL()
  } catch (e) {
    return ''
  }
}

export function createPartInfo (mulle) {
  // Part names (data/part_names.json); many parts have none
  let partNames = {}
  fetch('data/part_names.json').then(r => r.json()).then(n => { partNames = n }).catch(() => {})
  // Mulle's spoken description of the part (subtitle text)
  let subs = {}
  fetch(window.MULLE_SUBTITLE_FILE || 'data/subtitles/dutch/all.json').then(r => r.json()).then(s => { subs = s }).catch(() => {})

  // Sub-parts (master set) have no junk sprite or name of their own: use the master
  const rootOf = part => (part.master && mulle.getPart(part.master)) || part
  const thumbs = new Map()
  // Junk sprite of the part, cut from the atlas once and cached as a data URL
  const thumb = part => {
    if (!thumbs.has(part.partId)) {
      const root = rootOf(part)
      thumbs.set(part.partId, memberUrl(mulle, 'CDDATA.CXT', root.junkView || root.UseView))
    }
    return thumbs.get(part.partId)
  }
  const partText = part => {
    const s = subs[rootOf(part).description]
    return s && s.lines ? s.lines.join(' ') : ''
  }
  const partName = part => partNames[part.partId] || partNames[rootOf(part).partId] || ''
  // Name, or the first words of Mulle's description when no name is known
  const partLabel = part => partName(part) || partText(part).split(/(?<=[.!?])\s/)[0].slice(0, 48) || 'unnamed'
  return { rootOf, thumb, partText, partName, partLabel }
}
