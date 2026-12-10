export type RedisAdapterOptions = {
  redisUrl: string;
  channel?: string;
  logger?: Pick<Console, 'warn' | 'error'>;
};

type RedisLike = {
  publish: (...args: any[]) => any;
  subscribe: (...args: any[]) => any;
  on: (...args: any[]) => any;
  duplicate?: () => RedisLike;
  quit?: () => any;
};

export class RedisAdapter {
  private readonly redisUrl: string;
  private readonly channel: string;
  private readonly logger: Pick<Console, 'warn' | 'error'>;
  private publisher: RedisLike | null = null;
  private subscriber: RedisLike | null = null;
  private messageHandler: ((payload: string) => void) | null = null;
  private ready = false;

  constructor({ redisUrl, channel = 'tramvai:realtime-sync', logger = console }: RedisAdapterOptions) {
    if (!redisUrl) {
      throw new Error('[realtime-sync] Redis URL is required');
    }
    this.redisUrl = redisUrl;
    this.channel = channel;
    this.logger = logger;
  }

  async connect(): Promise<void> {
    if (this.ready) {
      return;
    }

    let RedisCtor: any;
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      RedisCtor = require('ioredis');
      RedisCtor = RedisCtor?.default ?? RedisCtor;
    } catch (error) {
      throw new Error('[realtime-sync] ioredis is required but could not be loaded');
    }

    try {
      const publisher = new RedisCtor(this.redisUrl) as RedisLike;
      const subscriber = (publisher.duplicate ? publisher.duplicate() : new RedisCtor(this.redisUrl)) as RedisLike;
      this.publisher = publisher;
      this.subscriber = subscriber;

      subscriber.on('message', (_channel: string, payload: string) => {
        if (_channel !== this.channel) return;
        this.messageHandler?.(payload);
      });

      subscriber.on('error', (error: unknown) => {
        this.logger.error('[realtime-sync] Redis subscriber error', error);
      });
      publisher.on('error', (error: unknown) => {
        this.logger.error('[realtime-sync] Redis publisher error', error);
      });

      await (subscriber as any).subscribe(this.channel);
      this.ready = true;
    } catch (error) {
      this.ready = false;
      await this.close().catch(() => undefined);
      throw new Error(
        `[realtime-sync] Failed to connect to Redis at "${this.redisUrl}": ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }
  }

  onMessage(handler: (payload: string) => void) {
    this.messageHandler = handler;
  }

  async publish(payload: string): Promise<void> {
    if (!this.ready || !this.publisher) {
      throw new Error('[realtime-sync] Redis adapter is not connected');
    }
    await (this.publisher as any).publish(this.channel, payload);
  }

  async close(): Promise<void> {
    this.ready = false;
    const tasks: Promise<unknown>[] = [];
    if (this.subscriber) {
      tasks.push(Promise.resolve((this.subscriber as any).quit?.()));
      this.subscriber = null;
    }
    if (this.publisher) {
      tasks.push(Promise.resolve((this.publisher as any).quit?.()));
      this.publisher = null;
    }
    this.messageHandler = null;
    await Promise.allSettled(tasks);
  }
}
