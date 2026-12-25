export function integrateTramEV<T extends {brand: string}>(base: T[], snapshot: unknown): {
  stations: Array<T | {brand: string}>
  report: { added: unknown[], enriched: unknown[], review: unknown[] }
}
