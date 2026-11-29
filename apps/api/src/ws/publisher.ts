import {
  collectSystemMetrics,
  toDeviceMetricsBroadcast,
  type DeviceMetricsBroadcast,
} from "./system-metrics";

const METRICS_PUBLISH_INTERVAL_MS = 5000;

export type MetricsBroadcaster = {
  broadcastDeviceMetrics: (metrics: DeviceMetricsBroadcast) => void;
};

export type MetricsPublisher = {
  startPublishing: () => void;
  stopPublishing: () => void;
  isPublishing: () => boolean;
};

export function createMetricsPublisher(
  broadcaster: MetricsBroadcaster,
  hasActiveSubscribers: () => boolean,
  logPublisherEvent: (message: string) => void
): MetricsPublisher {
  let isPublishingActive = false;
  let publishTimer: NodeJS.Timeout | null = null;

  async function publishMetrics(): Promise<void> {
    if (!isPublishingActive || !hasActiveSubscribers()) {
      return;
    }
    const snapshot = await collectSystemMetrics();
    const broadcastPayload = toDeviceMetricsBroadcast(snapshot);
    broadcaster.broadcastDeviceMetrics(broadcastPayload);
    logPublisherEvent(`metrics published for device ${broadcastPayload.deviceId}`);
  }

  function startPublishing(): void {
    if (isPublishingActive) {
      return;
    }
    isPublishingActive = true;
    publishMetrics();
    publishTimer = setInterval(publishMetrics, METRICS_PUBLISH_INTERVAL_MS);
    publishTimer.unref();
  }

  function stopPublishing(): void {
    isPublishingActive = false;
    if (publishTimer !== null) {
      clearInterval(publishTimer);
      publishTimer = null;
    }
  }

  return {
    startPublishing,
    stopPublishing,
    isPublishing: () => isPublishingActive,
  };
}
