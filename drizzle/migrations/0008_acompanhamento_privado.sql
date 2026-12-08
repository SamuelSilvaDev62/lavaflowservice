ALTER TABLE public.agendamentos
  ADD COLUMN acompanhamento_hash text CHECK (acompanhamento_hash ~ '^[0-9a-f]{64}$'),
  ADD COLUMN acompanhamento_expira_em timestamptz;
CREATE UNIQUE INDEX agendamentos_acompanhamento_hash ON public.agendamentos(acompanhamento_hash)
  WHERE acompanhamento_hash IS NOT NULL;

-- The service-only lookup returns one public state. Both joins are tenant-scoped.
CREATE FUNCTION public.consultar_acompanhamento(p_slug text, p_hash text)
RETURNS text LANGUAGE sql STABLE SECURITY INVOKER SET search_path = '' AS $$
  SELECT CASE
    WHEN a.status = 'cancelado' THEN 'cancelado'
    WHEN a.status = 'nao_compareceu' THEN 'ausente'
    WHEN o.status = 'entregue' THEN 'entregue'
    WHEN o.status = 'pronto' THEN 'pronto'
    WHEN o.status IN ('em_lavagem','finalizacao') THEN 'lavagem'
    WHEN o.status = 'aguardando' THEN 'recebido'
    WHEN a.status = 'concluido' THEN 'concluido'
    WHEN a.status = 'confirmado' THEN 'confirmado'
    WHEN a.status = 'agendado' THEN 'solicitado'
    ELSE 'em_andamento'
  END
  FROM public.agendamentos a JOIN public.empresa e ON e.owner_id = a.owner_id
  LEFT JOIN public.ordens_servico o ON o.id = a.ordem_id AND o.owner_id = a.owner_id AND o.cliente_id = a.cliente_id
  WHERE e.slug = p_slug AND a.acompanhamento_hash = p_hash AND a.acompanhamento_expira_em > now();
$$;
REVOKE ALL ON FUNCTION public.consultar_acompanhamento(text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consultar_acompanhamento(text,text) TO service_role;
