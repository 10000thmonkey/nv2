"""Read the supplied WordPress dump without restoring or exposing private tables.

Writes a public content inventory and a private booking reconciliation report. This
script intentionally does not publish bookings or credentials into the web app.
"""

from __future__ import annotations

import collections
import gzip
import json
import re
import tarfile
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
SQL = ROOT / "database.sql.gz"
ARCHIVE = ROOT / "website.tar.gz"
OUT = ROOT / "private" / "legacy-content.json"
MEDIA_MAP = ROOT / "private" / "media-map.json"
PRIVATE = ROOT / "private" / "migration-inventory.json"
TABLES = {
    "wp_posts", "wp_postmeta", "wp_terms", "wp_term_taxonomy",
    "wp_term_relationships", "nvbk_booking", "wp_wpbs_bookings",
    "wp_wpbs_calendars", "wp_wpbs_events", "wp_pods_reviews",
}
PUBLIC_TYPES = {"page", "tips", "experience", "accomodation", "reviews", "rooms"}
PUBLIC_META = {
    "accomodation": {"gps_location", "json_attributes", "highlight_icons", "capacity", "bedroom", "pets", "self_checkin", "checkin", "checkout", "kids", "parties", "parking", "gps", "address", "wifi", "gallery", "desc_short", "desc_long", "photo", "rooms", "price", "price_from", "related_tips", "cena_sezona_vikend", "cena_other", "cena_silvestr", "cena_vanoce", "cena_mimosezona_vikend", "cena_mimosezona_noc", "cena_sezona_noc", "costs", "currency", "discount_month", "discount_week", "cenik", "reviews", "popis_ubytovani"},
    "tips": {"gps", "link", "location", "gallery", "ticket", "time", "facebook", "instagram"},
    "experience": {"link", "facebook", "instagram", "price", "gallery", "per", "related", "description"},
    "rooms": {"foto", "accomodation", "ubytovani", "amenities"},
    "reviews": {"accomodation", "ubytko"},
    "page": {"heading", "subheading"},
}
EXCLUDE_PAGES = {"vouchery", "voucher", "cart", "checkout", "my-account", "booking-confirmed", "rezervace-uspesna", "thankyou", "test", "sample-page"}
EXCLUDE_PAGES |= {"produkty", "voucher-payment-successful", "rezervace", "tipy", "ubytovani", "search-result", "affiliate-home", "affiliate-register", "affiliate-login", "terms-and-conditions"}


def mysql_unescape(value: str) -> str:
    return re.sub(r"\\([0abtnvfrZ\\'\"])", lambda m: {
        "0": "\0", "a": "\a", "b": "\b", "t": "\t", "n": "\n",
        "v": "\v", "f": "\f", "r": "\r", "Z": "\x1a",
        "\\": "\\", "'": "'", '"': '"',
    }[m.group(1)], value)


def parse_values(source: str):
    """Parse MySQL extended INSERT tuples, respecting quoted commas and parentheses."""
    row, field, quote, escaped, active = [], [], False, False, False
    for char in source:
        if not active:
            if char == "(":
                active, row, field = True, [], []
            continue
        if escaped:
            field.append("\\" + char)
            escaped = False
        elif quote and char == "\\":
            escaped = True
        elif char == "'":
            quote = not quote
        elif not quote and char in ",)":
            raw = "".join(field)
            row.append(None if raw == "NULL" else mysql_unescape(raw))
            field = []
            if char == ")":
                yield row
                active = False
        else:
            field.append(char)


def read_tables():
    columns = {}
    rows = collections.defaultdict(list)
    current = None
    with gzip.open(SQL, "rt", encoding="utf-8", errors="replace") as source:
        for line in source:
            match = re.match(r"CREATE TABLE `([^`]+)`", line)
            if match:
                current = match.group(1) if match.group(1) in TABLES else None
                if current:
                    columns[current] = []
                continue
            if current:
                if line.startswith(") ENGINE="):
                    current = None
                else:
                    field = re.match(r"\s*`([^`]+)`\s", line)
                    if field:
                        columns[current].append(field.group(1))
            match = re.match(r"INSERT INTO `([^`]+)` VALUES (.*);$", line)
            if match and match.group(1) in TABLES:
                name = match.group(1)
                rows[name].extend(dict(zip(columns[name], values)) for values in parse_values(match.group(2)))
    return rows


