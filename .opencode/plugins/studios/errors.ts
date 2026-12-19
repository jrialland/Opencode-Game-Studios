export class BlockError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BlockError';
  }
}

export function shouldRethrow(err: unknown): boolean {
  return err instanceof BlockError;
}
