const MAX_STEPS = 10000;

export function readItinerary(input, tree) {
  if (input === undefined || input === null) return [];
  if (!Array.isArray(input)) throw new Error('Reading itinerary must be a list of pages');
  if (input.length > MAX_STEPS) throw new Error('Reading itinerary is too long');
  return input.map(path => tree.get(path).path);
}

// The cataloguer supplies the pages to approve in a specific order. Only
// successfully opened visits advance that sequence: a failed or superseded
// attempt never opened its page, so it neither counts as a switch nor splits
// the run of pages that were actually opened.
export function openedSequence(transitions) {
  const rows = [];
  for (const transition of transitions) {
    if (typeof transition.to !== 'string') continue;
    rows.push({
      from: typeof transition.from === 'string' ? transition.from : null,
      to: transition.to,
      mode: transition.mode,
    });
  }
  return rows;
}

function matchesAt(sequence, itinerary, start) {
  for (let index = 0; index < itinerary.length; index++) {
    if (sequence[start + index]?.to !== itinerary[index]) return false;
  }
  return true;
}

// A page merely opened at some point is not an ordered read. The itinerary must
// appear as one window of consecutive real openings; revisiting a page requires
// an actual second opening inside that window.
export function traceItinerary(itinerary, transitions) {
  const sequence = openedSequence(transitions);
  if (!itinerary.length) {
    return { paths: [], complete: true, start: -1, steps: [], opens: sequence.length };
  }
  for (let start = 0; start + itinerary.length <= sequence.length; start++) {
    if (!matchesAt(sequence, itinerary, start)) continue;
    return {
      paths: [...itinerary],
      complete: true,
      start,
      steps: sequence.slice(start, start + itinerary.length),
      opens: sequence.length,
    };
  }
  return {
    paths: [...itinerary],
    complete: false,
    start: -1,
    steps: [],
    opens: sequence.length,
  };
}
