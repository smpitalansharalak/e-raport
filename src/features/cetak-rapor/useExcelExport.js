import { useState, useCallback, useEffect, useRef } from 'react'
import {
  buildRekapSheet,
  buildDetailSheet,
  buildKehadiranSheet,
  setColWidths,
} from '@/utils/excelSheetBuilders'
import { loadXlsxWithRetry, preloadXlsx } from '@/utils/xlsxLoader'
import { buildRaporCsv } from '@/utils/raporCsv'

const XLSX_MIME =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
const CSV_MIME = 'text/csv;charset=utf-8'

const isMobileDevice = () =>
  typeof navigator !== 'undefined' &&
  /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)

/**
 * Picu unduhan lewat anchor. Node ditahan sebentar sebelum dihapus karena
 * sebagian Chromium mobile membatalkan unduhan kalau anchor langsung dilepas.
 */
function triggerAnchorDownload(url, fileName) {
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  anchor.rel = 'noopener'
  document.body.appendChild(anchor)
  anchor.click()
  setTimeout(() => anchor.remove(), 1000)
}

/**
 * Kirim file ke perangkat.
 * Mobile memakai Web Share API (share sheet: Simpan ke Files, Drive, WhatsApp).
 * Fallback: unduhan anchor biasa + link unduh manual yang bisa diketuk ulang.
 */
async function deliverFile(payload, fileName, mimeType) {
  const blob = new Blob([payload], { type: mimeType })
  const file = new File([blob], fileName, { type: mimeType })
  const nav = typeof navigator !== 'undefined' ? navigator : undefined

  if (isMobileDevice() && nav?.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: 'Ekspor Rapor' })
      return { shared: true }
    } catch (err) {
      if (err?.name === 'AbortError') return { cancelled: true }
      // Share gagal (bukan dibatalkan) → lanjut ke unduhan biasa.
    }
  }

  const url = URL.createObjectURL(blob)
  triggerAnchorDownload(url, fileName)
  return { url }
}

/**
 * Custom hook untuk ekspor data rapor ke file Excel (.xlsx).
 * Mendukung 3 mode: rekap, detail, dan lengkap (gabungan).
 */
