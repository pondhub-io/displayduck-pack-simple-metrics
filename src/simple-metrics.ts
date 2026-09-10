import {
  signal,
  Widget,
  type SystemMetricsPayload,
  type WidgetConfigValues,
  type WritableSignal,
} from '@displayduck/base';

type MetricType = 'cpu' | 'memory' | 'gpu';

type MetricsConfig = WidgetConfigValues & {
  metricType?: MetricType | string;
  showValue?: boolean;
  interval?: number;
};

const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value));

const formatMetric = (value: number): string => `${Math.round(clamp(value, 0, 100))}%`;

// r=45 circle (matches the SVG in simple-metrics.html) -- circumference is
// the full stroke-dasharray; stroke-dashoffset shrinks as percent rises.
const GAUGE_CIRCUMFERENCE = 2 * Math.PI * 45;

export class DisplayDuckWidget extends Widget<MetricsConfig> {
  public readonly gaugeMax: WritableSignal<number> = signal(100);
  public readonly gaugeValue: WritableSignal<number> = signal(0);
  public readonly primaryValue: WritableSignal<string> = signal('--');
  public readonly secondaryValue: WritableSignal<string> = signal('');

  private unsubscribeMetrics: (() => void) | null = null;
  private previousInterval = 0;

  public onInit(): void {
    this.previousInterval = this.readInterval();
    this.unsubscribeMetrics = this.metrics.subscribe(this.previousInterval, (metrics) => {
      this.applyMetrics(metrics);
    });
  }

  public onUpdate(): void {
    const nextInterval = this.readInterval();
    if (nextInterval !== this.previousInterval) {
      this.previousInterval = nextInterval;
      this.unsubscribeMetrics?.();
      this.unsubscribeMetrics = this.metrics.subscribe(nextInterval, (metrics) => {
        this.applyMetrics(metrics);
      });
    }
  }

  public onDestroy(): void {
    this.unsubscribeMetrics?.();
    this.unsubscribeMetrics = null;
  }

  public showValue(): boolean {
    return this.config.showValue !== false;
  }

  public gaugeStrokeDashoffset(): number {
    const max = this.gaugeMax();
    const percent = max > 0 ? clamp((this.gaugeValue() / max) * 100, 0, 100) : 0;
    return GAUGE_CIRCUMFERENCE * (1 - percent / 100);
  }

  public iconClass(): string {
    switch (this.readMetricType()) {
      case 'memory': return 'fas fa-memory';
      case 'gpu': return 'fas fa-display';
      default: return 'fas fa-microchip';
    }
  }

  private applyMetrics(metrics: SystemMetricsPayload): void {
    switch (this.readMetricType()) {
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
  }

  private readMetricType(): MetricType {
    // The metricType setting is hidden and older placements may have stored
    // the CPU default for every metric widget. The pack/widget id is the
    // authoritative variant, so use it before reading the persisted value.
    const identity = [this.payload['id'], this.payload['name']]
      .filter((value): value is string => typeof value === 'string')
      .join(' ')
      .toLowerCase();

    if (identity.includes('memory')) return 'memory';
    if (identity.includes('gpu')) return 'gpu';
    if (identity.includes('cpu')) return 'cpu';

    const config = this.config;
    return config.metricType === 'memory' || config.metricType === 'gpu'
      ? config.metricType
      : 'cpu';
  }

  private readInterval(): number {
    const value = Number(this.config.interval ?? 1000);
    return Number.isFinite(value) && value > 0 ? Math.max(250, Math.round(value)) : 1000;
  }

  private formatTotalMemory(bytes: number): string {
    const mb = bytes / (1024 * 1024);
    if (mb >= 1024 * 1024) return `${(mb / (1024 * 1024)).toFixed(2)} TB`;
    if (mb >= 1024) return `${(mb / 1024).toFixed(1)} GB`;
    return `${mb.toFixed(0)} MB`;
  }
}
