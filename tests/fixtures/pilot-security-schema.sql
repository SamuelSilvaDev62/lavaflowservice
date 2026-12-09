-- Extends atomic-booking-schema.sql in a disposable test database.
ALTER TABLE funcionarios ADD COLUMN ativo boolean NOT NULL DEFAULT true,
  ADD COLUMN pin_hash text, ADD COLUMN pin_failed_attempts integer DEFAULT 0,
  ADD COLUMN pin_locked_until timestamptz,
  ADD COLUMN perm_iniciar_atendimento boolean NOT NULL DEFAULT true,
  ADD COLUMN perm_finalizar_atendimento boolean NOT NULL DEFAULT true,
  ADD COLUMN perm_realizar_checklist boolean NOT NULL DEFAULT true;
ALTER TABLE ordens_servico ADD COLUMN iniciado_em timestamptz, ADD COLUMN finalizado_em timestamptz,
  ADD COLUMN checklist_inicial_funcionario_id uuid, ADD COLUMN checklist_inicial_em timestamptz;
CREATE TABLE equipe_sessoes (owner_id uuid, funcionario_id uuid, token_hash text, expires_at timestamptz);
CREATE TABLE empresa (owner_id uuid, exigir_checklist_inicial boolean);
CREATE TABLE os_checklists (id uuid DEFAULT gen_random_uuid() PRIMARY KEY, owner_id uuid, ordem_id uuid, funcionario_id uuid, tipo text, status text, itens jsonb, observacoes text);
CREATE TABLE equipe_auditoria (owner_id uuid, funcionario_id uuid, ordem_id uuid, acao text, metadata jsonb);
GRANT ALL ON public.equipe_sessoes,public.empresa,public.os_checklists,public.equipe_auditoria TO service_role;
CREATE SCHEMA storage;
CREATE TABLE storage.objects (bucket_id text, name text);
CREATE FUNCTION storage.foldername(name text) RETURNS text[] LANGUAGE sql IMMUTABLE AS $$ SELECT string_to_array(name,'/') $$;
GRANT USAGE ON SCHEMA storage TO anon,authenticated;
GRANT SELECT, INSERT ON storage.objects TO anon,authenticated;
ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
CREATE POLICY fixture_broad ON storage.objects FOR ALL TO anon,authenticated USING (true) WITH CHECK (true);
UPDATE funcionarios SET auth_user_id='00000000-0000-0000-0000-000000000004',pin_hash='fixture-value'
  WHERE id='20000000-0000-0000-0000-000000000001';
INSERT INTO empresa VALUES ('00000000-0000-0000-0000-000000000001',false);
INSERT INTO equipe_sessoes VALUES
('00000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','fixture-active',now()+interval '1 hour'),
('00000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000001','fixture-expired',now()-interval '1 hour');
