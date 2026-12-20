import type { Difficulty } from '../chess/computer';
import { difficulties } from '../chess/computer';

export type EngineResult = {
  bestMove: string | null;
  scoreCp: number | null;
  scoreMate: number | null;
  depth: number;
  principalVariation: string[];
};
type WorkerPort = Pick<Worker, 'postMessage' | 'terminate'> & {
  onmessage: ((event: MessageEvent<string>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
};
type Search = {
  resolve: (result: EngineResult | null) => void;
  reject: (error: Error) => void;
  cancelled: boolean;
  info: EngineResult;
};
export type WorkerFactory = () => WorkerPort;

export class StockfishClient {
  private worker: WorkerPort;
  private readyPromise: Promise<void>;
  private resolveReady!: () => void;
  private rejectReady!: (error: Error) => void;
  private readyState = false;
  private failed: Error | null = null;
  private terminated = false;
  private active: Search | null = null;
  private generation = 0;
  private queue: Promise<void> = Promise.resolve();

  constructor(factory: WorkerFactory = browserWorker) {
    this.worker = factory();
    this.readyPromise = new Promise((resolve, reject) => {
      this.resolveReady = resolve;
      this.rejectReady = reject;
    });
    void this.readyPromise.catch(() => undefined);
    this.worker.onmessage = (event) => this.onMessage(String(event.data));
    this.worker.onerror = (event) =>
      this.onError(event.message || 'Stockfish worker failed to load.');
    this.worker.postMessage('uci');
  }

  private onMessage(message: string) {
    for (const output of message.split(/\r?\n/)) {
      const line = output.trim();
      if (line) this.processLine(line);
    }
  }

  private processLine(line: string) {
    if (line === 'uciok') {
      this.worker.postMessage('setoption name Threads value 1');
      this.worker.postMessage('setoption name Hash value 16');
      this.worker.postMessage('isready');
      return;
    }
    if (line === 'readyok') {
      this.readyState = true;
      this.resolveReady();
      return;
    }
    const search = this.active;
    if (!search) return;
    const depth = line.match(/\bdepth (\d+)/)?.[1];
    const score = line.match(/\bscore cp (-?\d+)/)?.[1];
    const mate = line.match(/\bscore mate (-?\d+)/)?.[1];
    const pv = line.match(/\bpv ((?:[a-h][1-8][a-h][1-8][qrbn]?\s*)+)/)?.[1];
    if (depth) search.info.depth = Number(depth);
    if (score) search.info.scoreCp = Number(score);
    if (mate) search.info.scoreMate = Number(mate);
    if (pv) search.info.principalVariation = pv.trim().split(/\s+/);
    const best = line.match(/^bestmove (\S+)/)?.[1];
    if (best) {
      this.active = null;
      search.resolve(
        search.cancelled
          ? null
          : { ...search.info, bestMove: best === '(none)' ? null : best },
      );
    }
  }

  private onError(message: string) {
    const error = new Error(message);
    this.failed = error;
    this.rejectReady(error);
    if (this.active) {
      this.active.reject(error);
      this.active = null;
    }
  }

  async search(
    fen: string,
    difficulty: Difficulty,
    moves: string[] = [],
    maxMoveTime?: number,
  ): Promise<EngineResult | null> {
    if (this.terminated)
      throw new Error('Stockfish worker has been terminated.');
    const generation = this.generation;
    const run = this.queue.then(async () => {
      await this.readyPromise;
      if (generation !== this.generation) return null;
      if (this.failed) throw this.failed;
      const settings = difficulties[difficulty];
      const result = new Promise<EngineResult | null>((resolve, reject) => {
        this.active = {
          resolve,
          reject,
          cancelled: false,
          info: {
            bestMove: null,
            scoreCp: null,
            scoreMate: null,
            depth: 0,
            principalVariation: [],
          },
        };
        this.worker.postMessage(
          `setoption name Skill Level value ${settings.skill}`,
        );
        this.worker.postMessage(
          moves.length
            ? `position startpos moves ${moves.join(' ')}`
            : `position fen ${fen}`,
        );
        this.worker.postMessage(
          `go depth ${settings.depth} movetime ${Math.max(50, Math.min(settings.moveTime, maxMoveTime ?? settings.moveTime))}`,
        );
      });
      return result;
    });
    this.queue = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  async cancel(): Promise<void> {
    this.generation += 1;
    const current = this.active;
    if (!current) return;
    current.cancelled = true;
    this.worker.postMessage('stop');
    await new Promise<void>((resolve) => {
      const poll = () => {
        if (this.active !== current) resolve();
        else setTimeout(poll, 4);
      };
      poll();
    });
  }

  terminate() {
    if (this.terminated) return;
    this.terminated = true;
    this.generation += 1;
    if (!this.readyState) this.resolveReady();
    if (this.active) {
      this.active.resolve(null);
      this.active = null;
    }
    this.worker.postMessage('quit');
    this.worker.terminate();
  }

  get isTerminated() {
    return this.terminated;
  }

  get ready() {
    return this.readyState;
  }
}

function browserWorker(): WorkerPort {
  const url = new URL(
    `${import.meta.env.BASE_URL}engine/stockfish-19-lite-single.js`,
    window.location.href,
  );
  return new Worker(url) as unknown as WorkerPort;
}
