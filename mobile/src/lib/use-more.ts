import { useState } from 'react';

const STEP = 50;

/** Shows a long list in parts: hundreds of rows drawn at once make a phone slow to respond. */
export function useMore<T>(items: T[]) {
  const [limit, setLimit] = useState(STEP);
  return {
    visible: items.slice(0, limit),
    hidden: Math.max(0, items.length - limit),
    showMore: () => setLimit(limit + STEP),
  };
}
