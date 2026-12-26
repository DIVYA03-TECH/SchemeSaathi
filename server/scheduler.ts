import {
  isSourceSyncLocked,
  syncRegisteredSource,
} from './officialIngestion.ts';
import {
  expirePastDeadlineOpportunities,
  listSources,
} from './store.ts';

export interface SchedulerSummary {
  attempted: number;
  succeeded: number;
  skipped_locked: number;
  failed: number;
  expired_marked: number;
  checked_at: string;
}

class ExpressIngestionScheduler {
  private timer: ReturnType<typeof setInterval> | null = null;
  private running = false;
  private lastTickAt: string | null = null;
  private lastSummary: SchedulerSummary | null = null;
  private checkIntervalSeconds = 300;

  start(intervalSeconds = 300): void {
    if (process.env.PORTAL_SCHEDULER_ENABLED === 'false') {
      return;
    }
    this.checkIntervalSeconds = Math.max(30, intervalSeconds);
    if (this.timer) return;

    this.running = true;
    // Run expiry pass immediately on boot without hitting external portals unexpectedly
    try {
      expirePastDeadlineOpportunities();
    } catch {
      // Safe boot
    }

    this.timer = setInterval(() => {
      void this.runDueSourcesOnce({ forceAll: false });
    }, this.checkIntervalSeconds * 1000);
    if (typeof this.timer.unref === 'function') {
      this.timer.unref();
    }
  }

  stop(): void {
    this.running = false;
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  async runDueSourcesOnce(options?: {
    forceAll?: boolean;
    syncExecutor?: typeof syncRegisteredSource;
  }): Promise<SchedulerSummary> {
    const forceAll = options?.forceAll ?? false;
    const executor = options?.syncExecutor ?? syncRegisteredSource;
    const nowMs = Date.now();
    const expiredMarked = expirePastDeadlineOpportunities();
    const sources = listSources().filter(
      (s) => s.active && s.access_status !== 'access_restricted',
    );

    let attempted = 0;
    let succeeded = 0;
    let skippedLocked = 0;
    let failed = 0;

    for (const src of sources) {
      if (!forceAll && src.last_fetched_at) {
        const lastMs = Date.parse(src.last_fetched_at);
        const intervalMs = (src.sync_interval_minutes || 1440) * 60 * 1000;
        if (!Number.isNaN(lastMs) && nowMs - lastMs < intervalMs) {
          continue;
        }
      }

      if (isSourceSyncLocked(src.id)) {
        skippedLocked += 1;
        continue;
      }

      attempted += 1;
      try {
        await executor(src.id, {
          triggerType: forceAll ? 'manual' : 'scheduled',
        });
        succeeded += 1;
      } catch (err) {
        const code = (err as Error & { statusCode?: number }).statusCode;
        if (code === 409) {
          skippedLocked += 1;
        } else {
          failed += 1;
        }
      }
    }

    const summary: SchedulerSummary = {
      attempted,
      succeeded,
      skipped_locked: skippedLocked,
      failed,
      expired_marked: expiredMarked,
      checked_at: new Date(nowMs).toISOString(),
    };
    this.lastTickAt = summary.checked_at;
    this.lastSummary = summary;
    return summary;
  }

  getStatus(): {
    enabled: boolean;
    running: boolean;
    check_interval_seconds: number;
    last_tick_at: string | null;
    last_summary: SchedulerSummary | null;
  } {
    return {
      enabled: process.env.PORTAL_SCHEDULER_ENABLED !== 'false',
      running: this.running,
      check_interval_seconds: this.checkIntervalSeconds,
      last_tick_at: this.lastTickAt,
      last_summary: this.lastSummary,
    };
  }
}

export const ingestionScheduler = new ExpressIngestionScheduler();
