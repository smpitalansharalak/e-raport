import { supabase } from '@/lib/supabase'

const PERIOD_COLUMNS =
  'id, name, class_name, semester, academic_year, wali_kelas:profiles(id, name)'

export async function listMonitoringPeriods(profile) {
  if (!profile?.id) return []

  let query = supabase
    .from('report_periods')
    .select(PERIOD_COLUMNS)
    .eq('is_active', true)

  if (profile.role !== 'admin') {
    query = query.eq('wali_kelas_id', profile.id)
  }

  const { data, error } = await query
    .order('class_name', { ascending: true })
    .order('semester', { ascending: true })

  if (error) throw error
  return data ?? []
}

const inc = (map, key) => {
  if (!key) return
  map.set(key, (map.get(key) ?? 0) + 1)
}

/**
 * Ringkasan progres input nilai satu periode: per mata pelajaran, siapa
 * guru pengampunya, dan berapa siswa yang sudah punya nilai akhir.
 */
export async function getMonitoringSheet({ periodId, className }) {
  const [studentsRes, subjectsRes, scoresRes, itemsRes] = await Promise.all([
    supabase
      .from('students')
      .select('id')
      .eq('class_name', className)
      .eq('status', 'aktif'),
    supabase
      .from('report_subjects')
      .select('subject:subjects(id, name, class_name), sort_order')
      .eq('report_period_id', periodId)
      .order('sort_order', { ascending: true }),
    supabase
      .from('student_scores')
      .select('student_id, subject_id, final_score')
      .eq('report_period_id', periodId),
    supabase
      .from('assessment_items')
      .select('id, subject_id')
      .eq('report_period_id', periodId),
  ])

  if (studentsRes.error) throw studentsRes.error
  if (subjectsRes.error) throw subjectsRes.error
  if (scoresRes.error) throw scoresRes.error
  if (itemsRes.error) throw itemsRes.error

  const activeStudentIds = new Set((studentsRes.data ?? []).map((row) => row.id))
  const subjects = (subjectsRes.data ?? [])
    .map((row) => row.subject)
    .filter(Boolean)
  const subjectIds = subjects.map((subject) => subject.id)

  const teachersRes =
    subjectIds.length > 0
      ? await supabase
          .from('teacher_subjects')
          .select('subject_id, teacher:profiles(id, name)')
          .in('subject_id', subjectIds)
      : { data: [], error: null }

  const itemRows = itemsRes.data ?? []
  const itemIds = itemRows.map((row) => row.id)

  if (teachersRes.error) throw teachersRes.error

  let tpRows = []
  if (itemIds.length > 0) {
    const { data, error } = await supabase
      .from('learning_targets')
      .select('id, assessment_item_id')
      .in('assessment_item_id', itemIds)
    if (error) throw error
    tpRows = data ?? []
  }

  // Nilai akhir per mapel, hanya untuk siswa aktif di kelas ini.
  const filledBySubject = new Map()
  ;(scoresRes.data ?? []).forEach((row) => {
    if (row.final_score == null) return
    if (!activeStudentIds.has(row.student_id)) return
    const set = filledBySubject.get(row.subject_id) ?? new Set()
    set.add(row.student_id)
    filledBySubject.set(row.subject_id, set)
  })

  const teachersBySubject = new Map()
  ;(teachersRes.data ?? []).forEach((row) => {
    if (!row.teacher?.name) return
    const list = teachersBySubject.get(row.subject_id) ?? []
    list.push(row.teacher.name)
    teachersBySubject.set(row.subject_id, list)
  })

  const subjectByItem = new Map(itemRows.map((row) => [row.id, row.subject_id]))
  const itemsBySubject = new Map()
  itemRows.forEach((row) => inc(itemsBySubject, row.subject_id))

  const tpsBySubject = new Map()
  tpRows.forEach((row) => inc(tpsBySubject, subjectByItem.get(row.assessment_item_id)))

  const totalStudents = activeStudentIds.size

  const rows = subjects.map((subject) => {
    const filled = filledBySubject.get(subject.id)?.size ?? 0
    const status =
      filled === 0 ? 'belum_mulai' : filled >= totalStudents ? 'lengkap' : 'sebagian'

    return {
      id: subject.id,
      name: subject.name,
      class_name: subject.class_name,
      teachers: teachersBySubject.get(subject.id) ?? [],
      filled,
      total: totalStudents,
      itemCount: itemsBySubject.get(subject.id) ?? 0,
      tpCount: tpsBySubject.get(subject.id) ?? 0,
      status,
    }
  })

  return {
    totalStudents,
    rows,
    summary: {
      total: rows.length,
      lengkap: rows.filter((row) => row.status === 'lengkap').length,
      sebagian: rows.filter((row) => row.status === 'sebagian').length,
      belumMulai: rows.filter((row) => row.status === 'belum_mulai').length,
    },
  }
}
