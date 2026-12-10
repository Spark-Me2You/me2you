-- ============================================================
-- 036: wear any clothesline garment, placed like an accessory.
--
-- A mii wears one garment at a time, a top or a bottom, in the
-- existing accessories.equipped_garment_id slot (034 allowed tops
-- only). The new columns hold where the user dragged it and how
-- big they made it, with the same units and limits as the
-- accessory's relative_x / relative_y / scale (022): percentage-
-- point deltas of the 220x220 preview, and a size multiplier.
--
-- (Numbered after 035, which is applied to the remote from another
-- branch.)
-- ============================================================

BEGIN;

ALTER TABLE public.accessories
  ADD COLUMN garment_relative_x numeric NOT NULL DEFAULT 0
    CHECK (garment_relative_x BETWEEN -40 AND 40),
  ADD COLUMN garment_relative_y numeric NOT NULL DEFAULT 0
    CHECK (garment_relative_y BETWEEN -40 AND 40),
  ADD COLUMN garment_scale numeric NOT NULL DEFAULT 1
    CHECK (garment_scale BETWEEN 0.5 AND 2.0);

-- Same check as 034, without the tops-only rule: the garment must
-- still be one the user has claimed.
CREATE OR REPLACE FUNCTION public.check_equipped_garment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.equipped_garment_id IS NULL THEN
    RETURN NEW;
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.garments g
    WHERE g.id = NEW.equipped_garment_id
      AND g.owner_id = NEW.user_id
  ) THEN
    RAISE EXCEPTION 'equipped garment must be owned by the user';
  END IF;
  RETURN NEW;
END;
$$;

COMMIT;
