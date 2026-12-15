import { FACE_ATLAS } from '../data/faces'
import { Face } from './Face'
import type { Person } from '../storage'

/** One realistic face cut from the atlas image. */
export function Photo({ index, size = 160 }: { index: number; size?: number }) {
  const { cols, rows, src } = FACE_ATLAS
  const col = index % cols
  const row = Math.floor(index / cols)
  return (
    <div
      className="photo"
      role="img"
      aria-label="A face to remember"
      style={{
        width: size,
        height: size,
        backgroundImage: `url(${import.meta.env.BASE_URL}${src})`,
        backgroundSize: `${cols * 100}% ${rows * 100}%`,
        backgroundPosition: `${(col / (cols - 1)) * 100}% ${(row / (rows - 1)) * 100}%`,
      }}
    />
  )
}

/** Real photo for new sessions; older saved sessions keep the drawn face they were studied with. */
export function PersonFace({ person, size }: { person: Person; size?: number }) {
  return person.photo !== undefined ? <Photo index={person.photo} size={size} /> : <Face seed={person.seed} size={size} />
}
