import { useQuery } from '@tanstack/react-query'
import { queryKeys } from '@/constants/queryKeys'
import { getMonitoringSheet, listMonitoringPeriods } from './monitoringNilaiService'

export function useMonitoringPeriods(profile) {
  return useQuery({
    queryKey: queryKeys.monitoringNilai.periods(profile?.id, profile?.role),
    queryFn: () => listMonitoringPeriods(profile),
    enabled: Boolean(profile?.id),
  })
}

export function useMonitoringSheet(period) {
  return useQuery({
    queryKey: queryKeys.monitoringNilai.sheet(period?.id),
    queryFn: () => getMonitoringSheet({ periodId: period.id, className: period.class_name }),
    enabled: Boolean(period?.id && period?.class_name),
  })
}
