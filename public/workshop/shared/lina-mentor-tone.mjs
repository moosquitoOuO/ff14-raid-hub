// Presentation-only mentor voice. The current lesson is still controlled by
// each trainer: this helper never parses, substitutes, or grades its wording.
export const mentorName = '霜璃娜';

const intros = Object.freeze([
  '一起看看這一步。',
  '先確認這個重點。',
  '這一步，我陪你。',
  '好，來看下一步。',
  '不用慌，先看清楚。',
  '準備好再出發。'
]);

// The trainer alone determines whether a run or step really passed. These
// captions cannot infer an outcome from an error message or truthy flag.
const failCaptions = Object.freeze([
  '沒關係，再試一次。',
  '先看看失誤在哪。',
  '一起找出原因吧。',
  '別灰心，再確認一下。'
]);
const passCaptions = Object.freeze([
  '很棒，順利通過！',
  '做得很好，很穩喔！',
  '漂亮，這次做到了！'
]);

function indexFor(key, count) {
  if (Number.isSafeInteger(key)) return ((key % count) + count) % count;
  if (typeof key !== 'string') return 0;
  // A stable hash for trainer decision keys, not their display text or state.
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) hash = Math.imul(hash ^ key.charCodeAt(i), 16777619);
  return (hash >>> 0) % count;
}

// Render as a separate paused-lesson caption; don't prepend/replace mechanic
// instructions, or show this in challenge mode.
export function mentorIntro(key = 0) {
  return intros[indexFor(key, intros.length)];
}

// Optional presentation payload: callers may pass exact existing text and
// display it with textContent. No HTML, markup, interpolation, or substitutions.
export function mentorMessage(text, key = 0) {
  if (typeof text !== 'string') throw new TypeError('Expected existing lesson text');
  return Object.freeze({ name: mentorName, intro: mentorIntro(key), text });
}

// Only an explicitly validated canonical pass/fail may select a result pose.
// Unknown, running, paused, practice/retry states stay silent. The caller
// retains the real reason/status in its existing element.
export function mentorOutcome(outcome, key = 0) {
  const pool = outcome === 'fail' ? failCaptions : outcome === 'pass' ? passCaptions : null;
  return pool ? pool[indexFor(key, pool.length)] : '';
}
