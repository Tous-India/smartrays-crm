/**
 * The server's 409 when an email or phone already belongs to someone (owner,
 * 2026-12-12): `errors[0]` is `{ field, existingUser: { _id, name, isActive } }`
 * (backend user.service.js#ensureEmailAndPhoneAreFree). Returns that entry, or
 * null for any other error.
 */
export function getDuplicateUser(error) {
  if (error?.response?.status !== 409) {
    return null;
  }
  const entry = (error.response.data?.errors || []).find(
    (item) => item && (item.field === "email" || item.field === "phone") && item.existingUser?._id
  );
  return entry ? { field: entry.field, existingUser: entry.existingUser } : null;
}

/** "This email already belongs to Ravi Kumar (inactive). Activate and edit that user instead." */
export function duplicateUserMessage({ field, existingUser }) {
  const what = field === "phone" ? "phone number" : "email";
  return existingUser.isActive
    ? `This ${what} already belongs to ${existingUser.name}. Open that user instead.`
    : `This ${what} already belongs to ${existingUser.name} (inactive). Activate and edit that user instead.`;
}
