// The Major system: each digit is a consonant SOUND. Vowels and w, h, y are free fillers.
export const MAJOR_CODE: { digit: number; sounds: string; hint: string }[] = [
  { digit: 0, sounds: 's, z, soft c', hint: 'z is the first sound of "zero"' },
  { digit: 1, sounds: 't, d, th', hint: 't has one downstroke' },
  { digit: 2, sounds: 'n', hint: 'n has two downstrokes' },
  { digit: 3, sounds: 'm', hint: 'm has three downstrokes' },
  { digit: 4, sounds: 'r', hint: 'r is the last sound of "four"' },
  { digit: 5, sounds: 'l', hint: 'your left hand, fingers up, thumb out, makes an L of 5 fingers' },
  { digit: 6, sounds: 'j, sh, ch, soft g', hint: 'a mirrored j looks like 6' },
  { digit: 7, sounds: 'k, hard c, hard g, q', hint: 'two 7s can be stacked into a K' },
  { digit: 8, sounds: 'f, v', hint: 'a cursive f has two loops, like 8' },
  { digit: 9, sounds: 'p, b', hint: 'p is a mirrored 9' },
]

// One picturable peg word for every number 00–99. Learn these and any long number
// becomes a short story of objects.
export const PEGS: Record<string, string> = {
  '00': 'sauce', '01': 'suit', '02': 'sun', '03': 'sumo', '04': 'zero', '05': 'seal', '06': 'sushi', '07': 'sock', '08': 'sofa', '09': 'soap',
  '10': 'toes', '11': 'tide', '12': 'tuna', '13': 'dome', '14': 'tire', '15': 'towel', '16': 'dish', '17': 'duck', '18': 'dove', '19': 'tuba',
  '20': 'nose', '21': 'net', '22': 'nun', '23': 'Nemo', '24': 'Nero', '25': 'nail', '26': 'nacho', '27': 'neck', '28': 'knife', '29': 'knob',
  '30': 'moose', '31': 'mat', '32': 'moon', '33': 'mummy', '34': 'mower', '35': 'mole', '36': 'match', '37': 'mug', '38': 'movie', '39': 'mop',
  '40': 'rose', '41': 'rat', '42': 'rain', '43': 'ram', '44': 'rower', '45': 'rail', '46': 'roach', '47': 'rock', '48': 'roof', '49': 'rope',
  '50': 'lace', '51': 'lid', '52': 'lion', '53': 'lime', '54': 'lorry', '55': 'lily', '56': 'leash', '57': 'lake', '58': 'leaf', '59': 'lip',
  '60': 'cheese', '61': 'sheet', '62': 'chain', '63': 'jam', '64': 'chair', '65': 'jail', '66': 'judge', '67': 'jack', '68': 'chef', '69': 'ship',
  '70': 'case', '71': 'cat', '72': 'coin', '73': 'comb', '74': 'car', '75': 'coal', '76': 'cage', '77': 'cake', '78': 'cave', '79': 'cap',
  '80': 'face', '81': 'feet', '82': 'fan', '83': 'foam', '84': 'fire', '85': 'file', '86': 'fish', '87': 'fog', '88': 'fife', '89': 'fob',
  '90': 'bus', '91': 'bat', '92': 'bone', '93': 'bomb', '94': 'bear', '95': 'bell', '96': 'beach', '97': 'book', '98': 'beef', '99': 'baby',
}

const SIMPLE: Record<string, string> = {
  s: '0', z: '0', t: '1', d: '1', n: '2', m: '3', r: '4', l: '5', j: '6', k: '7', q: '7', f: '8', v: '8', p: '9', b: '9',
}

/**
 * Approximate the Major-system number for an English word from its spelling.
 * English spelling is irregular, so this handles the common cases (ch, sh, th, ph,
 * ck, tch, dg, soft c/g, silent kn/wr/mb/gh, doubled letters) and will miss some.
 */
export function encodeWord(input: string): string {
  const w = input.toLowerCase().replace(/[^a-z]/g, '')
  let out = ''
  let i = 0
  let last = ''
  const push = (d: string, letters: string) => {
    if (letters !== last) out += d
    last = letters
  }
  while (i < w.length) {
    const c = w[i]
    const next = w[i + 1] ?? ''
    const tri = w.slice(i, i + 3)
    const bi = w.slice(i, i + 2)
    if (i === 0 && (bi === 'kn' || bi === 'gn')) { i += 1; continue }
    if (i === 0 && bi === 'wr') { i += 1; continue }
    if (i === 0 && bi === 'ps') { i += 1; continue }
    if (tri === 'tch') { push('6', 'ch'); i += 3; continue }
    if (bi === 'dg' && 'eiy'.includes(w[i + 2] ?? 'x')) { push('6', 'j'); i += 3; continue }
    if (bi === 'ch' || bi === 'sh') { push('6', bi); i += 2; continue }
    if (bi === 'th') { push('1', 'th'); i += 2; continue }
    if (bi === 'ph') { push('8', 'f'); i += 2; continue }
    if (bi === 'ck') { push('7', 'k'); i += 2; continue }
    if (bi === 'gh') {
      if (i === 0) push('7', 'g')
      else last = ''
      i += 2
      continue
    }
    if (bi === 'mb' && i + 2 === w.length) { push('3', 'm'); i += 2; continue }
    if (c === 'x') { out += '70'; last = 'x'; i += 1; continue }
    if (c === 'c') {
      if (next && 'eiy'.includes(next)) push('0', 's')
      else push('7', 'k')
      i += 1
      continue
    }
    if (c === 'g') {
      if (next && 'eiy'.includes(next) && !['get', 'gea', 'giv', 'gif', 'gig', 'gil'].includes(w.slice(i, i + 3))) push('6', 'j')
      else push('7', 'g')
      i += 1
      continue
    }
    if (SIMPLE[c]) { push(SIMPLE[c], c); i += 1; continue }
    last = ''
    i += 1
  }
  return out
}
