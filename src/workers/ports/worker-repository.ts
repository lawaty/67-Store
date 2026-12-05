export type WorkerRecord = {
  key: string
  label: string
  intervalSeconds: number
  enabled: boolean
  config: unknown | null
  lastRunAt: Date | null
  lastStatus: string | null
  lastDurationMs: number | null
  lastError: string | null
  nextRunAt: Date | null
}

export type WorkerRunRecord = {
  id: string
  workerKey: string
  startedAt: Date
  finishedAt: Date | null
  status: string
  durationMs: number | null
  summary: unknown | null
  error: string | null
}

export type WorkerLogRecord = {
  id: string
  runId: string
  at: Date
  level: string
  message: string
  context: unknown | null
}

export type WorkerUpdate = {
  intervalSeconds?: number
  enabled?: boolean
  config?: unknown | null
  lastRunAt?: Date | null
  lastStatus?: string | null
  lastDurationMs?: number | null
  lastError?: string | null
  nextRunAt?: Date | null
}

export type WorkerSettingsUpdate = {
  intervalSeconds: number
  enabled: boolean
}

export type WorkerSeriesSettingsUpdate = {
  key: string
  windowSeconds?: number
  retentionSeconds?: number
  enabled: boolean
}

export interface WorkerRepository {
  list(): Promise<WorkerRecord[]>
  listDue(now: Date): Promise<WorkerRecord[]>
  get(key: string): Promise<WorkerRecord | null>
  update(key: string, patch: WorkerUpdate): Promise<void>
  startRun(workerKey: string, startedAt: Date): Promise<WorkerRunRecord>
  finishRun(
    runId: string,
    data: {
      finishedAt: Date
      status: string
      durationMs: number | null
      summary?: unknown | null
      error?: string | null
    },
  ): Promise<void>
  log(
    runId: string,
    entry: { level: string; message: string; context?: unknown | null },
  ): Promise<WorkerLogRecord>
  listRuns(workerKey: string, limit: number): Promise<WorkerRunRecord[]>
  listLogs(runId: string, limit: number): Promise<WorkerLogRecord[]>
  acquireLease(key: string, now: Date, until: Date): Promise<boolean>
  releaseLease(key: string, lockedUntil: Date): Promise<void>
  failStaleRuns(before: Date): Promise<number>
  saveSettings(input: {
    key: string
    worker: WorkerSettingsUpdate
    series?: WorkerSeriesSettingsUpdate
  }): Promise<void>
}
