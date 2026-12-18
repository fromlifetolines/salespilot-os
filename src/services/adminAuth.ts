export function getConfiguredAdminEmails(): string[] {
  const raw = (import.meta.env.VITE_ADMIN_EMAILS ?? '').trim();
  if (!raw) return [];
  return raw
    .split(',')
    .map((item) => item.trim().toLowerCase())
    .filter((item) => item.length > 0);
}

export function isAdminEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  const admins = getConfiguredAdminEmails();
  return admins.includes(normalized);
}
