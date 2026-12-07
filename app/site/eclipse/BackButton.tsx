import { Link } from 'react-router'

export function BackButton({
  to,
  active = true,
}: {
  to: string
  active?: boolean
}) {
  return (
    <Link
      data-part="back"
      to={to}
      aria-label="Back to home"
      aria-hidden={!active}
      tabIndex={active ? undefined : -1}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 32 32"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M25 16H7m8-8-8 8 8 8" />
      </svg>
    </Link>
  )
}
