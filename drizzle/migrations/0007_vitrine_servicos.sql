-- The live catalog remains the source for reservations, including legacy descriptions.
ALTER TABLE public.servicos
  ADD COLUMN preco_pequeno numeric CHECK (preco_pequeno >= 0),
  ADD COLUMN preco_medio numeric CHECK (preco_medio >= 0),
  ADD COLUMN preco_grande numeric CHECK (preco_grande >= 0),
  ADD COLUMN vitrine_detalhes jsonb CHECK (vitrine_detalhes IS NULL OR (
    vitrine_detalhes ?& ARRAY['inclusos','extras','duvidas'] AND
    jsonb_typeof(vitrine_detalhes->'inclusos') = 'array' AND
    jsonb_typeof(vitrine_detalhes->'extras') = 'array' AND
    jsonb_typeof(vitrine_detalhes->'duvidas') = 'array' AND
    jsonb_array_length(vitrine_detalhes->'duvidas') <= 3
  ));

-- A new draft exists only here until confirmed. Published services retain their row and ID.
CREATE TABLE public.servico_vitrine_edicoes (
  owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  id uuid NOT NULL,
  servico_id uuid UNIQUE REFERENCES public.servicos(id) ON DELETE CASCADE,
  revisao integer NOT NULL DEFAULT 0,
  rascunho jsonb,
  respostas_publicadas jsonb NOT NULL DEFAULT '[]',
  PRIMARY KEY (owner_id, id),
  CHECK (servico_id IS NULL OR servico_id = id)
);
ALTER TABLE public.servico_vitrine_edicoes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.servico_vitrine_edicoes FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.servico_vitrine_edicoes TO authenticated;
CREATE POLICY edicao_do_catalogo ON public.servico_vitrine_edicoes FOR ALL TO authenticated
  USING (owner_id = (SELECT public.current_owner_id())
    AND public.has_any_role((SELECT auth.uid()), ARRAY['owner','admin']::public.app_role[]))
  WITH CHECK (owner_id = (SELECT public.current_owner_id())
    AND public.has_any_role((SELECT auth.uid()), ARRAY['owner','admin']::public.app_role[])
    AND (servico_id IS NULL OR EXISTS (SELECT 1 FROM public.servicos s
      WHERE s.id = servico_id AND s.owner_id = (SELECT public.current_owner_id()))));

CREATE FUNCTION public.salvar_vitrine_servico(p_id uuid, p_revisao integer, p_form jsonb, p_publicar boolean)
RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  dono uuid := public.current_owner_id();
  versao integer;
  detalhes jsonb := p_form->'vitrine_detalhes';
BEGIN
  IF dono IS NULL OR NOT public.has_any_role(auth.uid(), ARRAY['owner','admin']::public.app_role[]) THEN
    RAISE EXCEPTION 'Sem permissão para editar o catálogo.' USING ERRCODE = '42501';
  END IF;
  IF nullif(btrim(p_form->>'nome'), '') IS NULL THEN
    RAISE EXCEPTION 'Informe o nome do serviço.' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.servico_vitrine_edicoes (owner_id, id, servico_id)
    VALUES (dono, p_id, (SELECT s.id FROM public.servicos s WHERE s.owner_id = dono AND s.id = p_id))
    ON CONFLICT (owner_id, id) DO NOTHING;
  SELECT e.revisao INTO STRICT versao FROM public.servico_vitrine_edicoes e
    WHERE e.owner_id = dono AND e.id = p_id FOR UPDATE;
  IF versao IS DISTINCT FROM p_revisao THEN
    RAISE EXCEPTION 'Este serviço foi alterado. Reabra a edição para usar a versão mais recente.' USING ERRCODE = '40001';
  END IF;

  IF p_publicar THEN
    IF p_form->>'preco_padrao' IS NULL OR p_form->>'tempo_estimado_min' IS NULL OR
       (p_form->>'sugestao_pendente')::boolean IS TRUE THEN
      RAISE EXCEPTION 'Revise o preço, a duração e a sugestão antes de confirmar.' USING ERRCODE = '22023';
    END IF;
    INSERT INTO public.servicos AS s (id, owner_id, nome, categoria, preco_padrao, preco_pequeno,
      preco_medio, preco_grande, tempo_estimado_min, pontos_gerados, comissao_tipo, comissao_valor,
      descricao, vitrine_detalhes, foto_url, disponivel_online, ativo)
    VALUES (p_id, dono, btrim(p_form->>'nome'), nullif(p_form->>'categoria',''), (p_form->>'preco_padrao')::numeric,
      (p_form->>'preco_pequeno')::numeric, (p_form->>'preco_medio')::numeric, (p_form->>'preco_grande')::numeric,
      (p_form->>'tempo_estimado_min')::integer, (p_form->>'pontos_gerados')::integer,
      nullif(p_form->>'comissao_tipo',''), (p_form->>'comissao_valor')::numeric,
      nullif(btrim(p_form->>'descricao'),''), jsonb_build_object('inclusos',detalhes->'inclusos',
      'extras',detalhes->'extras','duvidas',detalhes->'duvidas'), nullif(p_form->>'foto_url',''),
      (p_form->>'disponivel_online')::boolean, (p_form->>'ativo')::boolean)
    ON CONFLICT (id) DO UPDATE SET nome = excluded.nome, categoria = excluded.categoria,
      preco_padrao = excluded.preco_padrao, preco_pequeno = excluded.preco_pequeno,
      preco_medio = excluded.preco_medio, preco_grande = excluded.preco_grande,
      tempo_estimado_min = excluded.tempo_estimado_min, pontos_gerados = excluded.pontos_gerados,
      comissao_tipo = excluded.comissao_tipo, comissao_valor = excluded.comissao_valor,
      descricao = excluded.descricao, vitrine_detalhes = excluded.vitrine_detalhes,
      foto_url = excluded.foto_url, disponivel_online = excluded.disponivel_online, ativo = excluded.ativo
    WHERE s.owner_id = dono;
    IF NOT FOUND THEN RAISE EXCEPTION 'Serviço indisponível.' USING ERRCODE = '42501'; END IF;
  END IF;
  UPDATE public.servico_vitrine_edicoes SET revisao = versao + 1,
    servico_id = CASE WHEN p_publicar THEN p_id ELSE servico_id END,
    rascunho = CASE WHEN p_publicar THEN NULL ELSE p_form END,
    respostas_publicadas = CASE WHEN p_publicar THEN p_form->'respostas' ELSE respostas_publicadas END
    WHERE owner_id = dono AND id = p_id;
  RETURN versao + 1;
