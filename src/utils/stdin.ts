export interface StdinFeed {
  password: string;
  values: string[];
}

export function parseStdin(raw: string): StdinFeed {
  const [password = "", ...rest] = raw.split(/\r?\n/);
  return { password, values: rest.filter((line) => line.length > 0) };
}

export class StdinSource {
  private password: string | undefined;
  private values: string[] = [];

  load(raw: string): void {
    const feed = parseStdin(raw);
    this.password = feed.password;
    this.values = feed.values;
  }

  get active(): boolean {
    return this.password !== undefined;
  }

  takePassword(): string {
    return this.password ?? "";
  }

  takeValue(): string | undefined {
    return this.values.shift();
  }

  clear(): void {
    this.password = undefined;
    this.values = [];
  }
}
