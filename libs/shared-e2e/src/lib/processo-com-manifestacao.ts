import { randomUUID } from 'node:crypto';
import { SENHA_DAS_PERSONAS } from './credenciais';
import { caminhoDoRoteiro, rodarRoteiroDeProcesso } from './roteiro-da-api';

const ROTEIRO = `set -euo pipefail
source "$1"
eval "$(declare -f publicar | sed '1s/^publicar /publicar_processo /')"
publicar() {
  local caminho="/api/selecao/processos-seletivos/$PROCESSO_ID/manifestacao-interesse" valor processo resposta codigo
  for valor in '"UMA_VEZ"' null '"UMA_VEZ"'; do
    resposta=$(curl -sS -w '\n%{http_code}' -X PUT "$API_URL$caminho" -H "Authorization: Bearer $TOKEN" -H "Idempotency-Key: $(idem)" -H 'Content-Type: application/json' -d "$(jq -nc --argjson valor "$valor" '{manifestacaoDeInteresse:$valor}')")
    codigo=$(tail -n1 <<< "$resposta")
    [ "$codigo" = 204 ] || { echo "PUT $caminho: HTTP $codigo" >&2; return 1; }
    processo=$(api_get "/api/selecao/processos-seletivos/$PROCESSO_ID")
    jq -e --argjson valor "$valor" '.manifestacaoDeInteresse.codigo // null | . == $valor' <<< "$processo" >/dev/null
  done
  publicar_processo
}
main`;

export async function criarProcessoComManifestacao(): Promise<string> {
  const identificador = `e2e-manifestacao-${randomUUID()}`;
  return rodarRoteiroDeProcesso(
    'bash',
    ['-c', ROTEIRO, 'bash', caminhoDoRoteiro('E2E_ROTEIRO_DO_PROCESSO')],
    {
      ...process.env,
      ADMIN_PASS: SENHA_DAS_PERSONAS,
      IDENTIFICADOR_PROCESSO: identificador,
      NOME_PROCESSO: `Manifestação de interesse ${identificador}`,
    },
    900_000,
  );
}
