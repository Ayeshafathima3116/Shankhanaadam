// CommonJS bootstrap entrypoint for cPanel / CloudLinux Phusion Passenger & PM2
// Safely loads the ESM Express application ("type": "module") without ERR_REQUIRE_ESM.
import('./src/server.js').catch((err) => {
  console.error('[Startup Error] Failed to start Shankha Naadam server:', err);
  process.exit(1);
});
