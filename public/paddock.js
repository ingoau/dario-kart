// The jokes are cosmetic. Shuffling the signs never moves a pickup or changes AI pace.
const pick = (list) => list[Math.floor(Math.random() * list.length)]

function shuffled(list) {
  const copy = [...list]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

export function paddock() {
  return {
    drivers: shuffled(['Claude', 'Opus', 'Sonnet', 'Haiku', pick(['Clawd', 'Token Max', 'Prompt Pilot'])]),
    signs: shuffled([
      ['DARIO AMODEI', pick(['CHIEF DRIFT OFFICER', 'PIT LANE PHILOSOPHER', 'DIRECTOR OF DONUTS'])],
      ['ANTHROPIC', pick(['ADVANCED KART RESEARCH', 'TIRE ALIGNMENT TEAM', 'COMPUTE & COMMUTE'])],
      ['CLAUDE', pick(['EXTENDED DRIFTING', 'NOW WITH TURBO MODE'])],
      ['DARIO AMODEI', pick(['SCHOOL OF STEERING', 'INSTITUTE OF SPEED'])],
      ['ANTHROPIC', pick(['BANANA SAFETY LAB', 'CONSTITUTIONAL RACING'])],
      ['OPUS', pick(['MAXIMUM HORSEPOWER', 'ONE MILLION TOKENS PER LAP'])],
    ]),
    note: pick([
      'Dario Amodei is still working on tire alignment.',
      'Anthropic’s safety team would like a word about those bananas.',
      'Claude used its entire context window to remember that last turn.',
      'Dario Amodei just unlocked extended drifting.',
      'Anthropic’s latest benchmark measures coins per second.',
    ]),
  }
}
