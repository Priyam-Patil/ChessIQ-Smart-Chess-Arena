import { describe, expect, it } from 'vitest';
import { StockfishClient, type WorkerFactory } from './stockfish';

class FakeWorker {
  onmessage: ((event: MessageEvent<string>) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  messages: string[] = [];
  postMessage(message: string) {
    this.messages.push(message);
    if (message === 'uci') queueMicrotask(() => this.send('uciok'));
    if (message === 'isready') queueMicrotask(() => this.send('readyok'));
    if (message.startsWith('go '))
      queueMicrotask(() => this.send('bestmove e2e4'));
  }
  send(data: string) {
    this.onmessage?.({ data } as MessageEvent<string>);
  }
  terminate() {}
}

describe('StockfishClient UCI bridge', () => {
  it('initializes UCI, applies difficulty and returns a best move', async () => {
    const fake = new FakeWorker();
    const client = new StockfishClient(
      () => fake as unknown as ReturnType<WorkerFactory>,
    );
    const result = await client.search('start-fen', 'easy');
    expect(result?.bestMove).toBe('e2e4');
    expect(fake.messages).toContain('uci');
    expect(fake.messages).toContain('setoption name Skill Level value 4');
    expect(fake.messages).toContain('position fen start-fen');
    client.terminate();
  });

  it('sends the full UCI move history and can cancel a search', async () => {
    const fake = new FakeWorker();
    fake.postMessage = function (message: string) {
      this.messages.push(message);
      if (message === 'uci') queueMicrotask(() => this.send('uciok'));
      if (message === 'isready') queueMicrotask(() => this.send('readyok'));
      if (message === 'stop') queueMicrotask(() => this.send('bestmove e7e5'));
    };
    const client = new StockfishClient(
      () => fake as unknown as ReturnType<WorkerFactory>,
    );
    const pending = client.search('fen', 'medium', ['e2e4', 'e7e5']);
    await new Promise((resolve) => setTimeout(resolve, 0));
    const cancel = client.cancel();
    expect(await pending).toBeNull();
    await cancel;
    expect(fake.messages).toContain('position startpos moves e2e4 e7e5');
    client.terminate();
  });

  it('parses multiple UCI output lines in one worker message', async () => {
    const fake = new FakeWorker();
    fake.postMessage = function (message: string) {
      this.messages.push(message);
      if (message === 'uci')
        queueMicrotask(() => this.send('Stockfish 19 ready\nuciok\n'));
      if (message === 'isready')
        queueMicrotask(() => this.send('info string ready\nreadyok\n'));
      if (message.startsWith('go '))
        queueMicrotask(() =>
          this.send(
            'info depth 4 score cp 12 pv e2e4\nbestmove e2e4 ponder e7e5\n',
          ),
        );
    };
    const client = new StockfishClient(
      () => fake as unknown as ReturnType<WorkerFactory>,
    );
    expect((await client.search('fen', 'beginner'))?.bestMove).toBe('e2e4');
    client.terminate();
  });
});
