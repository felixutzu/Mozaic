![Mozaic](docs/mozaic-cover.png)

A self-hosted workspace with a Romanian interface for phone and desktop. Live tiles show information before you open an app. The desktop brings your calendar, tasks, files and spreadsheet into the same session.

## Try a short work session

<img src="docs/azi-mobil.jpg" width="260" alt="Azi on a phone showing a meeting at 09:30 and a ten-minute task">

1. Switch to **Birou** and open **Azi**. Add a meeting half an hour from now.
2. Add a short task and a longer one. Check which task fits before the meeting with a buffer.
3. Start the timer, open **Tabel** and arrange the windows side by side. Return to **Azi** to finish the task.

The screenshot uses fictional calendar entries. A new installation starts with empty storage.

## Local preview

Use Linux x86-64, Docker Compose v2 or newer and OpenSSL. The build downloads Chromium, native tools and voice engines. Allow several GB of disk space. Use an isolated machine you trust.

```sh
sh init.sh
docker compose up --build -d
```

Open https://localhost:8443 on the Docker host. The first run creates a self-signed certificate. Verify the local origin before accepting it. Sign in as **admin** using the generated password in the local .env file. Keep that file private. The initializer refuses to overwrite it.

Run `docker compose stop` to pause and `docker compose start` to resume. Back up both named volumes (files and state) and the password separately. Host management services, SSH tunnels, provider keys and personal data are excluded. Some integrations require separate infrastructure.

## Verify the preview

```sh
docker build -t mozaic-preview:local .
sh verify.sh
```

The test container runs without network access, with temporary storage and a random login. It checks spreadsheet operations, task planning and window management in mobile and desktop layouts.

Read [Security](SECURITY.md) before deployment. See [Contributing](CONTRIBUTING.md) and the [roadmap](docs/ROADMAP.md). Mozaic original code is licensed under [GPL-3.0-only](LICENSE). Third-party works retain their own licenses. See [Third-party notices](THIRD_PARTY.md).
