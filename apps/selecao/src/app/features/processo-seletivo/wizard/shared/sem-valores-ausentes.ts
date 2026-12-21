export type SemValoresAusentes<T> = { [K in keyof T]?: NonNullable<T[K]> };

export function semValoresAusentes<T extends object>(valores: T): SemValoresAusentes<T> {
  return Object.fromEntries(
    Object.entries(valores).filter(([, valor]) => valor != null),
  ) as SemValoresAusentes<T>;
}
