-- Regression checks for the fixed policies and transaction; synthetic records only.
INSERT INTO ordens_servico(id,owner_id,cliente_id,funcionario_id) VALUES
('50000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001',NULL),
('50000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-000000000002',NULL),
('50000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000001','10000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-000000000003');
INSERT INTO storage.objects VALUES
('os-anexos','00000000-0000-0000-0000-000000000001/50000000-0000-0000-0000-000000000001/mock.pdf'),
('os-anexos','00000000-0000-0000-0000-000000000001/50000000-0000-0000-0000-000000000003/mock.pdf'),
('os-anexos','00000000-0000-0000-0000-000000000002/50000000-0000-0000-0000-000000000002/mock.pdf'),
('os-anexos','00000000-0000-0000-0000-000000000001/legacy/mock.pdf'),
('service-images','public-thumbnail.webp');
DO $$ BEGIN
  IF has_column_privilege('authenticated','public.funcionarios','pin_hash','select')
    OR has_column_privilege('anon','public.funcionarios','pin_hash','select')
    OR NOT has_column_privilege('authenticated','public.funcionarios','pin_configurado','select')
    OR has_function_privilege('authenticated','public.executar_acao_equipe(text,uuid,text,jsonb,text)','execute')
    OR has_function_privilege('anon','public.executar_acao_equipe(text,uuid,text,jsonb,text)','execute')
    OR NOT has_function_privilege('service_role','public.executar_acao_equipe(text,uuid,text,jsonb,text)','execute')
  THEN RAISE EXCEPTION 'grants incorretos'; END IF;
END $$;
SET ROLE service_role;
DO $$ BEGIN
  BEGIN PERFORM executar_acao_equipe('fixture-expired','50000000-0000-0000-0000-000000000001','iniciar',NULL,NULL); RAISE EXCEPTION 'sessão vencida'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM executar_acao_equipe('fixture-active','50000000-0000-0000-0000-000000000002','concluir_checklist','{}',NULL); RAISE EXCEPTION 'outra loja'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  BEGIN PERFORM executar_acao_equipe('fixture-active','50000000-0000-0000-0000-000000000003','pular_checklist','{}',NULL); RAISE EXCEPTION 'outro funcionário'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  IF (SELECT count(*) FROM os_checklists) <> 0 THEN RAISE EXCEPTION 'checklist indevido'; END IF;
  PERFORM executar_acao_equipe('fixture-active','50000000-0000-0000-0000-000000000001','concluir_checklist','{}',NULL);
  BEGIN PERFORM executar_acao_equipe('fixture-active','50000000-0000-0000-0000-000000000001','iniciar',NULL,NULL); RAISE EXCEPTION 'etapa incorreta'; EXCEPTION WHEN check_violation THEN NULL; END;
  UPDATE funcionarios SET ativo=false WHERE id='20000000-0000-0000-0000-000000000001';
  BEGIN PERFORM executar_acao_equipe('fixture-active','50000000-0000-0000-0000-000000000001','finalizar',NULL,NULL); RAISE EXCEPTION 'funcionário inativo'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
  UPDATE funcionarios SET ativo=true WHERE id='20000000-0000-0000-0000-000000000001';
  PERFORM executar_acao_equipe('fixture-active','50000000-0000-0000-0000-000000000001','finalizar',NULL,NULL);
  IF (SELECT status FROM ordens_servico WHERE id='50000000-0000-0000-0000-000000000001') <> 'pronto'
    OR (SELECT count(*) FROM os_checklists) <> 1 OR (SELECT count(*) FROM equipe_auditoria) <> 2
    THEN RAISE EXCEPTION 'mudança ou registro incompleto'; END IF;
END $$;
RESET ROLE;
SET ROLE authenticated;
SET request.jwt.claim.sub='00000000-0000-0000-0000-000000000004';
DO $$ BEGIN
  IF (SELECT count(*) FROM storage.objects WHERE bucket_id='os-anexos') <> 1 THEN RAISE EXCEPTION 'escopo de anexos do colaborador'; END IF;
END $$;
SET request.jwt.claim.sub='00000000-0000-0000-0000-000000000001';
DO $$ BEGIN
  IF (SELECT count(*) FROM storage.objects WHERE bucket_id='os-anexos') <> 3 THEN RAISE EXCEPTION 'escopo de anexos do gestor'; END IF;
  IF (SELECT pin_configurado FROM funcionarios WHERE id='20000000-0000-0000-0000-000000000001') IS NOT TRUE THEN RAISE EXCEPTION 'flag do PIN'; END IF;
END $$;
RESET ROLE;
SET ROLE anon;
RESET request.jwt.claim.sub;
DO $$ BEGIN
  IF (SELECT count(*) FROM storage.objects WHERE bucket_id='os-anexos') <> 0 THEN RAISE EXCEPTION 'anexo sem login'; END IF;
  IF (SELECT count(*) FROM storage.objects WHERE bucket_id='service-images') <> 1 THEN RAISE EXCEPTION 'mídia pública existente'; END IF;
END $$;
RESET ROLE;
