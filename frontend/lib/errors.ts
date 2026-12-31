export function errorMessage(body: unknown, fallback: string): string {
  const b = body as { message?: string; error?: { message?: string } } | null;
  return b?.error?.message ?? b?.message ?? fallback;
}
