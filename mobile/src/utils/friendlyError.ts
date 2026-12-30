/**
 * Maps raw technical / network / OAuth errors into calm, human-friendly messages
 * that any GymFlow member can easily understand.
 */

export function toFriendlyError(
  err: unknown,
  fallback = 'Something went wrong. Please try again in a moment.'
): string {
  const raw =
    typeof err === 'string'
      ? err
      : (err as any)?.response?.data?.message ||
        (err as any)?.message ||
        '';

  const lower = String(raw).toLowerCase();

  if (!lower) return fallback;

  if (
    lower.includes('timeout') ||
    lower.includes('econnaborted') ||
    lower.includes('timed out')
  ) {
    return 'The connection is taking a bit longer than usual. Please check your internet and try again.';
  }

  if (
    lower.includes('network error') ||
    lower.includes('failed to fetch') ||
    lower.includes('network request failed') ||
    lower.includes('econnrefused') ||
    lower.includes('enotfound') ||
    lower.includes('err_network')
  ) {
    return "You appear to be offline or the server is temporarily unreachable. Please check your connection and try again.";
  }

  if (lower.includes('401') || lower.includes('unauthorized') || lower.includes('invalid credentials')) {
    return 'Your email or password did not match. Please double-check and try again.';
  }

  if (lower.includes('403') || lower.includes('forbidden')) {
    return "You don't have permission to perform this action right now.";
  }

  if (lower.includes('404')) {
    return "We couldn't find what you were looking for. Please try again.";
  }

  if (lower.includes('422') || lower.includes('validation')) {
    return 'Please double-check the information you entered and try again.';
  }

  if (lower.includes('500') || lower.includes('502') || lower.includes('503') || lower.includes('server error')) {
    return 'Our service is taking a short break. Please try again in a few moments.';
  }

  if (
    lower.includes('oauth') ||
    lower.includes('client id') ||
    lower.includes('redirect_uri') ||
    lower.includes('origin_mismatch') ||
    lower.includes('google')
  ) {
    return "We couldn't complete Google Sign-In right now. Please try again or sign in with your email.";
  }

  if (lower.includes('sqlite') || lower.includes('database') || lower.includes('storage')) {
    return "We couldn't save your update right now. Please try again.";
  }

  // If the message already looks clean and readable (no stack/status jargon), keep it
  if (raw.length <= 140 && !/status code \d+|err_|exception|undefined|null|syntaxerror/i.test(raw)) {
    return raw;
  }

  return fallback;
}
