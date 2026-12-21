import { useId } from 'react'

const palettes = [
  ['#a9543d', '#61313a', '#edb56d', '#fff1b9'],
  ['#6843a0', '#40245c', '#b78cff', '#f0d5fc'],
  ['#5e355b', '#392236', '#ffbe64', '#fff093'],
] as const

export function ChestArtwork({ tier, open = false }: { tier: number; open?: boolean }) {
  const key = useId()
  const face = 'url(#' + key + '-face)'
  const metal = 'url(#' + key + '-metal)'
  const [body, shade, rim, spark] = palettes[tier] ?? palettes[0]
  return (
    <svg
      className={'gear-chest' + (open ? ' gear-chest-open' : '')}
      viewBox="0 0 112 78"
      aria-hidden="true"
      data-chest-tier={tier}
      data-chest-open={open}
    >
      <defs>
        <linearGradient id={key + '-face'} x2=".15" y2="1">
          <stop stopColor={body} />
          <stop offset=".52" stopColor={shade} />
          <stop offset="1" stopColor={body} />
        </linearGradient>
        <linearGradient id={key + '-metal'} x2=".2" y2="1">
          <stop stopColor={spark} />
          <stop offset=".42" stopColor={rim} />
          <stop offset="1" stopColor={body} />
        </linearGradient>
      </defs>
      <ellipse cx="56" cy="68" rx="46" ry="6" fill="#120819" opacity=".68" />
      <g stroke="#211229" strokeWidth="3.2" strokeLinejoin="round">
        {open && (
          <g
            className="gear-chest-rays"
            stroke={spark}
            fill="none"
            strokeWidth="3"
            strokeLinecap="round"
          >
            <path d="M56 4v5 M34 6l5 6 M78 6l-5 6 M14 24l7 6 M98 24l-7 6" />
          </g>
        )}
        {tier === 0 ? (
          <>
            {open ? (
              <path d="M19 26l7-13 11-5h40l10 5 7 13-10 6H30z" fill={face} />
            ) : (
              <path d="M13 37l8-15 12-5 51 1 12 9 4 14-11 6H22z" fill={face} />
            )}
            <path d="M15 39l15 7h57l12-7-3 26-13 6H29l-10-6z" fill={face} />
            <path d="M27 39l7 7v23h-8l-6-5V38z M81 46l9-7h4v24l-10 6h-3z" fill={metal} />
            <path
              d="M37 54q5-2 10 0m19 0 12 1 M36 61q5 2 11 0t12 0 17 0 M37 65q11 2 19 0t19 0"
              stroke="#d38c5a"
              strokeWidth="1.4"
              opacity=".78"
            />
            <path
              d={open ? 'M26 25q12-5 24-5t32 1 M36 12h38' : 'M18 35q15-4 28-1t46 2 M28 26q19-7 49-2'}
              stroke="#ffd59a"
              strokeWidth="1.6"
              opacity=".78"
              fill="none"
            />
            <path
              d="M24 55h1m2 8h1m59-8h1m-2 8h1 M51 45h10"
              stroke={spark}
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path d="M49 43h14v14H49z" fill={metal} />
            <circle cx="56" cy="49" r="2" fill={shade} stroke="none" />
          </>
        ) : tier === 1 ? (
          <>
            {open ? (
              <path d="M20 27l8-15 15-6h26l15 6 8 15-16 5H36z" fill={face} />
            ) : (
              <path d="M11 42l13-15 12-9h40l13 9 12 15-19 7H31z" fill={face} />
            )}
            <path d="M12 42l18 7h52l18-7-11 23-17 7H40l-18-7z" fill={face} />
            <path d="M24 26l9-6 7 27-3 23-8-4-1-17z M88 26l-9-6-7 27 3 23 8-4 1-17z" fill={metal} />
            <path d="M45 42l11-8 11 8v10l-11 10-11-10z" fill={metal} />
            <path
              d={
                open
                  ? 'M27 22l15-12h28l14 12 M33 25l10-10 M69 15l10 10'
                  : 'M17 38l20-15h38l20 15 M31 36l11-9 M70 27l11 9'
              }
              stroke={spark}
              strokeWidth="1.65"
              opacity=".68"
              fill="none"
            />
            <path
              d="M43 63l7 4h12l7-4 M19 47l7 4 M93 47l-7 4"
              fill="none"
              stroke={rim}
              strokeWidth="1.5"
            />
            <path d="M56 38l7 10-7 10-7-10z" fill="#e79aff" stroke="#581b8e" strokeWidth="1.8" />
            <path d="M56 39v9h6l-6 9-6-9z" fill="#a351f2" stroke="none" />
            <path d="M56 39l-6 9h6z" fill="#fff3ff" stroke="none" />
            <circle cx="33" cy="57" r="1.8" fill={spark} stroke="none" />
            <circle cx="79" cy="57" r="1.8" fill={spark} stroke="none" />
          </>
        ) : (
          <>
            {open ? (
              <path d="M14 28l6-16 9 9 10-13 9 9 8-15 8 15 9-9 10 13 9-9 6 16-20 5H34z" fill={face} />
            ) : (
              <path
                d="M9 40l6-19 13 11 9-13 10 7 9-14 10 14 9-7 10 13 13-11 5 19-20 11H29z"
                fill={face}
              />
            )}
            <path d="M8 40l23 8h50l22-8-8 23-15 9H32L17 63z" fill={face} />
            <path d="M11 40l21 8h48l21-8-8 10-12 4H31l-14-4z" fill={metal} />
            <path d="M17 51l13 5 4 15-12-5z M95 51l-13 5-4 15 12-5z" fill={metal} />
            <path
              d={
                open
                  ? 'M23 21l6 4 11-12 8 10 8-14 8 14 8-10 11 12 6-4'
                  : 'M17 28l11 9 10-12 9 7 9-13 9 13 9-7 10 12 11-9'
              }
              fill="none"
              stroke={rim}
              strokeWidth="2"
            />
            <path d="M31 55l5 7 4-6 4 8 4-7 M64 57l4 7 4-8 4 6 5-7" fill={metal} strokeWidth="1.5" />
            <path d="M43 51q0-11 13-11t13 11l-4 6-3 8H50l-3-8z" fill={metal} strokeWidth="2" />
            <path d="M48 49l6 2-3 4-3-1z M64 49l-6 2 3 4 3-1z" fill="#a93266" strokeWidth="1.4" />
            <path d="M54 58l2-3 2 3z M53 62v2m6-2v2" stroke="#532842" strokeWidth="1.5" />
            <path d="M21 55l3 9 M91 55l-3 9" stroke={spark} strokeWidth="1.7" strokeLinecap="round" />
          </>
        )}
        {open && (
          <g strokeWidth="1.5">
            <path d="M23 35q33-7 66 0l-10 8H34z" fill="#2c1431" stroke={rim} />
            <path d="M34 39q21-6 43-2l-5 4H40z" fill={spark} stroke="none" />
            <path d="M55 23l2 5 6 1-5 3 1 6-4-3-5 3 1-6-4-3 6-1z" fill={spark} stroke={rim} />
          </g>
        )}
      </g>
    </svg>
  )
}
