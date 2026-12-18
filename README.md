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

## Nasazení na Vercel

Projekt je připravený pro Vercel. Pro komerční provoz podmínky Vercelu vyžadují plán Pro.

- **Databáze:** Neon Postgres (Vercel → Storage). Do `DATABASE_URL` patří *pooled* adresa (host s `-pooler`). Schéma založíte jednorázově z počítače: `./scripts/migrate.sh` a `sql/002_echalupy_ical.sql` (případně obnovou dumpu z lokální databáze).
- **Fotky:** Vercel Blob (veřejný). Nahrané fotky ukládá Payload do Blobu, pokud je nastaven `BLOB_READ_WRITE_TOKEN`. Bez něj (lokálně) se ukládají do `public/media/uploads`. Adresy `/media/...` zůstávají stejné: `next.config.ts` je na Vercelu přesměruje do Blobu (`/media/uploads/*` → kořen Blobu, ostatní `/media/*` → `media/*` v Blobu). Složka `public/media` není v gitu, staré fotky je proto potřeba jednorázově nahrát do Blobu pod prefix `media/`.
- **Upload:** Vercel omezuje požadavek na 4,5 MB. Provozní správa (`/sprava`) proto posílá fotky po jedné a větší než 4 MB předem zmenší v prohlížeči.
- **Cron:** na plánu Hobby povoluje Vercel cron nejvýš jednou denně, proto `vercel.json` žádné crony neobsahuje. Obě úlohy volá externí plánovač (např. cron-job.org nebo GitHub Actions) s hlavičkou `Authorization: Bearer <CRON_SECRET>` (GET i POST; POST přijímá i `ICAL_CRON_SECRET`):
  - `https://<doména>/api/cron/sync-calendars` každých 10 minut,
  - `https://<doména>/api/cron/housekeeping` každých 5 minut.

  Na plánu Pro lze crony vrátit do `vercel.json` (Vercel pak posílá `CRON_SECRET` sám):

  ```json
  "crons": [
    { "path": "/api/cron/sync-calendars", "schedule": "*/10 * * * *" },
    { "path": "/api/cron/housekeeping", "schedule": "*/5 * * * *" }
  ]
  ```
- **Region:** funkce běží ve Frankfurtu (`fra1`). Neon a Blob zakládejte ve stejném regionu.

Proměnné prostředí (Vercel → Settings → Environment Variables; hodnoty nikdy necommitujte):

| Proměnná | Poznámka |
| --- | --- |
| `DATABASE_URL` | Neon, pooled connection string |
| `PAYLOAD_SECRET` | dlouhý náhodný řetězec |
| `NEXT_PUBLIC_SITE_URL` | veřejná adresa webu, např. `https://navalachy.cz` |
| `BLOB_READ_WRITE_TOKEN` | nastaví Vercel při připojení Blob store |
| `CRON_SECRET` | dlouhý náhodný řetězec; Vercel jej posílá cron úlohám |
| `ICAL_CRON_SECRET` | pro externí plánovač (volitelné, pokud stačí Vercel Cron) |
| `ICAL_EXPORT_SECRET` | klíč pro export kalendáře `/api/ical/{cabin}` |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | webhook: `https://<doména>/api/stripe/webhook` |
| `TERMS_VERSION` | verze obchodních podmínek |
| `RESEND_API_KEY` | odesílání e-mailů přes Resend (doména navalachy.cz musí být v Resendu ověřená) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` | volitelně jiný SMTP server místo Resendu |
| `MAIL_FROM`, `OWNER_EMAIL` | odesílatel (výchozí `Na Valachy <rezervace@navalachy.cz>`, odpovědi jdou na info@navalachy.cz; nesmí být stejný jako `OWNER_EMAIL`, jinak Gmail zprávu nedá do doručené pošty) a adresa pro upozornění (výchozí info@navalachy.cz) |
| `PG_POOL_MAX` | volitelné, výchozí 3 spojení na instanci |
| `MEDIA_BASE_URL` | volitelné; jinak se adresa Blobu odvodí z tokenu |

`BOOTSTRAP_OWNER_EMAIL` a `BOOTSTRAP_OWNER_PASSWORD` se na Vercel nedávají; `npm run seed` se spouští jednorázově z počítače proti produkční databázi.

## Migrace obsahu

`scripts/import_wordpress.py` pracuje s `database.sql.gz` a `website.tar.gz`, ignoruje vnořené staré zálohy a připraví `private/legacy-content.json`, `private/media-map.json` a `private/migration-inventory.json`. Poslední kontrola zálohy obsahovala 3 chaty, 28 tipů, 55 recenzí a žádné budoucí pobyty od 24. 10. 2026. Před přepnutím DNS je přesto nutné porovnat aktuální budoucí pobyty v živém WordPressu s novou databází.

Online prodej je po importu záměrně vypnutý. Do ostrého provozu ho zapínejte až po nastavení Stripe, iCal zdrojů, SMTP, právních textů a storno/refundačního postupu. Projekt neobsahuje žádnou placenou službu typu Beds24.
