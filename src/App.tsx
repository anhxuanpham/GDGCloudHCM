import { useCallback, useEffect, useState } from 'react'
import balanceTelemetryData from './data/balanceTelemetry.json'
import {
  canPlayCard,
  claimTreasure,
  createNewRun,
  endTurnInRun,
  enterMapNode,
  getCardDef,
  pickRewardCard,
  playCardInRun,
  resolveEventChoice,
  restHeal,
  restRemoveCard,
  returnToMap,
  startRunFromTitle,
} from './engine'
import type { BalanceTelemetry, RunState } from './engine/types'
import { BattleArena, type PileViewKind } from './components/BattleArena'
import { CardDraftModal } from './components/CardDraftModal'
import { DeckModal } from './components/DeckModal'
import { EventScreen } from './components/EventScreen'
import { ProgressionMap } from './components/ProgressionMap'
import { RestScreen } from './components/RestScreen'
import { RunEndScreen } from './components/RunEndScreen'
import { TelemetryModal } from './components/TelemetryModal'
import { TitleScreen } from './components/TitleScreen'
import { TopBar } from './components/TopBar'
import { TreasureScreen } from './components/TreasureScreen'

const telemetry: BalanceTelemetry = balanceTelemetryData as BalanceTelemetry

export function App() {
  const [run, setRun] = useState<RunState>(() => createNewRun())
  const [selectedEnemyUid, setSelectedEnemyUid] = useState<string | null>(null)
  const [deckModalPile, setDeckModalPile] = useState<PileViewKind | null>(null)
  const [telemetryOpen, setTelemetryOpen] = useState(false)

  // Keep selectedEnemyUid synced to a living enemy during combat
  const combat = run.combat
  const activeTargetUid = (() => {
    if (!combat) return null
    const living = combat.enemies.filter((e) => e.hp > 0)
    if (living.length === 0) return null
    if (selectedEnemyUid && living.some((e) => e.uid === selectedEnemyUid)) {
      return selectedEnemyUid
    }
    return living[0].uid
  })()

  const handleStartRun = useCallback((seed: number) => {
    setSelectedEnemyUid(null)
    setDeckModalPile(null)
    setRun((prev) => startRunFromTitle(prev, seed))
  }, [])

  const handleRestartRun = useCallback(() => {
    setSelectedEnemyUid(null)
    setDeckModalPile(null)
    setRun(createNewRun())
  }, [])

  const handleSelectNode = useCallback((nodeId: string) => {
    setSelectedEnemyUid(null)
    setRun((prev) => enterMapNode(prev, nodeId))
  }, [])

  const handlePlayCard = useCallback(
    (cardUid: string, targetEnemyUid?: string) => {
      setRun((prev) => playCardInRun(prev, cardUid, targetEnemyUid))
    },
    [],
  )

  const handleEndTurn = useCallback(() => {
    setRun((prev) => endTurnInRun(prev))
  }, [])

  const handlePickRewardCard = useCallback((cardId: string | null) => {
    setRun((prev) => pickRewardCard(prev, cardId))
  }, [])

  const handleClaimTreasure = useCallback(() => {
    setRun((prev) => claimTreasure(prev))
  }, [])

  const handleRestHeal = useCallback(() => {
    setRun((prev) => restHeal(prev))
  }, [])

  const handleRestRemoveCard = useCallback((cardUid: string) => {
    setRun((prev) => restRemoveCard(prev, cardUid))
  }, [])

  const handleResolveEvent = useCallback((choiceId: string) => {
    setRun((prev) => resolveEventChoice(prev, choiceId))
  }, [])

  const handleReturnToMap = useCallback(() => {
    setRun((prev) => returnToMap(prev))
  }, [])

  // Keyboard shortcuts: Esc closes modals, E ends turn, 1-9 plays card in combat
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return
      }

      if (e.key === 'Escape') {
        if (deckModalPile !== null) {
          setDeckModalPile(null)
          return
        }
        if (telemetryOpen) {
          setTelemetryOpen(false)
          return
        }
      }

      // Don't fire combat hotkeys while modals are open
      if (deckModalPile !== null || telemetryOpen) return
      if (run.screen !== 'combat' || !run.combat || run.combat.phase !== 'player_turn') {
        return
      }

      if (e.key === 'e' || e.key === 'E') {
        e.preventDefault()
        handleEndTurn()
        return
      }

      if (e.key >= '1' && e.key <= '9') {
        const idx = Number.parseInt(e.key, 10) - 1
        const cardInst = run.combat.hand[idx]
        if (!cardInst) return
        const def = getCardDef(cardInst.defId)
        const targetUid =
          def.target === 'enemy' ? (activeTargetUid ?? undefined) : undefined
        if (canPlayCard(run.combat, cardInst.uid, targetUid)) {
          e.preventDefault()
          handlePlayCard(cardInst.uid, targetUid)
        }
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [
    activeTargetUid,
    deckModalPile,
    handleEndTurn,
    handlePlayCard,
    run.combat,
    run.screen,
    telemetryOpen,
  ])

  return (
    <div className="min-h-screen w-full flex flex-col bg-[#0e1116] text-[#eef2f6]">
      {run.screen !== 'title' && (
        <TopBar
          run={run}
          onOpenDeck={() => setDeckModalPile('deck')}
          onOpenTelemetry={() => setTelemetryOpen(true)}
          onRestartRun={handleRestartRun}
        />
      )}

      {run.screen === 'title' && (
        <TitleScreen
          initialSeed={run.seed}
          telemetry={telemetry}
          onStartRun={handleStartRun}
          onOpenTelemetry={() => setTelemetryOpen(true)}
        />
      )}

      {run.screen === 'map' && (
        <ProgressionMap
          map={run.map}
          floor={run.floor}
          onSelectNode={handleSelectNode}
        />
      )}

      {run.screen === 'combat' && run.combat && (
        <BattleArena
          combat={run.combat}
          selectedEnemyUid={activeTargetUid}
          onSelectEnemy={setSelectedEnemyUid}
          onPlayCard={handlePlayCard}
          onEndTurn={handleEndTurn}
          onOpenPile={(pile) => setDeckModalPile(pile)}
        />
      )}

      {run.screen === 'reward' && (
        <CardDraftModal
          rewardCards={run.rewardCards}
          rewardGold={run.rewardGold}
          rewardRelic={run.rewardRelic}
          onPickCard={handlePickRewardCard}
        />
      )}

      {run.screen === 'rest' && (
        <RestScreen
          run={run}
          onHeal={handleRestHeal}
          onRemoveCard={handleRestRemoveCard}
        />
      )}

      {run.screen === 'event' && run.activeEvent && (
        <EventScreen
          event={run.activeEvent}
          resultText={run.eventResultText}
          onChoose={handleResolveEvent}
          onContinue={handleReturnToMap}
        />
      )}

      {run.screen === 'treasure' && (
        <TreasureScreen
          relic={run.rewardRelic}
          gold={run.rewardGold}
          onClaim={handleClaimTreasure}
        />
      )}

      {(run.screen === 'victory' || run.screen === 'defeat') && (
        <RunEndScreen
          run={run}
          victory={run.screen === 'victory'}
          onNewRun={handleRestartRun}
        />
      )}

      {deckModalPile !== null && (
        <DeckModal
          deck={run.deck}
          combat={run.combat}
          initialPile={deckModalPile}
          onClose={() => setDeckModalPile(null)}
        />
      )}

      {telemetryOpen && (
        <TelemetryModal
          telemetry={telemetry}
          onClose={() => setTelemetryOpen(false)}
        />
      )}
    </div>
  )
}

export default App
