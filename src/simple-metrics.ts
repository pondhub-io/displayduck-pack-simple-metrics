import { listen, type UnlistenFn } from '@tauri-apps/api/event';
import { JustGage } from 'justgage';
import {
  invokeBackendCommand,
  signal,
  type WidgetContext,
  type WidgetPayload,
  type WritableSignal,
} from '@displayduck/base';

type MetricType = 'cpu' | 'memory' | 'gpu';

type MetricsConfig = {
  metricType?: MetricType | string;
  showValue?: boolean;
  interval?: number;
};

type SystemMetrics = {
  cpuPercent?: number;
  gpuPercent?: number;
  memoryUsedPercent?: number;
  memoryUsedBytes?: number;
  memoryTotalBytes?: number;
};

type SharedMetricsState = { references: number; intervalMs: number };

const globalScope = globalThis as typeof globalThis & {
  __displayduckSimpleMetrics?: SharedMetricsState;
};
const sharedMetrics = globalScope.__displayduckSimpleMetrics ?? { references: 0, intervalMs: 1000 };
globalScope.__displayduckSimpleMetrics = sharedMetrics;

const readConfig = (payload: WidgetPayload): MetricsConfig => {
  const config = payload.config;
  return config && typeof config === 'object' ? config as MetricsConfig : {};
};

const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value));

const formatMetric = (value: number): string => `${Math.round(clamp(value, 0, 100))}%`;

export class DisplayDuckWidget {
  public readonly config: WritableSignal<MetricsConfig>;
  public readonly metricType: WritableSignal<MetricType>;
  public readonly showValue: WritableSignal<boolean>;
  public readonly interval: WritableSignal<number>;
  public readonly gaugeMax: WritableSignal<number> = signal(100);
  public readonly gaugeValue: WritableSignal<number> = signal(0);
  public readonly primaryValue: WritableSignal<string> = signal('--');
  public readonly secondaryValue: WritableSignal<string> = signal('');

  private unlisten: UnlistenFn | null = null;
  private acquiredStream = false;
  private destroyed = false;
  private gaugeHost: HTMLElement | null = null;
  private gauge: JustGage | null = null;
  private hasCreatedGauge = false;
  private lastGaugeValue = 0;
  private pendingGaugeFromValue = 0;

  public constructor(private readonly ctx: WidgetContext) {
    const payload = ctx.payload ?? {};
    this.config = signal(readConfig(payload));
    this.metricType = signal(this.readMetricType(this.config(), payload));
    this.showValue = signal(this.config().showValue !== false);
    this.interval = signal(this.readInterval(this.config()));
  }

  public async onInit(): Promise<void> {
    // The compiler normally invokes afterRender after the template is mounted.
    // Initialize explicitly as well so the gauge is present when this pack is
    // hosted by a runtime that only invokes the basic widget lifecycle hooks.
    this.afterRender();
    try {
      const unlisten = await listen<SystemMetrics>('system-metrics-updated', (event) => {
        this.applyMetrics(event.payload ?? {});
      });
      if (this.destroyed) {
        unlisten();
        return;
      }
      this.unlisten = unlisten;
      sharedMetrics.references += 1;
      this.acquiredStream = true;
      await this.ensureStream();
    } catch (error) {
      console.error('[DisplayDuck Simple Metrics] failed to start metrics stream', error);
    }
  }

  public onUpdate(payload: WidgetPayload): void {
    const next = readConfig(payload ?? {});
    const previousInterval = this.interval();
    this.config.set(next);
    this.metricType.set(this.readMetricType(next, payload));
    this.showValue.set(next.showValue !== false);
    this.interval.set(this.readInterval(next));
    if (previousInterval !== this.interval()) void this.ensureStream();
  }

  public onDestroy(): void {
    this.destroyed = true;
    this.gauge?.destroy();
    this.gauge = null;
    this.gaugeHost = null;
    this.hasCreatedGauge = false;
    this.lastGaugeValue = 0;
    this.pendingGaugeFromValue = 0;
    this.unlisten?.();
    this.unlisten = null;
    if (this.acquiredStream) {
      sharedMetrics.references = Math.max(0, sharedMetrics.references - 1);
      this.acquiredStream = false;
      if (sharedMetrics.references === 0) {
        void invokeBackendCommand('stop_system_metrics_stream').catch((error) => {
          console.warn('[DisplayDuck Simple Metrics] failed to stop metrics stream', error);
        });
      }
    }
  }

