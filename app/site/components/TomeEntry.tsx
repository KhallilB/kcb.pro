import { useOutletContext } from 'react-router'
import type { TomePlace } from '@app/tome/place'

export interface TomeAccess {
  chapter: TomePlace | null
  warm: () => void
  open: (button: HTMLButtonElement) => void
}

export function TomeEntry() {
  const access = useOutletContext<TomeAccess | null>()
  if (!access) return null
  return (
    <button
      className="tome-entry link"
      type="button"
      aria-haspopup="dialog"
      onFocus={access.warm}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') access.warm()
      }}
      onClick={(event) => access.open(event.currentTarget)}
    >
      {access.chapter ? 'Read this chapter in the book' : 'Open the book'}
    </button>
  )
}
