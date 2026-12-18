#!/usr/bin/env bash
set -euo pipefail

: "${DATABASE_URL:?Nastavte DATABASE_URL}"
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f sql/001_booking.sql
echo "Databázové tabulky jsou připravené."
