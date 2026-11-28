import { Icon } from '../components/Icon'
import { TopBar } from '../components/TopBar'
import { go } from '../lib/nav'

type Way = { to: string; tone: string; image: string; alt: string; name: string; line: string; action: string }

const WAYS: Way[] = [
  {
    to: '/map',
    tone: 'tunnel-map',
    image: '/mo/mo-carte.webp',
    alt: 'Mo reading a treasure map',
    name: 'Treasure map',
    line: 'Pick up to 3 songs you love and say what matters to you. Mo follows the map.',
    action: 'Follow the map',
  },
  {
    to: '/spyglass',
    tone: 'tunnel-spyglass',
    image: '/mo/mo-longue-vue.webp',
    alt: 'Mo looking far through a brass spyglass',
    name: 'Spyglass',
    line: 'Connect your Deezer account. Mo looks through your favourite songs, finds the 3 most alike, and digs from there.',
    action: 'Look through it',
  },
]

export function Crossroads() {
  return (
    <main className="crossroads">
      <TopBar back="/" />
      <h1 className="crossroads-title">Where should Mo dig?</h1>
      <div className="tunnels">
        {WAYS.map((w) => (
          <a
            key={w.to}
            className={`tunnel ${w.tone}`}
            href={w.to}
            onClick={(e) => {
              e.preventDefault()
              go(w.to)
            }}
          >
            <span className="tunnel-mouth">
              <img src={w.image} alt={w.alt} width={1024} height={1024} />
            </span>
            <span className="tunnel-name">{w.name}</span>
            <span className="tunnel-line">{w.line}</span>
            <span className="tunnel-go">
              {w.action}
              <Icon name="next" size={20} />
            </span>
          </a>
        ))}
      </div>
    </main>
  )
}
