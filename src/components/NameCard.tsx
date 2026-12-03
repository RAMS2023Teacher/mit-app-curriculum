import { PARTS, cardStyle } from '../game/catalog'

const SILLY = ['#ffe14a', '#ff9fd0', '#7be0ff', '#a6f58c', '#ffb061', '#c9a7ff']

/**
 * A student's name on the title card they have equipped (avatar.card).
 * Shows just the bold name when no card is equipped. Styles: `.namecard` in styles/shop.css.
 */
export function NameCard({ avatar, name, size = 'md' }: { avatar: Record<string, string>; name: string; size?: 'sm' | 'md' }) {
  const i = PARTS.findIndex((p) => p.slot === 'card' && p.id === avatar?.card)
  if (i < 0)
    return (
      <strong className={`namecard-plain namecard-${size}`} translate="no">
        {name}
      </strong>
    )
  const look = cardStyle(PARTS[i].rule)
  return (
    <span className={`namecard namecard-${look} namecard-${size}`} style={look === 'silly' ? { background: SILLY[i % SILLY.length] } : undefined}>
      <span className="namecard-name" translate="no">
        {name}
      </span>
      <span className="namecard-title">{PARTS[i].name}</span>
    </span>
  )
}
