# Contributing

Start with a reproducible task in the Romanian interface. Include the viewport, steps, expected behavior and actual result. Use synthetic data for screenshots and tests.

The HTTPS entry point is server.js. Server modules live in mods/. The browser shell starts in public/app.js. Desktop behavior lives in public/lib/birou.js and individual applications live in public/apps/. Keep existing data formats readable.

For a change to scheduling, add a deterministic case to tests/azi.js. Use tests/birou.js for window or touch behavior. Run the verification commands in README.md. For visual changes, compare a phone and a desktop viewport and check responsiveness.

Avoid credentials, production logs, generated dependencies and unrelated formatting changes. Document the upstream version and license of any new third-party file.
