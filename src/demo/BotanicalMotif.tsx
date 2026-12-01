export function BotanicalSprig({ className = '' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 180 42"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M8 21C44 21 68 21 90 21C112 21 136 21 172 21"
        stroke="currentColor"
        strokeWidth="0.9"
        strokeOpacity="0.45"
      />
      <path
        d="M90 21C84 12 72 8 62 11C69 18 79 21 90 21Z"
        stroke="currentColor"
        strokeWidth="1"
        fill="currentColor"
        fillOpacity="0.12"
      />
      <path
        d="M90 21C96 12 108 8 118 11C111 18 101 21 90 21Z"
        stroke="currentColor"
        strokeWidth="1"
        fill="currentColor"
        fillOpacity="0.12"
      />
      <path
        d="M90 21C85 30 74 34 65 31C72 25 81 21 90 21Z"
        stroke="currentColor"
        strokeWidth="1"
        fill="currentColor"
        fillOpacity="0.08"
      />
      <path
        d="M90 21C95 30 106 34 115 31C108 25 99 21 90 21Z"
        stroke="currentColor"
        strokeWidth="1"
        fill="currentColor"
        fillOpacity="0.08"
      />
      <circle cx="90" cy="21" r="2.6" fill="currentColor" />
      <circle cx="48" cy="21" r="1.4" fill="currentColor" fillOpacity="0.55" />
      <circle cx="132" cy="21" r="1.4" fill="currentColor" fillOpacity="0.55" />
    </svg>
  )
}

export function BotanicalCorner({ className = '' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M12 108C18 66 48 26 104 14"
        stroke="currentColor"
        strokeWidth="1"
        strokeOpacity="0.4"
      />
      <path
        d="M36 66C24 56 22 42 30 34C39 42 41 55 36 66Z"
        stroke="currentColor"
        strokeWidth="0.9"
        fill="currentColor"
        fillOpacity="0.08"
      />
      <path
        d="M60 40C52 28 56 16 68 12C72 24 68 35 60 40Z"
        stroke="currentColor"
        strokeWidth="0.9"
        fill="currentColor"
        fillOpacity="0.08"
      />
      <path
        d="M46 54C58 58 70 52 74 42C62 40 52 46 46 54Z"
        stroke="currentColor"
        strokeWidth="0.9"
        fill="currentColor"
        fillOpacity="0.1"
      />
      <circle cx="104" cy="14" r="2.2" fill="currentColor" fillOpacity="0.6" />
    </svg>
  )
}
