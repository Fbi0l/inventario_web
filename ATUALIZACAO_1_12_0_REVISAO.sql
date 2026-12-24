-- Atualizacao 1.12.0: datas validas, bloqueio imediato e convites de quem perdeu o acesso.
-- Executar uma vez no SQL Editor do Supabase, apos backup. Pode ser executada de novo sem efeito colateral.
-- Requer todas as atualizacoes anteriores (ate ATUALIZACAO_1_11_0_TERMO_USO.sql).
-- Esta migracao NAO altera equipamentos, movimentacoes, termos, convites nem usuarios.
--
-- 1) Datas: retirada e devolucao nao podem ficar no futuro (tolerancia de 10 minutos para
--    relogio adiantado) nem antes de 1900. Uma retirada no futuro impedia a devolucao
--    e o arquivamento do ciclo.
-- 2) Conta bloqueada perde o acesso aos dados na hora, sem esperar o login vencer.
-- 3) Convite so funciona enquanto quem o gerou for administrador ativo.
BEGIN;

CREATE OR REPLACE FUNCTION public.validar_datas_movimentacao()
RETURNS trigger LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
DECLARE v_limite timestamptz := now() + interval '10 minutes';
BEGIN
  -- Confere apenas a data que esta sendo gravada: registros antigos continuam editaveis.
  IF NEW.retirada_em IS NOT NULL
     AND (TG_OP = 'INSERT' OR NEW.retirada_em IS DISTINCT FROM OLD.retirada_em)
     AND NEW.tipo = 'Retirada'
     AND (NOT isfinite(NEW.retirada_em) OR NEW.retirada_em > v_limite OR NEW.retirada_em < '1900-01-01'::timestamptz) THEN
    RAISE EXCEPTION 'A data da retirada nao pode estar no futuro nem antes de 1900.' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.devolucao_em IS NOT NULL
     AND (TG_OP = 'INSERT' OR NEW.devolucao_em IS DISTINCT FROM OLD.devolucao_em)
     -- Retirada antiga ja gravada no futuro: aceita a devolucao na mesma data, para nao prender o item.
     AND (NOT isfinite(NEW.devolucao_em) OR NEW.devolucao_em > greatest(v_limite, NEW.retirada_em) OR NEW.devolucao_em < '1900-01-01'::timestamptz) THEN
    RAISE EXCEPTION 'A data da devolucao nao pode estar no futuro nem antes de 1900.' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END; $$;
REVOKE ALL ON FUNCTION public.validar_datas_movimentacao() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_validar_datas_movimentacao ON public.movimentacoes;
CREATE TRIGGER trg_validar_datas_movimentacao
  BEFORE INSERT OR UPDATE OF retirada_em, devolucao_em ON public.movimentacoes
  FOR EACH ROW EXECUTE FUNCTION public.validar_datas_movimentacao();

-- Todas as politicas e funcoes do sistema consultam meu_perfil(): conta bloqueada fica sem perfil.
CREATE OR REPLACE FUNCTION public.meu_perfil()
RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT p.perfil FROM public.perfis_usuarios p
  JOIN auth.users u ON u.id = p.usuario_id
  WHERE p.usuario_id = (SELECT auth.uid())
    AND u.deleted_at IS NULL
    AND (u.banned_until IS NULL OR u.banned_until <= now());
$$;
REVOKE ALL ON FUNCTION public.meu_perfil() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.meu_perfil() TO authenticated;

CREATE OR REPLACE FUNCTION public.reservar_convite_cadastro(p_hash text, p_reserva uuid)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE v_count integer;
BEGIN
 IF current_setting('request.jwt.claim.role',true) IS DISTINCT FROM 'service_role'
    AND auth.role() IS DISTINCT FROM 'service_role' THEN
   RAISE EXCEPTION 'Acesso negado.';
 END IF;
 UPDATE public.convites_cadastro c SET reservado_em=now(),reserva_id=p_reserva
 WHERE c.token_hash=p_hash AND c.usado_em IS NULL AND c.expira_em>now()
   AND (c.reservado_em IS NULL OR c.reservado_em<now()-interval '5 minutes')
   AND EXISTS (
     SELECT 1 FROM public.perfis_usuarios p JOIN auth.users u ON u.id=p.usuario_id
     WHERE p.usuario_id=c.criado_por AND p.perfil='administrador' AND u.deleted_at IS NULL
       AND (u.banned_until IS NULL OR u.banned_until<=now()));
 GET DIAGNOSTICS v_count=ROW_COUNT;
 RETURN v_count=1;
END; $$;
REVOKE ALL ON FUNCTION public.reservar_convite_cadastro(text,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reservar_convite_cadastro(text,uuid) TO service_role;

COMMIT;

-- Conferencia (somente leitura): retiradas em aberto que ja estao com data no futuro.
-- Resultado vazio = tudo certo. Se aparecer algum, registre a devolucao com a
-- mesma data e hora da retirada: o item volta a ficar disponivel.
SELECT e.tag, e.descricao, m.retirada_em
FROM public.movimentacoes m JOIN public.equipamentos e ON e.id = m.equipamento_id
WHERE m.tipo = 'Retirada' AND m.devolucao_em IS NULL AND m.retirada_em > now() + interval '10 minutes';
-- Para voltar atras: DROP TRIGGER trg_validar_datas_movimentacao ON public.movimentacoes;
-- e executar de novo as versoes anteriores de meu_perfil() (ATUALIZACAO_PERFIS.sql, so o trecho
-- da funcao) e de reservar_convite_cadastro() (ATUALIZACAO_CONVITES_CADASTRO.sql, so o trecho da funcao).
