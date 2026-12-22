import { useId, useRef, type ReactNode } from 'react'
import { useModalFocus } from './useModalFocus'
import {
  ArrowRight,
  ChartNoAxesColumn,
  Clock3,
  Crosshair,
  Droplet,
  Flame,
  House,
  RotateCcw,
  Skull,
  Swords,
  Trophy,
} from 'lucide-react'
import type { RunStats } from '../engine/RunStats'
import { formatStatPercent } from '../data/statFormat'
import { Currency } from './phase5Ui'
import { AudioResumePrompt } from './AudioResumePrompt'
import './runSummary.css'

type RunSummaryStats = Pick<
  RunStats,
  'seconds' | 'total' | 'sources' | 'blood' | 'best' | 'kills' | 'maxDps' | 'minis' | 'bosses'
>
export type SummaryCategory = 'weapon' | 'skill' | 'evolution' | 'other'

type RunSummaryProps = {
  stats: RunSummaryStats
  won: boolean
  title?: string
  gold?: number
  gems?: number
  shards?: number
  categories?: ReadonlyMap<string, SummaryCategory>
  children?: ReactNode
  onContinue?: () => void
  onRetry: () => void
  onMenu: () => void
  pendingCommit?: boolean
  commitBusy?: boolean
  onCommitRetry?: () => void
  onDiscard?: () => void
}

const huInteger = new Intl.NumberFormat('hu-HU', { maximumFractionDigits: 0 })
const huPrecise = new Intl.NumberFormat('hu-HU', { maximumFractionDigits: 2 })
const categoryName: Record<SummaryCategory, string> = {
  weapon: 'Fegyver',
  skill: 'Képesség',
  evolution: 'Evolúció',
  other: 'Egyéb',
}
const sane = (n: number) => (Number.isFinite(n) ? Math.max(0, n) : 0)

function duration(value: number) {
  const seconds = Math.floor(sane(value))
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
}

function Metric({ label, value, icon }: { label: string; value: string; icon: ReactNode }) {
  return (
    <div className="run-summary-metric">
      <dt>
        {icon}
        {label}
      </dt>
      <dd>{value}</dd>
    </div>
  )
}

