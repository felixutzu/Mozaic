#!/bin/sh
set -euC
umask 077
password=$(openssl rand -hex 24)
printf 'APP_PASS=%s\n' "$password" > .env
echo 'Login as admin with the password stored in .env'
