// Long stage lists are shown in pages of PAGE_SIZE. Pages and stage numbers start at 1.

export const PAGE_SIZE = 20

/** How many pages `count` stages fill: 60 -> 3. */
export const pageCount = (count) => Math.ceil(count / PAGE_SIZE)

/** The page a stage number is on: 21 -> 2. */
export const pageOf = (stageNumber) => Math.ceil(stageNumber / PAGE_SIZE)

/** The stages of one page, each with its number in the whole pack. */
export function stagesOnPage(stages, page) {
  const first = (page - 1) * PAGE_SIZE
  return stages.slice(first, first + PAGE_SIZE).map((stage, i) => ({ stage, number: first + i + 1 }))
}
