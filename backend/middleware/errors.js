export function notFound(req, res) {
  res.status(404).json({ code: "not_found", message: "The requested endpoint was not found." });
}

export function errorHandler(error, req, res, next) {
  console.error(error);
  if (res.headersSent) return next(error);
  res.status(500).json({ code: "server_error", message: "An unexpected server error occurred." });
}