END;
$$;
REVOKE ALL ON FUNCTION public.salvar_vitrine_servico(uuid,integer,jsonb,boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.salvar_vitrine_servico(uuid,integer,jsonb,boolean) TO authenticated;

DROP FUNCTION public.get_servicos_publicos(uuid);
CREATE FUNCTION public.get_servicos_publicos(_owner uuid)
RETURNS TABLE(id uuid, nome text, preco_padrao numeric, descricao text, tempo_estimado_min integer,
  categoria text, foto_url text, pontos_gerados integer, preco_pequeno numeric, preco_medio numeric,
  preco_grande numeric, vitrine_detalhes jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT s.id, s.nome, s.preco_padrao, s.descricao, s.tempo_estimado_min, s.categoria, s.foto_url,
    s.pontos_gerados, s.preco_pequeno, s.preco_medio, s.preco_grande, s.vitrine_detalhes
    FROM public.servicos s WHERE s.owner_id = _owner AND s.ativo AND coalesce(s.disponivel_online,true)
    ORDER BY s.nome, s.id;
$$;
REVOKE ALL ON FUNCTION public.get_servicos_publicos(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_servicos_publicos(uuid) TO anon, authenticated, service_role;

ALTER TABLE public.agendamentos
  ADD COLUMN porte_veiculo text CHECK (porte_veiculo IN ('pequeno','medio','grande')),
  ADD COLUMN preco_reservado numeric CHECK (preco_reservado >= 0);

-- Price and availability are checked again under a lock at insertion time.
CREATE FUNCTION public.cotar_servico_reserva() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE
  precos numeric[];
  preco numeric;
BEGIN
  SELECT ARRAY[coalesce(s.preco_pequeno,s.preco_padrao), coalesce(s.preco_medio,s.preco_padrao),
               coalesce(s.preco_grande,s.preco_padrao)] INTO precos
    FROM public.servicos s WHERE s.id = NEW.servico_id AND s.owner_id = NEW.owner_id
    AND s.ativo AND coalesce(s.disponivel_online,true) FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Serviço indisponível neste estabelecimento.' USING ERRCODE = '23514'; END IF;
  preco := CASE NEW.porte_veiculo WHEN 'pequeno' THEN precos[1] WHEN 'medio' THEN precos[2]
    WHEN 'grande' THEN precos[3] ELSE NULL END;
  IF NEW.porte_veiculo IS NULL AND precos[1] = precos[2] AND precos[2] = precos[3] THEN preco := precos[1]; END IF;
  IF preco IS NULL THEN RAISE EXCEPTION 'Selecione o porte do veículo.' USING ERRCODE = '23514'; END IF;
  IF NEW.preco_reservado IS NOT NULL AND NEW.preco_reservado <> preco THEN
    RAISE EXCEPTION 'O preço mudou. Confira o catálogo antes de reservar.' USING ERRCODE = '23514';
  END IF;
  NEW.preco_reservado := preco;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.cotar_servico_reserva() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER cotar_servico_reserva BEFORE INSERT ON public.agendamentos FOR EACH ROW
  WHEN (NEW.origem IN ('publico','google') AND NEW.servico_id IS NOT NULL)
  EXECUTE FUNCTION public.cotar_servico_reserva();

-- An explicit service change in the team's agenda must not carry the previous service's quote.
CREATE FUNCTION public.recotar_troca_servico() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
  SELECT coalesce(CASE NEW.porte_veiculo
    WHEN 'pequeno' THEN s.preco_pequeno WHEN 'medio' THEN s.preco_medio
    WHEN 'grande' THEN s.preco_grande END, s.preco_padrao)
    INTO NEW.preco_reservado FROM public.servicos s
    WHERE s.owner_id = NEW.owner_id AND s.id = NEW.servico_id;
  IF NEW.servico_id IS NOT NULL AND NOT FOUND THEN
    RAISE EXCEPTION 'Serviço indisponível neste estabelecimento.' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.recotar_troca_servico() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER recotar_troca_servico BEFORE UPDATE OF servico_id ON public.agendamentos
  FOR EACH ROW WHEN (OLD.servico_id IS DISTINCT FROM NEW.servico_id AND OLD.preco_reservado IS NOT NULL)
  EXECUTE FUNCTION public.recotar_troca_servico();

-- Carry the accepted quote into the work order. Older bookings retain the catalog fallback.
CREATE OR REPLACE FUNCTION public.iniciar_atendimento_atomico(
  p_owner_id uuid, p_agendamento_id uuid, p_funcionario_id uuid DEFAULT NULL
)
RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_ag public.agendamentos%ROWTYPE;
  v_valor numeric := 0;
  v_funcionario_id uuid;
  v_os_id uuid;
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid()
      AND ur.owner_id = p_owner_id
      AND ur.role::text IN ('owner','admin','gerente','atendente')
  ) THEN
    RAISE EXCEPTION 'Sem permissão para iniciar este atendimento.' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_ag FROM public.agendamentos
    WHERE id = p_agendamento_id AND owner_id = p_owner_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Agendamento não encontrado.' USING ERRCODE = 'P0002';
  END IF;
  IF v_ag.ordem_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM public.ordens_servico o
      WHERE o.id = v_ag.ordem_id AND o.owner_id = p_owner_id AND o.cliente_id = v_ag.cliente_id) THEN
      RAISE EXCEPTION 'Vínculo de atendimento inválido.' USING ERRCODE = '23514';
    END IF;
    RETURN v_ag.ordem_id;
  END IF;
  IF v_ag.status IN ('cancelado','nao_compareceu','concluido') THEN
    RAISE EXCEPTION 'Não é possível iniciar um agendamento encerrado.' USING ERRCODE = '23514';
  END IF;

  v_funcionario_id := COALESCE(v_ag.funcionario_id, p_funcionario_id);
  IF NOT public.booking_references_valid(p_owner_id, v_ag.cliente_id,
    v_ag.veiculo_id, v_ag.servico_id, v_funcionario_id) THEN
    RAISE EXCEPTION 'Referências não pertencem ao estabelecimento/cliente.' USING ERRCODE = '23514';
  END IF;
  IF v_ag.servico_id IS NOT NULL THEN
    SELECT COALESCE(v_ag.preco_reservado, s.preco_padrao) INTO v_valor FROM public.servicos s
      WHERE s.id = v_ag.servico_id AND s.owner_id = p_owner_id;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Serviço indisponível.' USING ERRCODE = '42501';
    END IF;
  END IF;
  v_valor := COALESCE(v_valor, 0) + COALESCE(v_ag.taxa_leva_traz, 0);

  INSERT INTO public.ordens_servico (
    owner_id, cliente_id, veiculo_id, servico_id, funcionario_id, valor, observacoes, status
  ) VALUES (
    p_owner_id, v_ag.cliente_id, v_ag.veiculo_id, v_ag.servico_id,
    v_funcionario_id, v_valor, v_ag.observacoes, 'aguardando'
  ) RETURNING id INTO v_os_id;

  UPDATE public.agendamentos SET status = 'em_andamento', ordem_id = v_os_id,
    leva_traz_status = CASE WHEN v_ag.leva_traz THEN 'em_servico' ELSE v_ag.leva_traz_status END
    WHERE id = p_agendamento_id AND owner_id = p_owner_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Não foi possível atualizar o agendamento.' USING ERRCODE = '42501';
  END IF;
  RETURN v_os_id;
END;
$$;
REVOKE ALL ON FUNCTION public.iniciar_atendimento_atomico(uuid,uuid,uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.iniciar_atendimento_atomico(uuid,uuid,uuid) TO authenticated, service_role;
