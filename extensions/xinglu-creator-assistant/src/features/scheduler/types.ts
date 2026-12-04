import type { ExtensionConfig, PlatformKey } from '../../shared/config';

export interface TargetDateTime {
  now: Date;
  target: Date;
  isNextMonth: boolean;
  year: string;
  month: string;
  day: string;
  dayNum: number;
  hour: string;
  minute: string;
  dateStr: string;
  dateSlashStr: string;
  timeStr: string;
  fullStr: string;
  fullSlashStr: string;
}

export interface AdapterTargetBase {
  anchor: HTMLElement;
}

export interface SchedulerAdapter<TTarget extends AdapterTargetBase = AdapterTargetBase> {
  key: PlatformKey;
  name: string;
  match: () => boolean;
  findTarget: () => TTarget | null;
  apply: (target: TTarget, dt: TargetDateTime, config: ExtensionConfig) => Promise<boolean>;
}
