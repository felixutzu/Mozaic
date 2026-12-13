[Română](../README.md) · [Screenshots](GALERIE.md) · [App catalogue](CATALOG.md)

# Mozaic · A self-hosted workspace that can build new apps

Mozaic brings a Romanian touch interface to your phone and desktop. Its administrator catalogue has 106 entries, including two external shortcuts. Start with the calendar, files, spreadsheets, client records, music tools and games without an AI key.

<p align="center">
<a href="imagini/start.jpg"><img width="32%" src="imagini/start.jpg" alt="Start cu plăci live pentru calendar, sarcini, buget și proiecte"></a>
<a href="imagini/asistent.jpg"><img width="32%" src="imagini/asistent.jpg" alt="Asistentul și comenzile pentru aplicații, fișiere și agendă"></a>
<a href="imagini/fabrica.jpg"><img width="32%" src="imagini/fabrica.jpg" alt="Fabrica și etapele proiectelor demonstrative"></a>
</p>

## Build your own tools

Describe a tool in Romanian, such as a pottery catalogue with photos, prices, colour filters and reservations. **Asistent** connects to a model you configure. **Fabrica** plans the project, writes code, runs acceptance tests in Chromium and retries failed steps. Inspect the draft before adding it to your own Start screen. Some projects need manual help.

Bring your own compatible API key. Selected models have [free tiers with quotas](https://ai.google.dev/gemini-api/docs/pricing). Check the provider's billing and data terms. Generated apps and private data stay out of the source distribution. External AI services receive the content you send for processing.

## Beyond the desktop

Record a voice note, transcribe it and use AI to extract tasks. Move from a client record to a PDF quote. Split shared expenses, make a beat or explore a CNC simulation. On larger screens, **Birou** places windows side by side while **Azi** suggests a task that fits before your next appointment.

Online feeds require internet access. Host administration, code-server, Kiwix and the Sculta 3D backend need additional setup.

## Local preview

Use Linux x86-64, Docker Compose v2 or newer and OpenSSL. The build downloads Chromium, native tools and voice engines. Allow several GB of disk space. Use an isolated machine you trust.

```sh
git clone https://github.com/felixutzu/Mozaic.git
cd Mozaic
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

Read [Security](../SECURITY.md) before deployment. See [Contributing](../CONTRIBUTING.md) and the [roadmap](ROADMAP.md). Mozaic original code is licensed under [GPL-3.0-only](../LICENSE). Third-party works retain their own licenses. See [Third-party notices](../THIRD_PARTY.md).