export default function useExcelExport() {
  const [exporting, setExporting] = useState(false)
  const [exportSuccess, setExportSuccess] = useState('')
  const [downloadLink, setDownloadLink] = useState(null) // { url, fileName }
  const successTimer = useRef()
  const downloadLinkRef = useRef(null)

  // Bersihkan object URL supaya blob tidak menahan memori.
  const revokeDownloadLink = useCallback(() => {
    if (downloadLinkRef.current?.url) {
      URL.revokeObjectURL(downloadLinkRef.current.url)
    }
    downloadLinkRef.current = null
    setDownloadLink(null)
  }, [])

  useEffect(
    () => () => {
      if (successTimer.current) clearTimeout(successTimer.current)
      if (downloadLinkRef.current?.url) {
        URL.revokeObjectURL(downloadLinkRef.current.url)
      }
    },
    [],
  )

  const finishDelivery = useCallback((result, fileName, successMessage) => {
    if (result.cancelled) return { cancelled: true }

    if (result.url) {
      const link = { url: result.url, fileName }
      downloadLinkRef.current = link
      setDownloadLink(link)
      setExportSuccess(`${successMessage} Jika unduhan tidak muncul, ketuk tombol Unduh.`)
    } else {
      setExportSuccess(successMessage)
    }

    successTimer.current = setTimeout(() => setExportSuccess(''), 10000)
    return { shared: Boolean(result.shared) }
  }, [])

  const exportToExcel = useCallback(async ({
    mode,          // 'rekap' | 'detail' | 'lengkap'
    periodId,
    activePeriod,
    students,
    allSubjects,
    allScores,
    allAttendance,
    // detail mode needs extra data fetched on demand
    fetchDetail,
  }) => {
    setExporting(true)
    setExportSuccess('')
    revokeDownloadLink()
    if (successTimer.current) clearTimeout(successTimer.current)

    try {
      const periodName = activePeriod
        ? `${activePeriod.class_name}_${activePeriod.semester}_${activePeriod.academic_year.replace('/', '-')}`
        : 'Rapor'

      // Batas waktu: kalau chunk Excel tetap gagal setelah retry, jatuh ke CSV
      // (tanpa dependency) supaya ekspor tidak pernah mati total.
      let XLSX
      try {
        XLSX = await loadXlsxWithRetry()
      } catch (loadError) {
        console.error('Gagal memuat modul Excel:', loadError)
        const fileName = `Rekap_Rapor_${periodName}.csv`
        const csv = buildRaporCsv({
          students,
          subjects: allSubjects,
          scores: allScores,
          attendance: allAttendance,
        })
        const delivered = await deliverFile(csv, fileName, CSV_MIME)
        return finishDelivery(
          delivered,
          fileName,
          `Modul Excel gagal dimuat. File CSV "${fileName}" berhasil dibuat.`,
        )
      }

      const wb = XLSX.utils.book_new()

      // Info sheet selalu ada
      const infoData = [
        ['E-Rapor SMP IT Al Anshar'],
        [''],
        ['Periode', activePeriod?.name || '-'],
        ['Kelas', activePeriod?.class_name || '-'],
        ['Semester', activePeriod?.semester || '-'],
        ['Tahun Ajaran', activePeriod?.academic_year || '-'],
        ['Wali Kelas', activePeriod?.wali_kelas?.name || '-'],
        ['Kepala Sekolah', activePeriod?.kepala_sekolah_name || '-'],
        [''],
        ['Diekspor pada', new Date().toLocaleString('id-ID')],
        ['Jumlah Siswa', students.length],
        ['Jumlah Mata Pelajaran', allSubjects.length],
      ]
      const wsInfo = XLSX.utils.aoa_to_sheet(infoData)
      setColWidths(wsInfo, [22, 40])
      XLSX.utils.book_append_sheet(wb, wsInfo, 'Info')

      if (mode === 'rekap' || mode === 'lengkap') {
        const wsRekap = await buildRekapSheet(students, allSubjects, allScores)
        XLSX.utils.book_append_sheet(wb, wsRekap, 'Rekap Nilai')
      }

      if (mode === 'detail' || mode === 'lengkap') {
        // Fetch komponen, item, TP jika belum ada
        const { components, items, learningTargets } = await fetchDetail(periodId)
        const wsDetail = await buildDetailSheet(students, allSubjects, allScores, components, items, learningTargets)
        XLSX.utils.book_append_sheet(wb, wsDetail, 'Detail Nilai')
      }

      if (mode === 'lengkap') {
        const wsAtt = await buildKehadiranSheet(students, allAttendance)
        XLSX.utils.book_append_sheet(wb, wsAtt, 'Kehadiran')
      } else if (mode === 'rekap') {
        const wsAtt = await buildKehadiranSheet(students, allAttendance)
        XLSX.utils.book_append_sheet(wb, wsAtt, 'Kehadiran')
      }

      // Array buffer, bukan XLSX.writeFile: writeFile memakai anchor programatik
      // yang tidak andal di PWA/mobile.
      const arrayBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' })
      const fileName = `Rekap_Rapor_${periodName}.xlsx`

      const result = await deliverFile(arrayBuffer, fileName, XLSX_MIME)
      return finishDelivery(result, fileName, `File "${fileName}" berhasil dibuat.`)
    } catch (err) {
      console.error('Export error:', err)
      throw err
    } finally {
      setExporting(false)
    }
  }, [revokeDownloadLink, finishDelivery])

  return {
    exportToExcel,
    preloadXlsx,
    exporting,
    exportSuccess,
    downloadLink,
    clearDownloadLink: revokeDownloadLink,
  }
}
