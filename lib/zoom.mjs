// What a flame graph shows after a pick: the picked bar over the whole width, with those it stands on and those on it.

/**
 * @param {{ left: number, width: number, row: number }[]} bars in percent of the whole graph
 * @param {{ left: number, width: number, row: number }} picked
 * @returns {({ left: number, width: number } | null)[]} where each bar is now, and null for one that is not shown
 */
export function zoomed(bars, picked) {
  const slack = 0.001;
  const end = picked.left + picked.width;
  return bars.map(({ left, width, row }) => {
    if (row < picked.row) {
      const under = left <= picked.left + slack && left + width >= end - slack;
      return under ? { left: 0, width: 100 } : null;
    }
    if (left < picked.left - slack || left + width > end + slack) return null;
    return { left: (100 * (left - picked.left)) / picked.width, width: (100 * width) / picked.width };
  });
}
