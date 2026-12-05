export type TrackingSeriesRecord = {
  key: string
  kind: string
  windowSeconds: number
  retentionSeconds: number
  enabled: boolean
}

export type TrackingWindowRecord = {
  seriesKey: string
  subjectKey: string
  windowStart: Date
  windowSeconds: number
  minValue: number
  maxValue: number
  avgValue: number
  currentValue: number
  sampleCount: number
  sampleWeight: number
  metadata: unknown | null
  updatedAt: Date
}

export type RecordSampleInput = {
  seriesKey: string
  subjectKey?: string
  windowStart: Date
  windowSeconds: number
  value: number
  weight?: number
  metadata?: unknown
  /**
   * When minValue, maxValue, and avgValue are all present, the repository
   * records a range observation via recordRange (using value as current and
   * weight as the range weight). Otherwise it records a single value via recordSample.
   */
  minValue?: number
  maxValue?: number
  avgValue?: number
}

export type ListWindowsInput = {
  seriesKey: string
  subjectKey?: string
  from: Date
  to: Date
}

export type ListSeriesWindowsInput = {
  seriesKey: string
  from: Date
  to: Date
}

export interface TrackingRepository {
  getSeries(key: string): Promise<TrackingSeriesRecord | null>
  listSeries(): Promise<TrackingSeriesRecord[]>
  updateSeries(
    key: string,
    patch: { windowSeconds?: number; retentionSeconds?: number; enabled?: boolean },
  ): Promise<TrackingSeriesRecord>
  recordSample(input: RecordSampleInput): Promise<TrackingWindowRecord>
  listWindows(input: ListWindowsInput): Promise<TrackingWindowRecord[]>
  listSeriesWindows(input: ListSeriesWindowsInput): Promise<TrackingWindowRecord[]>
  latestWindow(input: { seriesKey: string; subjectKey?: string }): Promise<TrackingWindowRecord | null>
  prune(input: { seriesKey: string; before: Date }): Promise<number>
}
