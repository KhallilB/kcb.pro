export function Bio({
  paragraphs,
  open,
}: {
  paragraphs: string[]
  open: boolean
}) {
  return (
    <div
      id="bio"
      data-part="bio"
      role="region"
      aria-label="About me"
      inert={!open}
      aria-hidden={!open}
    >
      <div>
        {paragraphs.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
      </div>
    </div>
  )
}
