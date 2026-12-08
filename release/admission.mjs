import { SessionEvidence } from '../evidence/receipts.mjs';
import { readItinerary, traceItinerary } from './itinerary.mjs';
import { releaseLimits } from './selection.mjs';

function issue(code, subject, actual, expected) {
  return { code, subject, actual, expected };
}

export function examineEdition(manifest, draft, materials) {
  const limits = releaseLimits(draft.limits);
  const allocation = manifest.allocation(draft.paths);
  const evidence = new SessionEvidence(manifest, materials);
  // The cataloguer supplies an ordered itinerary of pages belonging to the
  // same pending-release directory. It travels with this edition only when
  // that exact sequence was actually walked.
  const itinerary = readItinerary(draft.itinerary, manifest.tree);
  const published = new Set(allocation.routes.map(route => route.path));
  const outside = [...new Set(itinerary.filter(path => !published.has(path)))];
  const journey = traceItinerary(itinerary, evidence.visits.transitions);
  const issues = [];
  const pages = [];
  if (!allocation.routes.length) {
    issues.push(issue('empty-edition', 'edition', 0, 1));
  }
  const gaps = new Set();
  for (const route of allocation.routes) {
    const page = evidence.page(route.path);
    if (!page.visit) {
      issues.push(issue('unread-page', route.path, 0, 1));
    }
    for (const missing of page.missing) {
      if (gaps.has(missing.id)) continue;
      gaps.add(missing.id);
      issues.push(issue('unconfirmed-module', missing.id, missing.state, 'confirmed'));
    }
    pages.push({
      path: route.path,
      title: route.title,
      entry: route.entry,
      count: page.visit?.count ?? 0,
      dependencies: page.confirmed.length + page.missing.length,
      confirmed: page.confirmed.length,
      bytes: page.bytes,
    });
  }
  if (allocation.bytes > limits.bytes) {
    issues.push(issue('byte-budget', 'edition', allocation.bytes, limits.bytes));
  }
  if (allocation.rows.length > limits.files) {
    issues.push(issue('module-budget', 'edition', allocation.rows.length, limits.files));
  }
  // A page outside the directory cannot ride along on another directory's
  // itinerary.
  for (const path of outside) {
    issues.push(issue('itinerary-outside-edition', path, 'outside', 'selected'));
  }
  // Pages merely opened at some point do not prove an ordered read: the
  // itinerary must appear as one unbroken run of actual consecutive page
  // changes. A page opened mid-way but left out of the itinerary breaks it.
  if (itinerary.length && !journey.complete) {
    issues.push(issue('unconfirmed-itinerary', 'journey', journey, itinerary));
  }
  return {
    build: manifest.build,
    admitted: issues.length === 0,
    limits,
    issues,
    pages,
    journey,
    itinerary: outside.length ? [] : [...itinerary],
    assets: allocation.rows,
    bytes: allocation.bytes,
    sharedBytes: allocation.sharedBytes,
    evidence: evidence.totals(),
  };
}

export function explainIssue(row) {
  switch (row.code) {
    case 'empty-edition':
      return 'Choose at least one archive page.';
    case 'unread-page':
      return 'Open ' + row.subject + ' in this reading session.';
    case 'unconfirmed-module':
      return row.subject + ' lacks paired delivery evidence (' + row.actual + ').';
    case 'itinerary-outside-edition':
      return 'Itinerary page ' + row.subject + ' is not part of this edition.';
    case 'unconfirmed-itinerary':
      return 'Switch through ' + row.expected.join(' → ') +
        ' in order without opening other pages.';
    case 'byte-budget':
      return 'Edition requires ' + row.actual + ' bytes, allowance ' + row.expected + '.';
    case 'module-budget':
      return 'Edition contains ' + row.actual + ' modules, allowance ' + row.expected + '.';
    default:
      throw new Error('Unknown release decision ' + row.code);
  }
}
