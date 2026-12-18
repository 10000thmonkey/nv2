# Nové navalachy.cz

Nová verze webu běží na Next.js, TypeScriptu, Payload CMS a PostgreSQL. Zachovává obsah a média ze zálohy WordPressu, ale veřejná část už WordPress nepotřebuje. Rezervace chaty jako celku drží termín 30 minut, počítá cenu na serveru a potvrzuje pobyt až po ověřené platbě Stripe. Airbnb a Booking.com se synchronizují přes iCal; e-chalupy zůstávají zdrojem poptávek pro ruční blokaci v provozní správě.

## Lokální kontrola

```bash
npm install
npm run import:legacy       # pokud se mění zdrojová záloha
npm run typecheck
npm test
npm run build
```

## První instalace na VPS

Požadavky: Node.js 22+, PostgreSQL 15+ a reverzní proxy s HTTPS.

```bash
cp .env.example .env
# doplňte skutečné hodnoty v .env
npm ci
./scripts/migrate.sh
BOOTSTRAP_OWNER_EMAIL=majitel@example.cz \
BOOTSTRAP_OWNER_PASSWORD='dlouhe-jednorazove-heslo' \
npm run seed
npm run build
npm start
```

`DATABASE_URL`, `PAYLOAD_SECRET`, Stripe klíče, SMTP a oba tajné klíče iCal musí být nastavené pouze v prostředí serveru. Webhook Stripe nastavte na `https://navalachy.cz/api/stripe/webhook` a ověřte podpis pomocí `STRIPE_WEBHOOK_SECRET`. Po přihlášení do `/admin` otevřete **Kalendář a rezervace** (`/admin/provoz`). Zde lze pro každou chalupu prohlížet obsazenost, zapsat pobyt sjednaný mimo web, blokovat termín a prohlížet rezervace. Na kartě **iCal zdroje** lze přidat exportní HTTPS adresu Airbnb, Booking.com nebo e‑chalup pro vybranou chalupu; zdroj se hned načte a později lze použít „Načíst nyní“. Další úpravy jsou dostupné přes „Upravit“. Pro e‑chalupy použijte skutečný iCal export (.ics), nikoli HTML kalendář pro vložení na web. Při nasazení změny na další databázi nejprve spusťte `sql/002_echalupy_ical.sql`. Než zapnete `onlineBookingEnabled`, zkontrolujte cenu, obchodní podmínky a testovací platbu.

Příklad plánovače je v [`deploy/navalachy-cron.example`](./deploy/navalachy-cron.example). Synchronizace má běžet nejméně každých 10 minut; při chybě nebo zastaralém načtení se nové platby pro dotčenou chatu odmítnou a správci se vytvoří upozornění. Export kalendáře pro portály je na `/api/ical/{cabin-slug}` a vyžaduje `?key=ICAL_EXPORT_SECRET`.

## Migrace obsahu

`scripts/import_wordpress.py` pracuje s `database.sql.gz` a `website.tar.gz`, ignoruje vnořené staré zálohy a připraví `private/legacy-content.json`, `private/media-map.json` a `private/migration-inventory.json`. Poslední kontrola zálohy obsahovala 3 chaty, 28 tipů, 55 recenzí a žádné budoucí pobyty od 24. 10. 2026. Před přepnutím DNS je přesto nutné porovnat aktuální budoucí pobyty v živém WordPressu s novou databází.

Online prodej je po importu záměrně vypnutý. Do ostrého provozu ho zapínejte až po nastavení Stripe, iCal zdrojů, SMTP, právních textů a storno/refundačního postupu. Projekt neobsahuje žádnou placenou službu typu Beds24.
