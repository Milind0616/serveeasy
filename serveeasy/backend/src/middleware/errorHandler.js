export function notFound(req, res) {
  res.status(404).json({
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  })
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err)
  }

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ message: 'Request body must contain valid JSON.' })
  }

  const statusCode = err.code === 'ER_DUP_ENTRY'
    ? 409
    : Number.isInteger(err.statusCode)
      ? err.statusCode
      : 500
  if (err.code === 'ER_DUP_ENTRY') {
    return res.status(statusCode).json({ message: 'An account with that email already exists.' })
  }
  const message = statusCode === 500 ? 'An unexpected server error occurred.' : err.message

  if (statusCode === 500) {
    console.error(err)
  }

  res.status(statusCode).json({ message })
}
