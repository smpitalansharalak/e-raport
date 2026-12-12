/**
 * Student ranking helpers.
 * Pure JavaScript — no React or Supabase dependency.
 *
 * A student is ranked only when every subject in the report period has a
 * final_score. Students with incomplete scores are returned separately so the
 * UI can hide them while still showing how many were left out.
 */

const filledNumber = (value) => {
  if (value === '' || value === null || value === undefined) return null
  const number = Number(value)
  return Number.isNaN(number) ? null : number
}

/**
 * Build ranking rows from the report-period sheet data.
 *
 * @param {object} input
 * @param {Array} input.students  Students shown for the period.
 * @param {Array} input.subjects  Report subjects for the period.
 * @param {Array} input.scores    student_scores rows for the period.
 * @returns {{
 *   rows: Array,
 *   incomplete: Array,
 *   stats: {
 *     totalStudents: number,
 *     rankedCount: number,
 *     hiddenCount: number,
 *     subjectCount: number,
 *     classAverage: number | null,
 *   },
 * }}
 */
export function buildRanking({ students = [], subjects = [], scores = [] } = {}) {
  const subjectIds = new Set(subjects.map((subject) => subject.id))
  const scoresByStudent = new Map()

  scores.forEach((score) => {
    if (!score?.student_id) return
    if (!subjectIds.has(score.subject_id)) return

    const value = filledNumber(score.final_score)
    if (value === null) return

    const values = scoresByStudent.get(score.student_id) ?? []
    values.push(value)
    scoresByStudent.set(score.student_id, values)
  })

  const ranked = []
  const incomplete = []

  students.forEach((student) => {
    const values = scoresByStudent.get(student.id) ?? []
    const filledCount = values.length
    const isComplete = subjects.length > 0 && filledCount === subjects.length

    if (!isComplete) {
      incomplete.push({ student, filledCount })
      return
    }

    const total = values.reduce((sum, value) => sum + value, 0)
    ranked.push({
      student,
      subjectCount: subjects.length,
      filledCount,
      total,
      average: total / subjects.length,
    })
  })

  ranked.sort(
    (a, b) =>
      b.total - a.total ||
      String(a.student?.name ?? '').localeCompare(String(b.student?.name ?? ''), 'id', {
        sensitivity: 'base',
      }),
  )

  // Competition ranking: equal totals share a rank, then the sequence skips.
  let previousTotal = null
  let previousRank = 0
  ranked.forEach((row, index) => {
    if (previousTotal === null || row.total !== previousTotal) {
      previousRank = index + 1
      previousTotal = row.total
    }
    row.rank = previousRank
  })

  const classAverage =
    ranked.length > 0
      ? ranked.reduce((sum, row) => sum + row.average, 0) / ranked.length
      : null

  return {
    rows: ranked,
    incomplete,
    stats: {
      totalStudents: students.length,
      rankedCount: ranked.length,
      hiddenCount: incomplete.length,
      subjectCount: subjects.length,
      classAverage,
    },
  }
}
