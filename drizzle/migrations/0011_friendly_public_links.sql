-- Keep every existing public slug valid; reserve stable friendly names alongside it.
ALTER TABLE public.empresa ADD COLUMN public_alias text;
--> statement-breakpoint
CREATE UNIQUE INDEX empresa_public_alias_unique ON public.empresa (public_alias);
--> statement-breakpoint
CREATE FUNCTION public.assign_empresa_public_alias()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  base text;
  candidate text;
  counter integer := 1;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    -- This value is set only here, not by authenticated client updates.
    NEW.public_alias := OLD.public_alias;
    IF NEW.public_alias IS NOT NULL AND NEW.slug IS NOT DISTINCT FROM OLD.slug THEN
      RETURN NEW;
    END IF;
  ELSE
    NEW.public_alias := NULL;
  END IF;

  -- Serialize writes across the two address namespaces.
  PERFORM pg_catalog.pg_advisory_xact_lock(17967498, 11);
  IF EXISTS (
    SELECT 1 FROM public.empresa e WHERE e.public_alias = NEW.slug AND e.id <> NEW.id
  ) THEN
    RAISE EXCEPTION 'Este link já está em uso por outro estabelecimento.' USING ERRCODE = '23505';
  END IF;
  IF NEW.public_alias IS NOT NULL OR
     (NEW.slug IS NOT NULL AND NEW.slug !~ '^lava-[0-9a-f]{8}$') THEN
    RETURN NEW;
  END IF;

  base := trim(trailing '-' from left(public.slugify_public(NEW.nome_fantasia), 56));
  IF length(base) < 3 OR base IN ('meu-lava-rapido', 'meu-estabelecimento')
    OR base ~ '^lava-[0-9a-f]{8}$' THEN
    RETURN NEW;
  END IF;

  candidate := base;
  WHILE EXISTS (
    SELECT 1 FROM public.empresa e WHERE e.slug = candidate OR e.public_alias = candidate
  ) LOOP
    counter := counter + 1;
    candidate := base || '-' || counter::text;
  END LOOP;
  NEW.public_alias := candidate;
  RETURN NEW;
END;
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.assign_empresa_public_alias() FROM PUBLIC, anon, authenticated;
--> statement-breakpoint
CREATE TRIGGER empresa_public_alias_before_write
BEFORE INSERT OR UPDATE OF nome_fantasia, slug, public_alias ON public.empresa
FOR EACH ROW EXECUTE FUNCTION public.assign_empresa_public_alias();
--> statement-breakpoint
DO $$
DECLARE shop_id uuid;
BEGIN
  FOR shop_id IN
    SELECT id FROM public.empresa WHERE slug IS NULL OR slug ~ '^lava-[0-9a-f]{8}$'
    ORDER BY id
  LOOP
    UPDATE public.empresa SET nome_fantasia = nome_fantasia WHERE id = shop_id;
  END LOOP;
END;
$$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.get_empresa_by_slug(_slug text)
RETURNS TABLE(
  id uuid, owner_id uuid, nome_fantasia text, telefone text, whatsapp text,
  endereco text, slug text, logo_url text, instagram text, facebook text,
  website text, horario_funcionamento text
)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT e.id, e.owner_id, e.nome_fantasia, e.telefone, e.whatsapp, e.endereco,
         e.slug, e.logo_url, e.instagram, e.facebook, e.website, e.horario_funcionamento
  FROM public.empresa e
  WHERE e.slug = _slug OR e.public_alias = _slug
  LIMIT 1;
$$;
