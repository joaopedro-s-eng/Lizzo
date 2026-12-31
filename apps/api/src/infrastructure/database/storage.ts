// Interface mínima usada pelos três endpoints em ambos os ambientes.
export interface Statement {
  bind(...values: (string | number | null)[]): Statement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<{ meta: { changes: number } }>;
}

export interface Database {
  prepare(query: string): Statement;
  batch(items: Statement[]): Promise<{ meta: { changes: number } }[]>;
}
