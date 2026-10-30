# Changelog

## 0.2.2 - 2026-10-30

### Fixed

- Restore ipquery geolocation by replacing bulk requests with single-IP HTTPS lookups. Requests are limited to 50 IPs per poll under the existing 8-second deadline; remaining IPs are deferred to later polls.
