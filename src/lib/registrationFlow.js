// Runs independent registration tasks after the account and session are committed.

export const runRegistrationAfterCommit = async ({ email, indexUser, sendWelcome }) => {
  const results = await Promise.allSettled([
    indexUser(email),
    sendWelcome(),
  ]);

  return {
    indexed: results[0]?.status === "fulfilled",
    welcomeSent: results[1]?.status === "fulfilled",
    failures: results
      .map((result, index) => (result.status === "rejected" ? { index, reason: result.reason } : null))
      .filter(Boolean),
  };
};
