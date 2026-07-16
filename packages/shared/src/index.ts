export interface SuccessResponse<T> {
  readonly success: true;
  readonly data: T;
}

export function createSuccessResponse<T>(data: T): SuccessResponse<T> {
  return { success: true, data };
}
