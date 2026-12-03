type ErrorDetails = {
  code?: unknown;
  status?: unknown;
  statusCode?: unknown;
};

export function getUserFriendlyErrorMessage(
  error: unknown,
  fallback: string
): string {
  if (typeof error !== "object" || error === null) {
    return fallback;
  }

  const details = error as ErrorDetails;
  const code =
    typeof details.code === "string" ? details.code.toLowerCase() : "";
  const status = Number(details.status ?? details.statusCode);

  if (code === "42501" || status === 403) {
    return "You don't have permission to make this change. Sign out and back in, then try again. Contact support if it continues.";
  }

  switch (code) {
    case "invalid_credentials":
      return "That email or password doesn't look right. Check both and try again.";
    case "email_not_confirmed":
      return "Please confirm your email using the link we sent before signing in.";
    case "user_already_exists":
      return "An account with this email already exists. Try signing in instead.";
    case "23505":
      return "This information is already in use. Please choose something different.";
    case "pgrst116":
      return "We couldn't find the information we need. Refresh the screen and try again.";
    default:
      return fallback;
  }
}
