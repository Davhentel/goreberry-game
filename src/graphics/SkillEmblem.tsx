import { skillEmblems, talentEmblems, type EmblemArt } from './emblemData'

function Emblem({ art, kind, id }: { art: EmblemArt; kind: 'skill' | 'talent'; id: number }) {
  const [light, shade, silhouette, detail] = art
  return (
    <svg viewBox="0 0 72 72" fill="none" aria-hidden="true" className={kind + '-emblem'}
      {...(kind === 'skill' ? { 'data-skill': id } : { 'data-talent': id })}>
      <path d="M36 2 60 12 70 36 60 60 36 70 12 60 2 36 12 12Z" fill="#23182e" stroke={shade} strokeWidth="2.2" />
      <path d="M36 6 57 15 66 36 57 57 36 66 15 57 6 36 15 15Z" stroke={shade} opacity=".55" />
      <path d={silhouette} fill={shade} stroke="#190e1c" strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" />
      <path d={silhouette} fill={shade} stroke={light} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <path d={detail} stroke="#190e1c" strokeWidth="4.3" strokeLinejoin="round" strokeLinecap="round" />
      <path d={detail} stroke={light} strokeWidth="2.3" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  )
}
export function SkillEmblem({ id }: { id: number }) {
  const art = skillEmblems[id]
  return art ? <Emblem art={art} kind="skill" id={id} /> : null
}
export function TalentEmblem({ id }: { id: number }) {
  const art = talentEmblems[id]
  return art ? <Emblem art={art} kind="talent" id={id + 1} /> : null
}
