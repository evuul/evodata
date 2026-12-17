// Keep account data, request paths and upstream error bodies out of auth logs.

export const logAuthError = ({ route, stage, error }) => {
  console.error(`[auth:${route}] request failed`, {
    stage,
    code: error?.code,
    status: error?.status,
    method: error?.method,
  });
};
