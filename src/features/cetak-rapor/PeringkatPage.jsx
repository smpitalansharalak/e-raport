import { useMemo, useState } from 'react'
import {
  AlertCircle,
  Archive,
  EyeOff,
  FileSearch,
  Loader2,
  RefreshCw,
  School,
  Search,
  Trophy,
} from 'lucide-react'
import { useAuth } from '@/features/auth/useAuth'
import PredicateBadge from '@/components/ui/PredicateBadge'
import { predicateForScore } from '@/utils/predicates'
import { buildRanking } from '@/utils/ranking'
import RincianModal from './components/RincianModal'
import {
  usePeriodSheetData,
  usePrintablePeriods,
  useRincianDetail,
  useRincianPredicates,
} from './useCetakRapor'

const formatAverage = (value) => {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—'
  return Number(value).toLocaleString('id-ID', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })
}

const formatScore = (value) => {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—'
  return Number(value).toLocaleString('id-ID', { maximumFractionDigits: 2 })
}

function StatCard({ label, value, tone = 'text-slate-200', hint }) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{label}</p>
      <p className={`mt-1 text-2xl font-extrabold ${tone}`}>{value}</p>
      {hint ? <p className="mt-0.5 text-[10px] text-slate-500">{hint}</p> : null}
    </div>
  )
}

const rankBadgeClass = (rank) => {
  if (rank === 1) return 'bg-amber-500/15 border-amber-500/30 text-amber-300'
  if (rank === 2) return 'bg-slate-400/15 border-slate-400/30 text-slate-200'
  if (rank === 3) return 'bg-orange-500/15 border-orange-500/30 text-orange-300'
  return 'bg-slate-950 border-slate-800 text-slate-400'
}

