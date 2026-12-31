export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details?: unknown) {
    super(message);
  }
}
export const notFound = (what = "Resource") => new ApiError(404, "NOT_FOUND", `${what} not found`);
export const forbidden = () => new ApiError(403, "FORBIDDEN", "You do not have permission to do this");
export const unauthorized = (message = "Authentication required") => new ApiError(401, "UNAUTHORIZED", message);
