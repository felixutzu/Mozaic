# Security

Use this preview only on an isolated machine for a trusted operator. It includes a terminal, a proxy, remote browsing and optional AI connections. Keep the loopback binding. Do not mount Docker sockets, production storage, SSH keys or a host home directory. A container can still make outbound requests. Restrict its network access separately.

The state volume can contain session material, private TLS keys and integration settings. Treat backups as sensitive. Do not share the password file or output from commands that expand the Compose configuration.

If you discover a security issue, use GitHub private vulnerability reporting if enabled. Otherwise ask the maintainer for a private channel without disclosing details publicly. Include only sanitized examples.
