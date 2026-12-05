import { ArrowRight, Terminal } from 'lucide-react'
import type { RunEvent } from '../engine/types'

interface EventScreenProps {
  event: RunEvent
  resultText: string | null
  onChoose: (choiceId: string) => void
  onContinue: () => void
}

export function EventScreen({
  event,
  resultText,
  onChoose,
  onContinue,
}: EventScreenProps) {
  return (
    <div className="min-h-[calc(100vh-56px)] w-full flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-2xl chassis-panel rounded-md p-6 sm:p-8 flex flex-col gap-6">
        {/* Terminal Header */}
        <div className="flex items-center gap-3 border-b border-white/8 pb-4">
          <div className="w-10 h-10 rounded bg-[#2dd4bf]/15 border border-[#2dd4bf]/40 flex items-center justify-center text-[#2dd4bf]">
            <Terminal className="w-5 h-5" />
          </div>
          <div>
            <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#2dd4bf]">
              ENCRYPTED SUBNET // INTERACTIVE TERMINAL
            </div>
            <h2 className="font-display text-2xl font-bold text-[#eef2f6] m-0">
              {event.title}
            </h2>
          </div>
        </div>

        {/* Flavor Copy */}
        <div className="chassis-inset rounded p-4 text-sm leading-relaxed text-[#cbd5e1]">
          {event.description}
        </div>

        {/* Choices or Resolved Output */}
        {!resultText ? (
          <div className="flex flex-col gap-3">
            {event.choices.map((choice, idx) => (
              <button
                key={choice.id}
                id={`event-choice-${choice.id}`}
                data-testid={`event-choice-${choice.id}`}
                type="button"
                onClick={() => onChoose(choice.id)}
                className="btn-tactile text-left rounded-md p-4 bg-[#12171f] hover:bg-[#1a222d] border border-white/10 hover:border-[#2dd4bf]/55 flex items-center justify-between gap-4 cursor-pointer"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-[#2dd4bf]">
                      [0{idx + 1}]
                    </span>
                    <span className="font-display font-semibold text-sm text-[#eef2f6]">
                      {choice.label}
                    </span>
                  </div>
                  <p className="text-xs text-[#9aa5b4] m-0 pl-8">
                    {choice.description}
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-[#647182] shrink-0" />
              </button>
            ))}
          </div>
        ) : (
          <div className="space-y-5">
            <div className="rounded-md p-4 bg-[#131d1b] border border-[#2dd4bf]/40 font-mono text-xs leading-relaxed text-[#eef2f6]">
              <div className="text-[10px] uppercase tracking-wider text-[#2dd4bf] mb-1.5">
                &gt; EXECUTION OUTPUT
              </div>
              {resultText}
            </div>

            <div className="flex justify-end">
              <button
                id="event-continue-btn"
                data-testid="event-continue-btn"
                type="button"
                onClick={onContinue}
                className="btn-tactile h-11 px-6 rounded bg-[#2dd4bf] hover:bg-[#5eead4] text-[#0e1116] font-display font-bold text-sm tracking-wide uppercase inline-flex items-center gap-2 cursor-pointer"
              >
                <span>Return to Sector Map</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
