-- Only the trusted server can invoke these commands, after resolving actor/session.
CREATE FUNCTION public.registrar_vistoria_entrada(
  p_owner uuid, p_ordem uuid, p_funcionario uuid, p_status text,
  p_itens jsonb, p_observacoes text, p_oportunidades jsonb
) RETURNS void LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  v_ordem public.ordens_servico%ROWTYPE;
  v_func public.funcionarios%ROWTYPE;
  v_id uuid;
  v_agora timestamptz := now();
BEGIN
  IF p_status IS NULL OR p_status NOT IN ('concluido','pulado') THEN
    RAISE EXCEPTION 'Decisão de vistoria inválida.';
  END IF;
  SELECT * INTO v_func FROM public.funcionarios WHERE id=p_funcionario AND owner_id=p_owner AND ativo;
  IF NOT FOUND OR (p_status='concluido' AND v_func.perm_realizar_checklist IS NOT TRUE)
      OR (p_status='pulado' AND v_func.perm_iniciar_atendimento IS NOT TRUE) THEN
    RAISE EXCEPTION 'Sem permissão para registrar a vistoria.';
  END IF;
  SELECT * INTO v_ordem FROM public.ordens_servico WHERE id=p_ordem AND owner_id=p_owner FOR UPDATE;
  IF NOT FOUND OR (v_func.perm_ver_apenas_atribuidos AND NOT v_func.perm_ver_todos_veiculos
      AND v_ordem.funcionario_id IS NOT NULL AND v_ordem.funcionario_id<>p_funcionario) THEN
    RAISE EXCEPTION 'Ordem de serviço não encontrada.';
  END IF;
  IF v_ordem.checklist_inicial_status=p_status THEN RETURN; END IF;
  IF v_ordem.status<>'aguardando' OR v_ordem.checklist_inicial_status<>'pendente' THEN
    RAISE EXCEPTION 'Esta vistoria já foi decidida ou o serviço já começou.';
  END IF;
  IF p_status='pulado' AND COALESCE((SELECT exigir_checklist_inicial FROM public.empresa WHERE owner_id=p_owner),true) THEN
    RAISE EXCEPTION 'A vistoria é obrigatória neste estabelecimento.';
  END IF;
  INSERT INTO public.os_checklists (owner_id,ordem_id,funcionario_id,tipo,status,itens,observacoes,created_at)
    VALUES (p_owner,p_ordem,p_funcionario,'inicial',p_status,p_itens,p_observacoes,v_agora) RETURNING id INTO v_id;
  IF p_status='concluido' THEN
    INSERT INTO public.os_upsell_oportunidades (owner_id,ordem_id,checklist_id,funcionario_id,servico_id,
        origem_item_chave,origem_item_label,servico_sugerido,motivo,valor_estimado,status)
      SELECT p_owner,p_ordem,v_id,p_funcionario,x.servico_id,x.origem_item_chave,x.origem_item_label,
          x.servico_sugerido,x.motivo,x.valor_estimado,'sugerida'
        FROM jsonb_to_recordset(COALESCE(p_oportunidades,'[]'::jsonb)) AS x(
          servico_id uuid,origem_item_chave text,origem_item_label text,servico_sugerido text,motivo text,valor_estimado numeric);
  END IF;
  UPDATE public.ordens_servico SET checklist_inicial_status=p_status,
      checklist_inicial_funcionario_id=p_funcionario,checklist_inicial_em=v_agora WHERE id=p_ordem AND owner_id=p_owner;
  INSERT INTO public.equipe_auditoria (owner_id,funcionario_id,ordem_id,acao,metadata)
    VALUES (p_owner,p_funcionario,p_ordem,CASE WHEN p_status='concluido' THEN 'concluiu_checklist_inicial' ELSE 'pulou_checklist_inicial' END,
      jsonb_build_object('checklist_id',v_id,'registrado_em',v_agora));
END;
$$;

CREATE FUNCTION public.iniciar_lavagem_os(
  p_owner uuid, p_ordem uuid, p_funcionario uuid, p_usuario uuid
) RETURNS void LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  v_ordem public.ordens_servico%ROWTYPE;
  v_func public.funcionarios%ROWTYPE;
  v_actor uuid;
  v_agora timestamptz := now();
BEGIN
  IF (p_funcionario IS NULL) = (p_usuario IS NULL) THEN RAISE EXCEPTION 'Identidade da operação inválida.'; END IF;
  IF p_funcionario IS NOT NULL THEN
    SELECT * INTO v_func FROM public.funcionarios WHERE id=p_funcionario AND owner_id=p_owner AND ativo;
    IF NOT FOUND OR v_func.perm_iniciar_atendimento IS NOT TRUE THEN RAISE EXCEPTION 'Sem permissão para iniciar lavagem.'; END IF;
    v_actor := p_funcionario;
  ELSE
    IF NOT EXISTS (SELECT 1 FROM public.user_roles
       WHERE user_id=p_usuario AND owner_id=p_owner AND role::text IN ('owner','admin','gerente','atendente')) THEN
      RAISE EXCEPTION 'Sem permissão para iniciar lavagem.';
    END IF;
    SELECT id INTO v_actor FROM public.funcionarios
      WHERE auth_user_id=p_usuario AND owner_id=p_owner AND ativo ORDER BY id LIMIT 1;
  END IF;
  SELECT * INTO v_ordem FROM public.ordens_servico WHERE id=p_ordem AND owner_id=p_owner FOR UPDATE;
  IF NOT FOUND OR (p_funcionario IS NOT NULL AND v_func.perm_ver_apenas_atribuidos AND NOT v_func.perm_ver_todos_veiculos
      AND v_ordem.funcionario_id IS NOT NULL AND v_ordem.funcionario_id<>p_funcionario) THEN
    RAISE EXCEPTION 'Ordem de serviço não encontrada.';
  END IF;
  IF v_ordem.status='em_lavagem' THEN RETURN; END IF;
  IF v_ordem.status<>'aguardando' THEN RAISE EXCEPTION 'Só é possível iniciar uma OS aguardando.'; END IF;
  IF COALESCE((SELECT exigir_checklist_inicial FROM public.empresa WHERE owner_id=p_owner),true)
      AND v_ordem.checklist_inicial_status<>'concluido' THEN
    RAISE EXCEPTION 'Salve a vistoria de entrada antes de iniciar a lavagem.';
  END IF;
  UPDATE public.ordens_servico SET status='em_lavagem', iniciado_em=v_agora,
      funcionario_id=COALESCE(v_ordem.funcionario_id,p_funcionario) WHERE id=p_ordem AND owner_id=p_owner;
  INSERT INTO public.equipe_auditoria (owner_id,funcionario_id,ordem_id,acao,metadata)
    VALUES (p_owner,v_actor,p_ordem,'iniciou_atendimento',jsonb_strip_nulls(jsonb_build_object('iniciado_em',v_agora,'usuario_id',p_usuario)));
END;
$$;
REVOKE ALL ON FUNCTION public.registrar_vistoria_entrada(uuid,uuid,uuid,text,jsonb,text,jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.iniciar_lavagem_os(uuid,uuid,uuid,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.registrar_vistoria_entrada(uuid,uuid,uuid,text,jsonb,text,jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.iniciar_lavagem_os(uuid,uuid,uuid,uuid) TO service_role;
