// Keeps support ticket text within the same limits for clients and storage.

export const MAX_SUPPORT_SUBJECT_LENGTH = 120;
export const MAX_SUPPORT_MESSAGE_LENGTH = 5000;

export function normalizeSupportTicketInput(input) {
  const subject = typeof input?.subject === "string" ? input.subject.trim() : "";
  const message = typeof input?.message === "string" ? input.message.trim() : "";
  if (subject.length < 3 || subject.length > MAX_SUPPORT_SUBJECT_LENGTH) return null;
  if (message.length < 5 || message.length > MAX_SUPPORT_MESSAGE_LENGTH) return null;
  return { subject, message };
}