def main():
    rows = read_tables()
    posts = {p["ID"]: p for p in rows["wp_posts"]}
    meta = collections.defaultdict(lambda: collections.defaultdict(list))
    for m in rows["wp_postmeta"]:
        meta[m["post_id"]][m["meta_key"]].append(m["meta_value"])
    terms = {t["term_id"]: t for t in rows["wp_terms"]}
    tax = {t["term_taxonomy_id"]: t for t in rows["wp_term_taxonomy"]}
    links = collections.defaultdict(list)
    for rel in rows["wp_term_relationships"]:
        item = tax.get(rel["term_taxonomy_id"])
        if item and item["term_id"] in terms:
            links[rel["object_id"]].append({
                "name": terms[item["term_id"]]["name"],
                "slug": terms[item["term_id"]]["slug"],
                "taxonomy": item["taxonomy"],
            })
    attachments = {}
    for p in posts.values():
        if p["post_type"] == "attachment":
            filename = (meta[p["ID"]].get("_wp_attached_file") or [None])[0]
            if filename:
                attachments[p["ID"]] = filename

    review_fields = {str(row["id"]): row for row in rows["wp_pods_reviews"]}
    public = []
    for p in posts.values():
        if p["post_status"] != "publish" or p["post_type"] not in PUBLIC_TYPES:
            continue
        if p["post_type"] == "page" and p["post_name"] in EXCLUDE_PAGES:
            continue
        raw_meta = meta[p["ID"]]
        image_id = (raw_meta.get("_thumbnail_id") or [None])[0]
        item = {
            "legacyId": int(p["ID"]), "kind": p["post_type"],
            "title": p["post_title"], "slug": p["post_name"],
            "excerpt": p["post_excerpt"], "html": p["post_content"],
            "featuredImage": attachments.get(image_id),
            "terms": links[p["ID"]],
            "meta": {key: values[0] for key, values in raw_meta.items()
                     if key in PUBLIC_META[p["post_type"]]},
        }
        if p["post_type"] == "accomodation" and raw_meta.get("reviews"):
            # Pods stores this relationship as repeated postmeta rows. Keep
            # the complete, ordered list instead of only the first value.
            item["meta"]["reviews"] = ",".join(raw_meta["reviews"])
        if p["post_type"] == "reviews":
            review = review_fields.get(str(p["ID"]))
            if review:
                item["meta"].update({
                    "source": review.get("source") or "",
                    "text": review.get("text") or "",
                    "rating": review.get("rating") or "",
                })
        public.append(item)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(public, ensure_ascii=False, indent=2), encoding="utf-8")
    MEDIA_MAP.write_text(json.dumps(attachments, ensure_ascii=False), encoding="utf-8")
    PRIVATE.parent.mkdir(parents=True, exist_ok=True)
    by_kind = collections.Counter(p["kind"] for p in public)
    report = {
        "contentByType": dict(by_kind),
        "bookingsBySource": {
            "nvbk_booking": len(rows["nvbk_booking"]),
            "wp_wpbs_bookings": len(rows["wp_wpbs_bookings"]),
        },
        "bookingStatusBySource": {
            table: dict(collections.Counter(r.get("status") for r in rows[table]))
            for table in ("nvbk_booking", "wp_wpbs_bookings")
        },
        "legacyMetaKeys": {
            kind: dict(collections.Counter(
                key for item in public if item["kind"] == kind
                for key in meta[str(item["legacyId"])].keys()
            ).most_common(40)) for kind in by_kind
        },
    }
    PRIVATE.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")

    # Copy only referenced original media. Never unpack bundled backups or config.
    wanted = set(attachments.values())
    copied = 0
    with tarfile.open(ARCHIVE, "r|gz") as archive:
        for member in archive:
            marker = "/wp-content/uploads/"
            if not member.isfile() or marker not in member.name:
                continue
            relative = member.name.split(marker, 1)[1]
            if relative not in wanted or ".." in Path(relative).parts:
                continue
            target = ROOT / "public" / "media" / relative
            target.parent.mkdir(parents=True, exist_ok=True)
            with archive.extractfile(member) as source, target.open("wb") as dest:
                while chunk := source.read(1024 * 1024):
                    dest.write(chunk)
            copied += 1
    print(json.dumps({"content": len(public), "types": dict(by_kind), "mediaCopied": copied, "mediaReferenced": len(wanted)}, ensure_ascii=False))


if __name__ == "__main__":
    main()
