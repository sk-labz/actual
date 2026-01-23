import { spawn, type ChildProcess } from 'node:child_process';
import { EventEmitter } from 'node:events';

const TUNNEL_START_TIMEOUT = 30000;
const URL_PATTERN = /https?:\/\/[^\s]*\.trycloudflare\.com/;

class TunnelManager extends EventEmitter {
  private process: ChildProcess | null = null;
  private _url: string | null = null;
  private starting = false;

  get url(): string | null {
    return this._url;
  }

  get isRunning(): boolean {
    return this.process !== null && !this.process.killed;
  }

  async start(localPort: number): Promise<string> {
    if (this.isRunning && this._url) {
      return this._url;
    }

    if (this.starting) {
      throw new Error('Tunnel is already starting');
    }

    this.starting = true;

    return new Promise<string>((resolve, reject) => {
      const cloudflaredBin = process.env.CLOUDFLARED_PATH || 'cloudflared';
      const proc = spawn(
        cloudflaredBin,
        ['tunnel', '--url', `http://localhost:${localPort}`],
        { stdio: ['pipe', 'pipe', 'pipe'] },
      );

      this.process = proc;
      let stderrBuffer = '';
      let resolved = false;

      const onData = (data: Buffer) => {
        stderrBuffer += data.toString();
        const match = stderrBuffer.match(URL_PATTERN);
        if (match && !resolved) {
          resolved = true;
          this._url = match[0];
          this.starting = false;
          this.emit('url', this._url);
          resolve(this._url);
        }
      };

      // cloudflared prints the URL to stderr
      proc.stderr?.on('data', onData);
      proc.stdout?.on('data', onData);

      proc.on('error', (err: Error) => {
        this.starting = false;
        this._url = null;
        this.process = null;
        this.emit('error', err);
        if (!resolved) {
          resolved = true;
          reject(
            new Error(
              `Failed to start cloudflared: ${err.message}. Is cloudflared installed?`,
            ),
          );
        }
      });

      proc.on('exit', (code: number | null) => {
        this._url = null;
        this.process = null;
        this.starting = false;
        this.emit('stopped', code);
        if (!resolved) {
          resolved = true;
          reject(new Error(`cloudflared exited with code ${code}`));
        }
      });

      setTimeout(() => {
        if (!resolved) {
          resolved = true;
          this.starting = false;
          reject(new Error('Tunnel start timed out after 30s'));
          this.stop();
        }
      }, TUNNEL_START_TIMEOUT);
    });
  }

  stop(): void {
    if (this.process) {
      this.process.kill('SIGTERM');
      this.process = null;
      this._url = null;
      this.starting = false;
    }
  }

  healthCheck(): boolean {
    return this.isRunning && this._url !== null;
  }
}

// Singleton
export const tunnelManager = new TunnelManager();

// Clean up on process exit
process.on('exit', () => tunnelManager.stop());
process.on('SIGINT', () => {
  tunnelManager.stop();
  process.exit(0);
});
process.on('SIGTERM', () => {
  tunnelManager.stop();
  process.exit(0);
});
