// Concrete, picturable nouns: the raw material for linking and palace drills.
export const CONCRETE_WORDS = [
  'anchor', 'apple', 'astronaut', 'axe', 'balloon', 'banana', 'barrel', 'basket', 'bathtub', 'beehive',
  'bicycle', 'blanket', 'bottle', 'bowling ball', 'bucket', 'butterfly', 'cactus', 'camel', 'candle', 'cannon',
  'carrot', 'castle', 'chainsaw', 'chandelier', 'cherry', 'chicken', 'clock', 'cloud', 'clown', 'coconut',
  'compass', 'cowboy', 'crab', 'crayon', 'crown', 'cupcake', 'diamond', 'dinosaur', 'dolphin', 'donut',
  'dragon', 'drum', 'eagle', 'elephant', 'envelope', 'feather', 'fire truck', 'flamingo', 'football', 'fork',
  'frog', 'ghost', 'giraffe', 'glove', 'goat', 'gorilla', 'guitar', 'hammer', 'harp', 'helicopter',
  'hippo', 'honey', 'horse', 'hot dog', 'iceberg', 'igloo', 'jellyfish', 'kangaroo', 'kettle', 'kite',
  'ladder', 'lamp', 'lemon', 'lighthouse', 'lobster', 'magnet', 'map', 'mermaid', 'microphone', 'mirror',
  'monkey', 'mushroom', 'necklace', 'octopus', 'onion', 'owl', 'paintbrush', 'panda', 'parachute', 'parrot',
  'peanut', 'penguin', 'piano', 'pickle', 'pillow', 'pineapple', 'pirate', 'pizza', 'popcorn', 'pumpkin',
  'rabbit', 'rainbow', 'robot', 'rocket', 'saddle', 'sandwich', 'saxophone', 'scarecrow', 'scissors', 'shark',
  'skateboard', 'skeleton', 'snail', 'snowman', 'spider', 'sponge', 'squirrel', 'stapler', 'submarine', 'suitcase',
  'sunflower', 'surfboard', 'sword', 'telescope', 'tiger', 'toaster', 'tomato', 'toothbrush', 'tornado', 'tractor',
  'trumpet', 'turtle', 'umbrella', 'unicorn', 'vacuum', 'violin', 'volcano', 'waffle', 'walrus', 'watermelon',
  'whale', 'wheelbarrow', 'wizard', 'yo-yo', 'zebra', 'zipper',
]

// Abstract words: harder, because you have to invent a picture for them.
export const ABSTRACT_WORDS = [
  'justice', 'freedom', 'patience', 'history', 'energy', 'promise', 'theory', 'balance', 'courage', 'economy',
  'honesty', 'growth', 'memory', 'silence', 'victory', 'danger', 'comfort', 'mystery', 'gravity', 'success',
  'loyalty', 'chaos', 'wisdom', 'friendship', 'credit', 'option', 'policy', 'value', 'debate', 'logic',
  'ambition', 'humor', 'privacy', 'reform', 'risk', 'season', 'strategy', 'tension', 'tradition', 'wealth',
]

export function sample<T>(arr: readonly T[], n: number): T[] {
  const copy = [...arr]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy.slice(0, n)
}

export function shuffle<T>(arr: readonly T[]): T[] {
  return sample(arr, arr.length)
}

export function normalize(s: string): string {
  return s.toLowerCase().trim().replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ')
}

// Forgiving match: exact, or a plural/singular slip, or one typo on longer words.
export function looseMatch(answer: string, target: string): boolean {
  const a = normalize(answer)
  const t = normalize(target)
  if (!a) return false
  if (a === t) return true
  if (a.replace(/s$/, '') === t.replace(/s$/, '')) return true
  if (t.length >= 5 && editDistance(a, t) <= 1) return true
  return false
}

function editDistance(a: string, b: string): number {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) dp[0][j] = j
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
  return dp[a.length][b.length]
}
