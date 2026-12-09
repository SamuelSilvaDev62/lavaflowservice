-- Apply before deploying the updated application.
ALTER TABLE public.funcionarios
  ADD COLUMN pin_configurado boolean GENERATED ALWAYS AS (pin_hash IS NOT NULL) STORED;

-- Locker and order changes are in one database transaction, including checklist
-- and audit, so a failed or concurrent transition cannot leave a partial result.
CREATE FUNCTION public.executar_acao_equipe(
  p_token_hash text, p_ordem uuid, p_acao text, p_itens jsonb, p_obs text
) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $body$
DECLARE
  v_owner uuid;
  v_func public.funcionarios%ROWTYPE;
  v_ordem public.ordens_servico%ROWTYPE;
  v_agora timestamptz := now();
  v_exigir boolean;
  v_check_status text;
  v_checklist uuid;
  v_evento text;
BEGIN
  IF p_acao IS NULL OR p_acao NOT IN ('iniciar','concluir_checklist','pular_checklist','finalizar')
     OR length(coalesce(p_obs,'')) > 1000 THEN
    RAISE EXCEPTION 'Ação inválida.' USING ERRCODE = '22023';
  END IF;

  SELECT f.* INTO v_func FROM public.equipe_sessoes s
  JOIN public.funcionarios f ON f.id = s.funcionario_id AND f.owner_id = s.owner_id
  WHERE s.token_hash = p_token_hash AND s.expires_at > v_agora AND f.ativo
  FOR SHARE OF s,f;
  IF NOT FOUND THEN RAISE EXCEPTION 'Sessão inválida ou expirada.' USING ERRCODE = '42501'; END IF;
  v_owner := v_func.owner_id;

  IF (p_acao = 'finalizar' AND v_func.perm_finalizar_atendimento IS NOT TRUE)
    OR (p_acao <> 'finalizar' AND v_func.perm_iniciar_atendimento IS NOT TRUE)
    OR (p_acao = 'concluir_checklist' AND v_func.perm_realizar_checklist IS NOT TRUE) THEN
    RAISE EXCEPTION 'Sem permissão para esta ação.' USING ERRCODE = '42501';
  END IF;

  SELECT o.* INTO v_ordem FROM public.ordens_servico o
  WHERE o.id = p_ordem AND o.owner_id = v_owner FOR UPDATE;
  IF NOT FOUND
    OR (v_ordem.funcionario_id IS NOT NULL AND v_ordem.funcionario_id <> v_func.id)
    OR (p_acao = 'finalizar' AND v_ordem.funcionario_id IS DISTINCT FROM v_func.id) THEN
    RAISE EXCEPTION 'Atendimento não disponível para este colaborador.' USING ERRCODE = '42501';
  END IF;
  IF (p_acao = 'finalizar' AND v_ordem.status NOT IN ('em_lavagem','finalizacao'))
    OR (p_acao <> 'finalizar' AND v_ordem.status <> 'aguardando') THEN
    RAISE EXCEPTION 'O atendimento já avançou ou não está na etapa esperada.' USING ERRCODE = '23514';
  END IF;

  SELECT e.exigir_checklist_inicial INTO v_exigir FROM public.empresa e WHERE e.owner_id = v_owner;
  v_exigir := coalesce(v_exigir,true);
  IF (p_acao = 'iniciar' AND v_exigir AND v_ordem.checklist_inicial_status IS DISTINCT FROM 'concluido')
     OR (p_acao = 'pular_checklist' AND v_exigir) THEN
    RAISE EXCEPTION 'Conclua o checklist inicial antes de iniciar o atendimento.' USING ERRCODE = '23514';
  END IF;

  IF p_acao IN ('concluir_checklist','pular_checklist') THEN
    IF p_itens IS NULL OR jsonb_typeof(p_itens) NOT IN ('array','object') THEN
      RAISE EXCEPTION 'Checklist inválido.' USING ERRCODE = '22023';
    END IF;
    v_check_status := CASE WHEN p_acao = 'concluir_checklist' THEN 'concluido' ELSE 'pulado' END;
    INSERT INTO public.os_checklists (owner_id, ordem_id, funcionario_id, tipo, status, itens, observacoes)
      VALUES (v_owner, p_ordem, v_func.id, 'inicial', v_check_status, p_itens, p_obs)
      RETURNING id INTO v_checklist;
  END IF;
  IF p_acao = 'finalizar' THEN
    UPDATE public.ordens_servico SET status = 'pronto', finalizado_em = v_agora,
      observacoes = CASE WHEN nullif(p_obs,'') IS NOT NULL THEN concat_ws(E'\n',observacoes,'[Equipe] ' || p_obs) ELSE observacoes END
      WHERE id = p_ordem AND owner_id = v_owner;
    v_evento := 'finalizou_atendimento';
  ELSE
    UPDATE public.ordens_servico SET status = 'em_lavagem', iniciado_em = v_agora, funcionario_id = v_func.id,
      checklist_inicial_status = coalesce(v_check_status, checklist_inicial_status),
      checklist_inicial_funcionario_id = CASE WHEN v_checklist IS NULL THEN checklist_inicial_funcionario_id ELSE v_func.id END,
      checklist_inicial_em = CASE WHEN v_checklist IS NULL THEN checklist_inicial_em ELSE v_agora END
      WHERE id = p_ordem AND owner_id = v_owner;
    v_evento := CASE p_acao WHEN 'concluir_checklist' THEN 'concluiu_checklist_inicial'
      WHEN 'pular_checklist' THEN 'pulou_checklist_inicial' ELSE 'iniciou_atendimento' END;
  END IF;
  INSERT INTO public.equipe_auditoria (owner_id,funcionario_id,ordem_id,acao,metadata)
    VALUES (v_owner,v_func.id,p_ordem,v_evento,jsonb_build_object('momento',v_agora));
  RETURN jsonb_build_object('ownerId',v_owner,'funcionarioId',v_func.id,'checklistId',v_checklist);
