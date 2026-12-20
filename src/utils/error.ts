export function errorMessage(error: unknown, fallback: string) {
  const response = error as
    | {
        info?: { message?: string };
        response?: { status?: number; data?: { message?: string } };
        message?: string;
      }
    | undefined;
  return (
    response?.info?.message ||
    response?.response?.data?.message ||
    response?.message ||
    fallback
  );
}
