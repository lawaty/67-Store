export type LabelRowItem = {
  readonly index: number
  readonly center: number
  readonly width: number
}

/**
 * Places labels on the lowest row where they do not horizontally overlap
 * the previous label on that row. Items are visited left to right; a label
 * is pushed to a new row when its left edge is less than `gap` px to the
 * right of the last label already on that row. Returns a row index for
 * every original item index.
 */
export function assignLabelRows(items: readonly LabelRowItem[], gap: number): number[] {
  const rows: number[] = []
  const rowRightEdge: number[] = []
  const sorted = [...items].sort((a, b) => a.center - b.center)

  for (const item of sorted) {
    let row = 0
    while (true) {
      const rightEdge = rowRightEdge[row]
      if (rightEdge === undefined || item.center - item.width / 2 >= rightEdge + gap) break
      row += 1
    }
    rowRightEdge[row] = item.center + item.width / 2
    rows[item.index] = row
  }

  return rows
}
