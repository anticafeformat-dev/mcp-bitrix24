import readline from "node:readline";

export type LineHandler = (line: string) => void;

export class StdioTransport {
  private started: boolean;

  public constructor() {
    this.started = false;
  }

  public start(onLine: LineHandler): void {
    if (this.started) {
      return;
    }
    this.started = true;
    const rl: readline.Interface = readline.createInterface({
      input: process.stdin,
      crlfDelay: Infinity
    });
    rl.on("line", (line: string) => {
      onLine(line);
    });
    rl.on("close", () => {});
  }

  public send(message: unknown): void {
    const payload: string = JSON.stringify(message);
    process.stdout.write(payload + "\n");
  }
}