export default function PeringkatPage() {
  const { profile } = useAuth()
  const [archiveMode, setArchiveMode] = useState(false)
  const [selectedPeriodId, setSelectedPeriodId] = useState('')
  const [search, setSearch] = useState('')
  const [rincianStudent, setRincianStudent] = useState(null)

  const waliKelasId = profile?.role === 'wali_kelas' ? profile.id : null
  const periodsQuery = usePrintablePeriods(archiveMode, waliKelasId)
  const periods = useMemo(() => periodsQuery.data ?? [], [periodsQuery.data])
  const selectedPeriod = periods.find((period) => period.id === selectedPeriodId) ?? null

  const sheetQuery = usePeriodSheetData({
    periodId: selectedPeriodId,
    period: selectedPeriod,
    archiveMode,
  })
  const predicatesQuery = useRincianPredicates(Boolean(selectedPeriodId))
  const predicates = predicatesQuery.data ?? []
  const rincianEnabled = Boolean(rincianStudent)
  const rincianDetailQuery = useRincianDetail(selectedPeriodId, rincianEnabled)

  const students = useMemo(() => sheetQuery.data?.students ?? [], [sheetQuery.data])
  const subjects = useMemo(() => sheetQuery.data?.subjects ?? [], [sheetQuery.data])
  const scores = useMemo(() => sheetQuery.data?.scores ?? [], [sheetQuery.data])

  const ranking = useMemo(
    () => buildRanking({ students, subjects, scores }),
    [students, subjects, scores],
  )

  const periodsByYear = useMemo(() => {
    const groups = new Map()
    periods.forEach((period) => {
      const year = period.academic_year || 'Lainnya'
      if (!groups.has(year)) groups.set(year, [])
      groups.get(year).push(period)
    })
    return Array.from(groups.entries()).sort((a, b) => b[0].localeCompare(a[0]))
  }, [periods])

  const normalizedSearch = search.trim().toLowerCase()
  const visibleRows = useMemo(() => {
    if (!normalizedSearch) return ranking.rows
    return ranking.rows.filter((row) => {
      const name = String(row.student?.name ?? '').toLowerCase()
      const nisn = String(row.student?.nisn ?? '').toLowerCase()
      return name.includes(normalizedSearch) || nisn.includes(normalizedSearch)
    })
  }, [ranking.rows, normalizedSearch])

  const handleModeChange = (nextMode) => {
    if (nextMode === archiveMode) return
    setArchiveMode(nextMode)
    setSelectedPeriodId('')
    setSearch('')
    setRincianStudent(null)
  }

  const handleSelectPeriod = (periodId) => {
    setSelectedPeriodId(periodId)
    setSearch('')
    setRincianStudent(null)
  }

  const periodsError = periodsQuery.error ? 'Gagal mengambil data periode rapor.' : ''
  const sheetError = sheetQuery.error
    ? 'Gagal memuat data peringkat: ' + sheetQuery.error.message
    : ''
  const error = periodsError || sheetError

  if (periodsQuery.isPending) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh]">
        <Loader2 size={24} className="animate-spin text-emerald-500" />
        <p className="mt-2 text-sm text-slate-400">Memuat data periode...</p>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-100 m-0 flex items-center gap-2">
            <Trophy size={22} className="text-amber-400" />
            Peringkat Siswa
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Peringkat per kelas dan periode berdasarkan rata-rata nilai akhir. Siswa dengan
            nilai belum lengkap tidak ditampilkan.
          </p>
        </div>

        <div
          className="flex items-center bg-slate-900 border border-slate-800 p-1 rounded-xl"
          role="tablist"
          aria-label="Mode periode peringkat"
        >
          <button
            role="tab"
            aria-selected={!archiveMode}
            onClick={() => handleModeChange(false)}
            className={`px-4 py-2 text-xs font-bold rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
              !archiveMode
                ? 'bg-emerald-500 text-slate-950 shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <School size={13} /> Periode Aktif
          </button>
          <button
            role="tab"
            aria-selected={archiveMode}
            onClick={() => handleModeChange(true)}
            className={`px-4 py-2 text-xs font-bold rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
              archiveMode
                ? 'bg-emerald-500 text-slate-950 shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Archive size={13} /> Arsip
          </button>
        </div>
      </div>

      {archiveMode && (
        <div className="p-3.5 bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-xl text-xs flex items-center gap-2">
          <Archive size={14} className="shrink-0" />
          <span>
            Mode arsip menampilkan periode rapor yang sudah dinonaktifkan. Peringkat tetap
            dihitung dari nilai yang tersimpan.
          </span>
        </div>
      )}

      {error && (
        <div className="p-3.5 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-xl flex items-center gap-2 text-sm">
          <AlertCircle size={16} className="shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col lg:flex-row gap-3 lg:items-end">
        <div className="flex-1 space-y-1.5">
          <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            Kelas &amp; Periode
          </label>
          <select
            value={selectedPeriodId}
            onChange={(event) => handleSelectPeriod(event.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2.5 px-3 text-sm text-slate-200 focus:outline-none focus:border-emerald-500 transition-colors"
          >
            <option value="">-- Pilih Periode --</option>
            {periodsByYear.map(([year, rows]) => (
              <optgroup key={year} label={`Tahun Ajaran ${year}`}>
                {rows.map((period) => (
                  <option key={period.id} value={period.id}>
                    {period.name} (Kelas {period.class_name}){!period.is_active ? ' [Arsip]' : ''}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>

        {selectedPeriodId && (
          <div className="relative w-full lg:w-64">
            <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-500 pointer-events-none">
              <Search size={15} />
            </span>
            <input
              type="text"
              placeholder="Cari nama atau NISN..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2.5 pl-9 pr-4 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition-colors"
            />
          </div>
        )}

        <button
          type="button"
          onClick={() => sheetQuery.refetch()}
          disabled={!selectedPeriod || sheetQuery.isFetching}
          className="w-full lg:w-auto px-4 py-2.5 bg-slate-950 hover:bg-slate-900 border border-slate-800 text-slate-300 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
        >
          <RefreshCw size={14} className={sheetQuery.isFetching ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {periods.length === 0 && (
        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-10 text-center">
          <Trophy size={32} className="mx-auto text-slate-700" />
          <p className="mt-3 text-sm text-slate-400">
            {profile?.role === 'wali_kelas'
              ? 'Belum ada periode rapor untuk kelas yang Anda walikan.'
              : 'Belum ada periode rapor pada mode ini.'}
          </p>
        </div>
      )}

      {selectedPeriodId && sheetQuery.isPending && (
        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-10 text-center">
          <Loader2 size={22} className="mx-auto animate-spin text-emerald-500" />
          <p className="mt-2 text-sm text-slate-400">Menghitung peringkat...</p>
        </div>
      )}

      {selectedPeriod && sheetQuery.data && subjects.length === 0 && (
        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-10 text-center">
          <Trophy size={32} className="mx-auto text-slate-700" />
          <p className="mt-3 text-sm text-slate-400">
            Belum ada mata pelajaran pada periode ini. Atur di menu Buat Rapor.
          </p>
        </div>
      )}

      {selectedPeriod && sheetQuery.data && subjects.length > 0 && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard
              label="Siswa Dinilai"
              value={ranking.stats.rankedCount}
              tone="text-emerald-400"
            />
            <StatCard
              label="Disembunyikan"
              value={ranking.stats.hiddenCount}
              tone="text-amber-400"
              hint="Nilai belum lengkap"
            />
            <StatCard
              label="Rata-rata Kelas"
              value={formatAverage(ranking.stats.classAverage)}
              tone="text-indigo-300"
            />
            <StatCard
              label="Mata Pelajaran"
              value={ranking.stats.subjectCount}
              tone="text-slate-200"
            />
          </div>

          {ranking.stats.hiddenCount > 0 && (
            <div className="p-3.5 bg-amber-500/10 border border-amber-500/20 text-amber-300 rounded-xl text-xs flex items-center gap-2">
              <EyeOff size={14} className="shrink-0" />
              <span>
                {ranking.stats.hiddenCount} siswa belum memiliki nilai lengkap dan tidak
                ditampilkan pada peringkat.
              </span>
            </div>
          )}

          <div className="bg-slate-900/65 border border-slate-800 rounded-2xl overflow-hidden">
            <div className="p-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-slate-200">
                  Kelas {selectedPeriod.class_name}
                </p>
                <p className="text-[11px] text-slate-500">
                  Semester {selectedPeriod.semester} · {selectedPeriod.academic_year}
                  {selectedPeriod.wali_kelas?.name
                    ? ` · Wali Kelas ${selectedPeriod.wali_kelas.name}`
                    : ''}
                </p>
              </div>
              <span className="text-xs text-slate-400">
                {visibleRows.length} dari {ranking.rows.length} siswa
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left min-w-[760px]">
                <thead>
                  <tr className="text-[10px] uppercase tracking-wider text-slate-500 border-b border-slate-800">
                    <th className="py-3 px-4 font-bold w-16">Rank</th>
                    <th className="py-3 px-4 font-bold">Nama Siswa</th>
                    <th className="py-3 px-4 font-bold">NISN</th>
                    <th className="py-3 px-4 font-bold">Mapel</th>
                    <th className="py-3 px-4 font-bold text-right">Rata-rata</th>
                    <th className="py-3 px-4 font-bold text-right">Total</th>
                    <th className="py-3 px-4 font-bold">Predikat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {visibleRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="py-10 px-4 text-center text-sm text-slate-500 italic"
                      >
                        {ranking.rows.length === 0
                          ? 'Belum ada siswa dengan nilai lengkap pada periode ini.'
                          : 'Tidak ada siswa yang cocok dengan pencarian.'}
                      </td>
                    </tr>
                  ) : (
                    visibleRows.map((row) => {
                      const predicate = predicateForScore(row.average, predicates)
                      return (
                        <tr
                          key={row.student.id}
                          className="hover:bg-slate-900/60 transition-colors"
                        >
                          <td className="py-3 px-4">
                            <span
                              className={`inline-flex h-8 min-w-8 items-center justify-center rounded-lg border px-2 text-sm font-extrabold ${rankBadgeClass(row.rank)}`}
                            >
                              {row.rank}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <p className="text-sm font-semibold text-slate-200">
                              {row.student.name}
                            </p>
                          </td>
                          <td className="py-3 px-4 text-xs font-mono text-slate-400">
                            {row.student.nisn}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              <span className="text-xs text-slate-400">
                                {row.filledCount}/{row.subjectCount}
                              </span>
                              <button
                                type="button"
                                onClick={() => setRincianStudent(row.student)}
                                className="p-1.5 bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 hover:text-indigo-300 hover:bg-indigo-500/20 rounded-lg transition-all cursor-pointer"
                                title="Rincian Nilai (read-only)"
                                aria-label={`Rincian nilai ${row.student.name}`}
                              >
                                <FileSearch size={13} />
                              </button>
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right text-sm font-extrabold text-emerald-300">
                            {formatAverage(row.average)}
                          </td>
                          <td className="py-3 px-4 text-right text-xs font-semibold text-slate-300">
                            {formatScore(row.total)}
                          </td>
                          <td className="py-3 px-4">
                            {predicate ? (
                              <PredicateBadge predicate={predicate} predicates={predicates} />
                            ) : (
                              <span className="text-xs text-slate-600">—</span>
                            )}
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {rincianStudent && (
        <RincianModal
          student={rincianStudent}
          period={selectedPeriod}
          allSubjects={subjects}
          allScores={scores}
          components={rincianDetailQuery.data?.components ?? []}
          items={rincianDetailQuery.data?.items ?? []}
          learningTargets={rincianDetailQuery.data?.learningTargets ?? []}
          predicates={predicates}
          loading={rincianDetailQuery.isLoading}
          isError={rincianDetailQuery.isError}
          onClose={() => setRincianStudent(null)}
        />
      )}
    </div>
  )
}
