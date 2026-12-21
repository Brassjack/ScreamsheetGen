// Imported first so .env is loaded before other modules read process.env.
try {
  process.loadEnvFile(".env");
} catch {
  // No .env: rely on the shell environment.
}
