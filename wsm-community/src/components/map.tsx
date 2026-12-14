import { MAP } from '../data/map'

type Props = {
  interactive?: boolean
  labels?: boolean
  id?: string
  title?: string
}

// แผนที่ SVG จากข้อมูลจริง (ขอบเขตตำบล GISTDA/DOPA + ถนน/แหล่งน้ำ OSM)
export const WsmMap = ({ interactive = false, labels = true, id = 'wsm-map', title = 'แผนที่อำเภอวังสามหมอ 6 ตำบล' }: Props) => (
  <svg
    id={id}
    class={'wsm-map' + (interactive ? ' interactive' : '')}
    viewBox={MAP.viewBox}
    role="img"
    aria-label={title}
    xmlns="http://www.w3.org/2000/svg"
  >
    <title>{title}</title>
    <path class="m-water" d={MAP.water} />
    <path class="m-river" d={MAP.rivers} />
    <path class="m-road-minor" d={MAP.roadsMinor} />
    {MAP.tambons.map((t) => (
      <path
        class="m-tambon"
        d={t.d}
        data-code={t.code}
        data-th={t.th}
        data-en={t.en}
        {...(interactive ? { role: 'button', tabindex: 0, 'aria-label': 'ตำบล' + t.th } : {})}
      />
    ))}
    <path class="m-road-major" d={MAP.roadsMajor} />
    <path class="m-outline" d={MAP.outline} pathLength={1} />
    {labels &&
      MAP.tambons.map((t) => (
        <g>
          <text class="m-label" x={t.c[0]} y={t.c[1]}>{'ต.' + t.th}</text>
          <text class="m-label-en" x={t.c[0]} y={t.c[1] + 17}>{t.en}</text>
        </g>
      ))}
    <circle class="m-town-ring" cx={MAP.town[0]} cy={MAP.town[1] + 40} r="9" />
    <circle class="m-town" cx={MAP.town[0]} cy={MAP.town[1] + 40} r="5" />
  </svg>
)

export const MapCredit = () => (
  <div class="map-cap">
    <span>ขอบเขตตำบล: GISTDA / DOPA (ข้อมูล พ.ศ. 2556)</span>
    <span>ถนน/แหล่งน้ำ: © OpenStreetMap contributors · ODbL 1.0</span>
  </div>
)
