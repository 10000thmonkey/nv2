-- Payload ukládá typ iCal zdroje jako PostgreSQL enum.
-- Spouštět samostatně před použitím zdrojů e‑chalupy.
ALTER TYPE enum_calendar_sources_source ADD VALUE IF NOT EXISTS 'echalupy';
