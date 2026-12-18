export const partial = <T>(fields: Partial<T>) => fields as T;
export const untyped = (value: unknown) => value as never;
