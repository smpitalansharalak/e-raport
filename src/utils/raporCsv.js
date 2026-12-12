/**
 * Pembuat CSV cadangan saat modul Excel tidak bisa dimuat.
 * Murni JavaScript, tanpa dependency, supaya ekspor tetap jalan offline.
 */

const SEPARATOR = ';'

const escapeCell = (value) => {
  const text = value === null || value === undefined ? '' : String(value)
  return /["\n\r;]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

const row = (cells) => cells.map(escapeCell).join(SEPARATOR)

/**
 * Satu file CSV berisi Rekap Nilai + Kehadiran.
 * @returns {string} CSV siap diunduh (dengan BOM agar Excel membaca UTF-8)
 */
export function buildRaporCsv({ students = [], subjects = [], scores = [], attendance = [] }) {
  const scoreByStudentSubject = new Map(
    scores.map((score) => [`${score.student_id}:${score.subject_id}`, score]),
  )
  const attendanceByStudent = new Map(attendance.map((item) => [item.student_id, item]))

  const lines = []

  lines.push(row(['Rekap Nilai Rapor']))
  lines.push(
    row(['No', 'Nama Siswa', 'NISN', 'Kelas', ...subjects.map((s) => s.name), 'Rata-rata']),
  )

  students.forEach((student, index) => {
    const subjectScores = subjects.map((subject) => {
      const score = scoreByStudentSubject.get(`${student.id}:${subject.id}`)
      return score?.final_score ?? ''
    })
    const numbers = subjectScores
      .filter((value) => value !== '' && !Number.isNaN(Number(value)))
      .map(Number)
    const average = numbers.length
      ? (numbers.reduce((total, value) => total + value, 0) / numbers.length).toFixed(1)
      : ''

    lines.push(
      row([index + 1, student.name, student.nisn, student.class_name, ...subjectScores, average]),
    )
  })

  lines.push('')
  lines.push(row(['Kehadiran']))
  lines.push(
    row(['No', 'Nama Siswa', 'NISN', 'Kelas', 'Sakit (hari)', 'Izin (hari)', 'Alpha (hari)', 'Total Tidak Hadir']),
  )

  students.forEach((student, index) => {
    const item = attendanceByStudent.get(student.id) || {}
    const sakit = Number(item.sakit) || 0
    const izin = Number(item.izin) || 0
    const alpha = Number(item.alpha) || 0
    lines.push(
      row([index + 1, student.name, student.nisn, student.class_name, sakit, izin, alpha, sakit + izin + alpha]),
    )
  })

  return `\uFEFF${lines.join('\r\n')}\r\n`
}
