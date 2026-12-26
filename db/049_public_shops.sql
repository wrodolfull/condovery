-- Allow shop owners to opt into a public read-only storefront link.
-- Shops stay private (residents-only) by default until explicitly enabled.
ALTER TABLE shops
  ADD COLUMN IF NOT EXISTS is_public BOOLEAN NOT NULL DEFAULT false;