  public afterRender(): void {
    const host = this.ctx.mount.querySelector<HTMLElement>('[data-metric-gauge]');
    if (!host) {
      this.gauge?.destroy();
      this.gauge = null;
      this.gaugeHost = null;
      return;
    }

    if (
      host !== this.gaugeHost ||
      !this.gauge ||
      !host.querySelector('svg')
    ) {
      const hadGauge = this.hasCreatedGauge;
      this.gauge?.destroy();
      this.gaugeHost = host;
      this.gauge = new JustGage({
        parentNode: host,
        value: hadGauge ? this.pendingGaugeFromValue : this.gaugeValue(),
        min: 0,
        max: this.gaugeMax(),
        relativeGaugeSize: true,
        donut: false,
        gaugeColor: '#ffffff33',
        levelColors: [this.getPrimaryColor(host)],
        noGradient: true,
        hideValue: true,
        hideMinMax: true,
        showMinMax: false,
        // Only animate the initial mount. If the template host is recreated
        // during a signal update, start at the last known value instead of
        // animating the gauge from zero again.
        startAnimationTime: this.hasCreatedGauge ? 0 : 250,
        refreshAnimationTime: 500,
        refreshAnimationType: '<>',
        gaugeWidthScale: 0.4,
        showInnerShadow: false
      });
      this.hasCreatedGauge = true;
      if (hadGauge) {
        this.gauge.refresh(this.gaugeValue(), this.gaugeMax());
      }
      this.pendingGaugeFromValue = this.gaugeValue();
      this.lastGaugeValue = this.gaugeValue();
      return;
    }

  }

  public gaugePercent(): number {
    const max = this.gaugeMax();
    return max > 0 ? clamp((this.gaugeValue() / max) * 100, 0, 100) : 0;
  }

  public iconClass(): string {
    switch (this.metricType()) {
      case 'memory': return 'fas fa-memory';
      case 'gpu': return 'fas fa-display';
      default: return 'fas fa-microchip';
    }
  }

  private async ensureStream(): Promise<void> {
    if (this.destroyed || !this.acquiredStream) return;
    const intervalMs = Math.max(250, Math.round(this.interval()));
    sharedMetrics.intervalMs = intervalMs;
    try {
      await invokeBackendCommand('start_system_metrics_stream', { intervalMs });
    } catch (error) {
      console.error('[DisplayDuck Simple Metrics] failed to update metrics stream', error);
    }
  }

  private applyMetrics(metrics: SystemMetrics): void {
    const previousValue = this.lastGaugeValue;

    switch (this.metricType()) {
      case 'memory': {
        const percent = Number(metrics.memoryUsedPercent ?? 0);
        this.gaugeMax.set(100);
        this.gaugeValue.set(percent);
        this.primaryValue.set(formatMetric(percent));
        this.secondaryValue.set(`of ${this.formatTotalMemory(Number(metrics.memoryTotalBytes ?? 0))}`);
        break;
      }
      case 'gpu': {
        const percent = Number(metrics.gpuPercent ?? 0);
        this.gaugeMax.set(100);
        this.gaugeValue.set(percent);
        this.primaryValue.set(formatMetric(percent));
        this.secondaryValue.set('GPU');
        break;
      }
      default: {
        const percent = Number(metrics.cpuPercent ?? 0);
        this.gaugeMax.set(100);
        this.gaugeValue.set(percent);
        this.primaryValue.set(formatMetric(percent));
        this.secondaryValue.set('CPU');
      }
    }

    this.pendingGaugeFromValue = previousValue;
    this.lastGaugeValue = this.gaugeValue();
    this.refreshGauge();
  }

  private refreshGauge(): void {
    if (!this.gauge || !this.gaugeHost?.isConnected) {
      return;
    }

    this.gauge.refresh(this.gaugeValue(), this.gaugeMax());
  }

  private readMetricType(config: MetricsConfig, payload?: WidgetPayload): MetricType {
    // The metricType setting is hidden and older placements may have stored
    // the CPU default for every metric widget. The pack/widget id is the
    // authoritative variant, so use it before reading the persisted value.
    const identity = [payload?.id, payload?.name]
      .filter((value): value is string => typeof value === 'string')
      .join(' ')
      .toLowerCase();

    if (identity.includes('memory')) return 'memory';
    if (identity.includes('gpu')) return 'gpu';
    if (identity.includes('cpu')) return 'cpu';

    return config.metricType === 'memory' || config.metricType === 'gpu'
      ? config.metricType
      : 'cpu';
  }

  private readInterval(config: MetricsConfig): number {
    const value = Number(config.interval ?? 1000);
    return Number.isFinite(value) && value > 0 ? Math.max(250, Math.round(value)) : 1000;
  }

  private formatTotalMemory(bytes: number): string {
    const mb = bytes / (1024 * 1024);
    if (mb >= 1024 * 1024) return `${(mb / (1024 * 1024)).toFixed(2)} TB`;
    if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`;
    return `${mb.toFixed(0)} MB`;
  }

  private getPrimaryColor(host: HTMLElement): string {
    return getComputedStyle(host).getPropertyValue('--color-primary').trim() || '#ffffff';
  }

}
