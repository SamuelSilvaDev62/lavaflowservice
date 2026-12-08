-- Apply after the application no longer selects PIN verifier columns as the browser role.
REVOKE SELECT ON TABLE public.funcionarios FROM PUBLIC, anon, authenticated;
REVOKE SELECT (pin_hash, pin_failed_attempts, pin_locked_until)
  ON TABLE public.funcionarios FROM PUBLIC, anon, authenticated;
DO $guard$
DECLARE v_columns text;
BEGIN
  SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) INTO v_columns
  FROM pg_attribute WHERE attrelid = 'public.funcionarios'::regclass AND attnum > 0
    AND NOT attisdropped AND attname NOT IN ('pin_hash', 'pin_failed_attempts', 'pin_locked_until');
  EXECUTE 'GRANT SELECT (' || v_columns || ') ON public.funcionarios TO authenticated';
END;
$guard$;