END;
$body$;
REVOKE ALL ON FUNCTION public.executar_acao_equipe(text,uuid,text,jsonb,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.executar_acao_equipe(text,uuid,text,jsonb,text) TO service_role;

-- Attachment paths for team access are <tenant>/<order>/<file>. Keep legacy
-- paths available to management, but never guess an order for a legacy file.
CREATE FUNCTION public.pode_acessar_anexo_os(p_bucket text, p_name text)
RETURNS boolean LANGUAGE sql SECURITY DEFINER STABLE SET search_path = '' AS $body$
  SELECT auth.uid() IS NOT NULL AND p_bucket IN ('os-anexos','os-attachments')
    AND (storage.foldername(p_name))[1] = public.current_owner_id()::text
    AND (
      public.has_any_role(auth.uid(), ARRAY['owner','admin','gerente']::public.app_role[])
      OR EXISTS (
        SELECT 1 FROM public.ordens_servico o JOIN public.funcionarios f
          ON f.id = o.funcionario_id AND f.owner_id = o.owner_id
        WHERE o.owner_id = public.current_owner_id()
          AND o.id::text = (storage.foldername(p_name))[2]
          AND f.auth_user_id = auth.uid() AND f.ativo
      )
    );
$body$;
REVOKE ALL ON FUNCTION public.pode_acessar_anexo_os(text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pode_acessar_anexo_os(text,text) TO anon, authenticated;
CREATE POLICY lavaflow_attachments_read_guard ON storage.objects AS RESTRICTIVE FOR SELECT TO anon, authenticated
USING (bucket_id NOT IN ('os-anexos','os-attachments') OR public.pode_acessar_anexo_os(bucket_id,name));
CREATE POLICY lavaflow_attachments_insert_guard ON storage.objects AS RESTRICTIVE FOR INSERT TO anon, authenticated
WITH CHECK (bucket_id NOT IN ('os-anexos','os-attachments') OR public.pode_acessar_anexo_os(bucket_id,name));
