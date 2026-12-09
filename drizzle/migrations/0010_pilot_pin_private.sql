-- Apply after the app stops reading PIN verifiers as the browser role.
-- Explicit grants keep the browser permissions auditable and preserve RLS.
REVOKE SELECT ON TABLE public.funcionarios FROM PUBLIC, anon, authenticated;
REVOKE SELECT (pin_hash, pin_failed_attempts, pin_locked_until)
  ON TABLE public.funcionarios FROM PUBLIC, anon, authenticated;
GRANT SELECT (
  id,
  owner_id,
  nome,
  telefone,
  cargo,
  ativo,
  email,
  auth_user_id,
  comissao_tipo,
  comissao_valor,
  comissao_modo,
  especialidades,
  horario_inicio,
  horario_fim,
  dias_disponiveis,
  capacidade_por_horario,
  tempo_medio_servicos,
  avatar_url,
  pin_digits,
  perm_iniciar_atendimento,
  perm_finalizar_atendimento,
  perm_realizar_checklist,
  perm_ver_apenas_atribuidos,
  perm_ver_todos_veiculos,
  pin_configurado
) ON TABLE public.funcionarios TO authenticated;