export function RunSummaryModal({
  stats,
  won,
  title,
  gold = 0,
  gems = 0,
  shards = 0,
  categories,
  children,
  onContinue,
  onRetry,
  onMenu,
  pendingCommit = false,
  commitBusy = false,
  onCommitRetry,
  onDiscard,
}: RunSummaryProps) {
  const titleId = useId(),
    detailId = useId()
  const modal = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const sources = [...stats.sources]
    .filter(([name, value]) => name.trim() && sane(value) > 0)
    .sort(([nameA, amountA], [nameB, amountB]) => amountB - amountA || nameA.localeCompare(nameB, 'hu'))
  const damage = Math.max(
    sane(stats.total),
    sources.reduce((sum, [, value]) => sum + value, 0),
  )
  const seconds = sane(stats.seconds)
  const average = seconds > 0 ? damage / seconds : 0

  useModalFocus(modal, heading)

  return (
    <div
      ref={modal}
      className={'run-summary' + (won ? ' run-summary-won' : '')}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div className="run-summary-header">
        <span className="run-summary-mark" aria-hidden="true">
          {won ? <Trophy /> : <Skull />}
        </span>
        <div>
          <p>Boncolási jelentés</p>
          <h2 id={titleId} ref={heading} tabIndex={-1}>
            {title ?? (won ? 'Győzelem!' : 'Vége a futamnak')}
          </h2>
        </div>
      </div>
      <div
        className="run-summary-body"
        tabIndex={0}
        role="region"
        aria-label="Futameredmények és sebzésbontás"
      >
        <AudioResumePrompt />
        {pendingCommit && (
          <p className="run-summary-pending" role="status">
            {commitBusy
              ? 'A jutalom mentése folyamatban…'
              : won
                ? 'Győztél, de a jutalom még nincs mentve.'
                : 'A futam véget ért, de a jutalom még nincs mentve.'}{' '}
            Csak a már jóváírt jutalmak szerepelnek az összesítésben.
          </p>
        )}
        <div className="run-summary-results">
          <dl className="run-summary-metrics">
            <Metric icon={<Clock3 />} label="Játékidő" value={duration(seconds)} />
            <Metric icon={<Swords />} label="Összsebzés" value={huPrecise.format(damage)} />
            <Metric
              icon={<ChartNoAxesColumn />}
              label="Átlagsebzés / mp"
              value={huPrecise.format(average)}
            />
            <Metric
              icon={<Crosshair />}
              label="Csúcssebzés / mp"
              value={huPrecise.format(sane(stats.maxDps))}
            />
            <Metric
              icon={<Skull />}
              label="Legyőzött ellenfél összesen"
              value={huInteger.format(sane(stats.kills))}
            />
            <Metric
              icon={<Trophy />}
              label="Legyőzött főellenfelek"
              value={huInteger.format(sane(stats.bosses))}
            />
            <Metric
              icon={<Skull />}
              label="Legyőzött kisfőellenfelek"
              value={huInteger.format(sane(stats.minis))}
            />
            <Metric
              icon={<Flame />}
              label="Legjobb vér-kombó"
              value={huInteger.format(sane(stats.best)) + '×'}
            />
            <Metric
              icon={<Droplet />}
              label="Kifolyt vér"
              value={huPrecise.format(sane(stats.blood)) + ' l'}
            />
          </dl>
          <div className="run-summary-loot" aria-label="Futamban szerzett valuták">
            <Currency type="gold" amount={sane(gold)} />
            <Currency type="gems" amount={sane(gems)} />
            <Currency type="shards" amount={sane(shards)} />
          </div>
        </div>
        <section className="run-summary-details" aria-labelledby={detailId}>
          <h3 id={detailId}>Sebzés forrásonként</h3>
          {!sources.length ? (
            <p>A futam során nem okoztál sebzést.</p>
          ) : (
            <ol>
              {sources.map(([label, amount]) => {
                const percent = damage > 0 ? Math.min(100, (amount / damage) * 100) : 0
                const kind = categories?.get(label) ?? 'other'
                return (
                  <li key={label} data-category={kind}>
                    <div className="run-summary-source">
                      <div>
                        <strong>{label}</strong>
                        <small>{categoryName[kind]}</small>
                      </div>
                      <span>
                        {huPrecise.format(amount)} <b>{formatStatPercent(percent)}</b>
                      </span>
                    </div>
                    <div className="run-summary-track" aria-hidden="true">
                      <span style={{ width: percent + '%' }} />
                    </div>
                  </li>
                )
              })}
            </ol>
          )}
        </section>
        {children && <div className="run-summary-extra">{children}</div>}
      </div>
      <div className="run-summary-actions">
        {pendingCommit ? (
          <>
            <button type="button" className="run-summary-menu" disabled={commitBusy} onClick={onDiscard}>
              Jutalom elvetése és kilépés
            </button>
            <button type="button" className="run-summary-menu" disabled>
              <RotateCcw aria-hidden="true" /> Újra
            </button>
            <button
              type="button"
              className="run-summary-retry"
              disabled={commitBusy}
              onClick={onCommitRetry}
            >
              Mentés újrapróbálása
            </button>
          </>
        ) : (
          <>
            <button type="button" className="run-summary-menu" onClick={onMenu}>
              <House aria-hidden="true" /> Főmenü
            </button>
            <button
              type="button"
              className={onContinue ? 'run-summary-menu' : 'run-summary-retry'}
              onClick={onRetry}
            >
              <RotateCcw aria-hidden="true" /> Újra
            </button>
          </>
        )}
        {onContinue && (
          <button
            type="button"
            className="run-summary-retry"
            disabled={pendingCommit}
            onClick={onContinue}
          >
            Következő szint <ArrowRight aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  )
}
