/**
 * Loader modul xlsx dengan promise bersama.
 * - Tidak memuat apa pun saat halaman dibuka.
 * - Hasil import di-cache supaya klik ekspor berikutnya tidak fetch ulang.
 * - Retry singkat untuk jaringan mobile yang tidak stabil.
 */
let xlsxPromise = null

export function loadXlsx() {
  if (!xlsxPromise) {
    xlsxPromise = import('xlsx').catch((err) => {
      xlsxPromise = null
      throw err
    })
  }
  return xlsxPromise
}

/** Mulai unduh chunk lebih awal tanpa menunggu hasil (dipakai saat user menyentuh tombol). */
export function preloadXlsx() {
  loadXlsx().catch(() => {})
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Ambil modul xlsx dengan beberapa percobaan.
 * @param {number[]} delays jeda (ms) sebelum tiap percobaan; 0 = langsung.
 */
export async function loadXlsxWithRetry(delays = [0, 800, 1600]) {
  let lastError
  for (const delay of delays) {
    if (delay > 0) await wait(delay)
    try {
      return await loadXlsx()
    } catch (err) {
      lastError = err
      xlsxPromise = null
    }
  }
  throw lastError ?? new Error('Modul Excel gagal dimuat.')
}
