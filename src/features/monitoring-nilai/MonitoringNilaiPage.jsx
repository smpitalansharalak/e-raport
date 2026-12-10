import { useMemo, useState } from 'react'
import {
  AlertCircle,
  CheckCircle,
  Clock,
  FileSearch,
  Loader2,
  RefreshCw,
} from 'lucide-react'
import { useAuth } from '@/features/auth/useAuth'
import { useMonitoringPeriods, useMonitoringSheet } from './useMonitoringNilai'

const STATUS = {
  lengkap: {
    label: 'Lengkap',
    badge: 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400',
    bar: 'bg-emerald-500',
  },
  sebagian: {
    label: 'Sebagian',
    badge: 'bg-amber-500/10 border-amber-500/20 text-amber-400',
    bar: 'bg-amber-500',
  },
  belum_mulai: {
    label: 'Belum mulai',
    badge: 'bg-rose-500/10 border-rose-500/20 text-rose-400',
    bar: 'bg-rose-500',
  },
}

function StatCard({ label, value, tone }) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4">
      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">{label}</p>
      <p className={`mt-1 text-2xl font-extrabold ${tone}`}>{value}</p>
    </div>
  )
}

export default function MonitoringNilaiPage() {
  const { profile } = useAuth()
  const [selectedPeriodId, setSelectedPeriodId] = useState('')
  const [onlyIncomplete, setOnlyIncomplete] = useState(false)

  const periodsQuery = useMonitoringPeriods(profile)
  const periods = useMemo(() => periodsQuery.data ?? [], [periodsQuery.data])
  const selectedPeriod = periods.find((period) => period.id === selectedPeriodId) ?? null

  const sheetQuery = useMonitoringSheet(selectedPeriod)
  const sheet = sheetQuery.data
  const rows = useMemo(() => sheet?.rows ?? [], [sheet])
  const summary = sheet?.summary ?? { total: 0, lengkap: 0, sebagian: 0, belumMulai: 0 }

  const visibleRows = useMemo(
    () => (onlyIncomplete ? rows.filter((row) => row.status !== 'lengkap') : rows),
    [onlyIncomplete, rows],
  )

  const error = periodsQuery.error || sheetQuery.error

  if (periodsQuery.isPending) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[50vh]">
        <Loader2 size={24} className="animate-spin text-emerald-500" />
        <p className="mt-2 text-sm text-slate-400">Memuat data kelas...</p>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-2xl font-bold text-slate-100 m-0">Monitoring Input Nilai</h2>
        <p className="text-sm text-slate-400 mt-1">
          Lihat guru mana yang belum menginput nilai untuk kelas yang Anda walikan.
        </p>
      </div>

      {error && (
        <div className="p-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-xl flex items-center gap-2 text-sm">
          <AlertCircle size={16} className="shrink-0" />
          <span>{error.message || 'Gagal memuat data monitoring.'}</span>
        </div>
      )}

      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row gap-3 items-end">
        <div className="flex-1 space-y-1.5">
          <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider">
            Kelas Perwalian
          </label>
          <select
            value={selectedPeriodId}
            onChange={(event) => setSelectedPeriodId(event.target.value)}
            className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2.5 px-3 text-sm text-slate-200 focus:outline-none focus:border-emerald-500 transition-colors"
          >
            <option value="">-- Pilih Kelas --</option>
            {periods.map((period) => (
              <option key={period.id} value={period.id}>
                {period.name} (Kelas {period.class_name})
                {profile?.role === 'admin' && period.wali_kelas?.name
                  ? ` — ${period.wali_kelas.name}`
                  : ''}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={() => sheetQuery.refetch()}
          disabled={!selectedPeriod || sheetQuery.isFetching}
          className="w-full sm:w-auto px-4 py-2.5 bg-slate-950 hover:bg-slate-900 border border-slate-800 text-slate-300 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
        >
          <RefreshCw size={14} className={sheetQuery.isFetching ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {periods.length === 0 && (
        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-10 text-center">
          <FileSearch size={32} className="mx-auto text-slate-700" />
          <p className="mt-3 text-sm text-slate-400">
            Tidak ada periode aktif yang Anda walikan.
          </p>
        </div>
      )}

      {selectedPeriod && sheetQuery.isPending && (
        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-10 text-center">
          <Loader2 size={22} className="mx-auto animate-spin text-emerald-500" />
          <p className="mt-2 text-sm text-slate-400">Menghitung progres nilai...</p>
        </div>
      )}

      {selectedPeriod && sheet && sheet.rows.length === 0 && (
        <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-10 text-center">
          <FileSearch size={32} className="mx-auto text-slate-700" />
          <p className="mt-3 text-sm text-slate-400">
            Belum ada mata pelajaran pada periode ini. Atur di menu Buat Rapor.
          </p>
        </div>
      )}

      {selectedPeriod && sheet && sheet.rows.length > 0 && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard label="Mata Pelajaran" value={summary.total} tone="text-slate-200" />
            <StatCard label="Lengkap" value={summary.lengkap} tone="text-emerald-400" />
            <StatCard label="Sebagian" value={summary.sebagian} tone="text-amber-400" />
            <StatCard label="Belum Mulai" value={summary.belumMulai} tone="text-rose-400" />
          </div>

          <div className="bg-slate-900/65 border border-slate-800 rounded-2xl overflow-hidden">
            <div className="p-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-slate-400">
                <span className="font-bold text-slate-200">{sheet.totalStudents}</span> siswa aktif
                dinilai per mata pelajaran
              </div>
              <button
                type="button"
                onClick={() => setOnlyIncomplete((value) => !value)}
                aria-pressed={onlyIncomplete}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                  onlyIncomplete
                    ? 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                    : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                Hanya belum lengkap
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left min-w-[720px]">
                <thead>
                  <tr className="text-[10px] uppercase tracking-wider text-slate-500 border-b border-slate-800">
                    <th className="py-3 px-4 font-bold">Mata Pelajaran</th>
                    <th className="py-3 px-4 font-bold">Guru Pengampu</th>
                    <th className="py-3 px-4 font-bold">Item / TP</th>
                    <th className="py-3 px-4 font-bold">Progres Nilai</th>
                    <th className="py-3 px-4 font-bold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {visibleRows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 px-4 text-center text-xs text-slate-500 italic">
                        Semua mata pelajaran sudah lengkap.
                      </td>
                    </tr>
                  ) : (
                    visibleRows.map((row) => {
                      const status = STATUS[row.status]
                      const percent = row.total > 0 ? (row.filled / row.total) * 100 : 0
                      return (
                        <tr key={row.id} className="hover:bg-slate-900/60 transition-colors">
                          <td className="py-3 px-4">
                            <p className="text-sm font-semibold text-slate-200">{row.name}</p>
                            {row.class_name && (
                              <p className="text-[10px] text-slate-500">Kelas {row.class_name}</p>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            {row.teachers.length > 0 ? (
                              <span className="text-xs text-slate-300">
                                {row.teachers.join(', ')}
                              </span>
                            ) : (
                              <span className="text-xs font-semibold text-rose-400">
                                Guru belum ditetapkan
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-400">
                            {row.itemCount} item
                            <span className="text-slate-600"> · </span>
                            {row.tpCount} TP
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2">
                              <div className="h-1.5 w-24 rounded-full bg-slate-800 overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${status.bar}`}
                                  style={{ width: `${percent}%` }}
                                />
                              </div>
                              <span className="text-xs font-semibold text-slate-300 whitespace-nowrap">
                                {row.filled}/{row.total}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[10px] font-bold uppercase tracking-wider ${status.badge}`}
                            >
                              {row.status === 'lengkap' ? (
                                <CheckCircle size={11} />
                              ) : row.status === 'sebagian' ? (
                                <Clock size={11} />
                              ) : (
                                <AlertCircle size={11} />
                              )}
                              {status.label}
                            </span>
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
    </div>
  )
}
