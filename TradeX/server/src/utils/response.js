export const ok = (res, data = null, message = undefined, status = 200) =>
  res.status(status).json({ success: true, data, ...(message ? { message } : {}) });
export const created = (res, data, message) => ok(res, data, message, 201);
