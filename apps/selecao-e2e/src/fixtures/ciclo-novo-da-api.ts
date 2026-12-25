import { expect } from '@playwright/test';
import { chamarApi, garantirConcessao, garantirPerfil } from '@uniplus/shared-e2e';
import type {
  FaseComProdutosPrevistosDto,
  ProdutoPrevistoDto,
  ProdutosPrevistosDoProcessoDto,
} from '@uniplus/shared-data/selecao';
import {
  ApiDaRetificacao,
  conferirStatus,
  criarProcesso,
  dadosDoAto,
  PERSONA,
} from './retificacao-da-api';

// Ajusta o cronograma antes da publicação inicial, usando o mesmo roteiro e seus catálogos.
const ROTEIRO = `set -euo pipefail
source "$1"
# Deixa um dia livre antes da classificação para a prorrogação da retificação.
FIM_INSCRICAO=$(TZ=America/Belem date -d "\${INICIO_INSCRICAO:0:10} +30 days" +%Y-%m-%dT23:59:59-03:00)
eval "$(declare -f api | sed '1s/^api /api_do_roteiro /')"
api() {
  if [ "$1" = PUT ] && [[ "$2" == */cronograma-fases ]]; then
    local banca
    banca=$(banca_requerida BANCA_ANALISE_RECURSOS)
    set -- "$1" "$2" "$(jq -c --argjson banca "$banca" --arg resultado "$FASE_RESULTADO_ID" '
      map(if .tipoFaseId == $resultado then
      .produtos = [{atoCodigo:"RESULTADO_CLASSIFICACAO",papel:"PRELIMINAR"},
                       {atoCodigo:"RESULTADO_CLASSIFICACAO",papel:"DEFINITIVO"}] |
      .bancasRequeridas += [$banca] |
      .regraRecurso = {regraCodigo:"RECURSO_PRAZO_CONTADO_DA_PUBLICACAO_DO_ATO",
        regraVersao:"v1",prazoValor:2,prazoUnidade:"DIAS_UTEIS",
        atoAncoraCodigo:"RESULTADO_CLASSIFICACAO",admiteInstanciaSuperior:false,
        efeitoSuspensivo:"SEM_EFEITO_SUSPENSIVO",quemPodeRecorrer:"CADA_UM_CONTRA_O_PROPRIO_RESULTADO",
        guardaDaVaga:"ATE_O_RESULTADO_DEFINITIVO",formularioCodigo:"RECURSO_RESULTADO",
        procedimentos:[{tipoDeDecisao:"HOMOLOGACAO_DAS_INSCRICOES",
          regraCodigo:"PROCEDIMENTO_RECURSO_CORRECAO_MATERIAL",regraVersao:"v1"}]}
      else . end)' <<< "$3")"
  fi
  api_do_roteiro "$@"
}
eval "$(declare -f aplicar_modelo_inscricao | sed '1s/^aplicar_modelo_inscricao /inscricao_do_roteiro /')"
aplicar_modelo_inscricao() {
  inscricao_do_roteiro
  local fase
  fase=$(api_get "/api/selecao/processos-seletivos/$PROCESSO_ID" | jq -r '.cronogramaFases[] | select(.codigo == "RESULTADO_FINAL") | .id')
  api PUT "/api/selecao/admin/processos-seletivos/$PROCESSO_ID/formularios/RECURSO_RESULTADO" "$(jq -nc --arg fase "$fase" '{faseId:$fase,titulo:null,obrigatorio:false,paginas:[{codigo:"REVISAO",ordem:1,tipo:"BLOCO",bloco:"REVISAO_E_ACEITE",apresentacao:{titulo:"Revisão e aceite",descricao:null,aviso:null}}]}')" >/dev/null
}
main`;

export interface CenarioDeCiclo {
  processoId: string;
  api: ApiDaRetificacao;
  produtoId: string;
}

/** Um processo publicado que declara o resultado preliminar e o definitivo na fase de resultado. */
export function criarProcessoComResultadoPrevisto(): Promise<string> {
  return criarProcesso(ROTEIRO);
}

async function produtos(processoId: string): Promise<ProdutosPrevistosDoProcessoDto> {
  const resposta = await chamarApi<ProdutosPrevistosDoProcessoDto>(
    PERSONA,
    'GET',
    `/api/selecao/processos-seletivos/${processoId}/produtos-previstos`,
    {
      cabecalhos: { accept: 'application/vnd.uniplus.produtos-previstos-do-processo.v1+json' },
    },
  );
  conferirStatus(resposta, 200);
  return resposta.corpo;
}

async function faseDoResultado(
  processoId: string,
): Promise<FaseComProdutosPrevistosDto | undefined> {
  const consulta = await produtos(processoId);
  return consulta.fases.find((item) => item.codigo === 'RESULTADO_FINAL');
}

export async function preliminar(processoId: string): Promise<ProdutoPrevistoDto> {
  const fase = await faseDoResultado(processoId);
  const item = fase?.produtos.find(
    (produto) =>
      produto.tipoCodigo === 'RESULTADO_CLASSIFICACAO' && produto.papel?.codigo === 'PRELIMINAR',
  );
  expect(item, 'Preliminar previsto na fase de resultado').toBeDefined();
  if (!item) throw new Error('Preliminar previsto não encontrado.');
  expect(fase?.produtos.some(ehDefinitivo)).toBe(true);
  return item;
}

function ehDefinitivo(produto: ProdutoPrevistoDto): boolean {
  return produto.tipoCodigo === 'RESULTADO_CLASSIFICACAO' && produto.papel?.codigo === 'DEFINITIVO';
}

function pedidoDoPreliminar(documentoPrincipalId: string) {
  const ato = dadosDoAto();
  return {
    documentoPrincipalId,
    dataDoAto: ato.dataDoAto,
    assinante: ato.assinante,
    politicaDeDivulgacaoConfirmada: true,
  };
}

/** A unidade responsável pela fase de resultado, que é quem publica nela. */
export async function unidadeDaFaseDeResultado(processoId: string): Promise<string> {
  const unidade = (await faseDoResultado(processoId))?.unidadeResponsavel;
  expect(unidade, 'Unidade responsável pela fase de resultado').toBeTruthy();
  if (!unidade) throw new Error('Fase de resultado sem unidade responsável.');
  return unidade.origemId;
}

/** A publicação de um item previsto é decidida na unidade da fase, não na unidade dona do processo. */
async function concederPublicacaoNaFase(processoId: string): Promise<void> {
  const unidade = await unidadeDaFaseDeResultado(processoId);
  const perfil = await garantirPerfil(
    'E2E ciclo novo — publicação na fase',
    'Publicação fictícia dos documentos da fase.',
    ['selecao:documentos-da-fase:publicar'],
  );
  await garantirConcessao(PERSONA, perfil, unidade);
}

async function publicarPreliminar(cenario: CenarioDeCiclo): Promise<void> {
  await concederPublicacaoNaFase(cenario.processoId);
  const documentoPrincipalId = await cenario.api.enviarDocumento('DOCUMENTO_DE_ATO');
  const resposta = await chamarApi(
    PERSONA,
    'POST',
    `/api/selecao/processos-seletivos/${cenario.processoId}/produtos-previstos/${cenario.produtoId}/publicacoes`,
    {
      corpo: pedidoDoPreliminar(documentoPrincipalId),
    },
  );
  conferirStatus(resposta, 201);
}

export async function criarCenarioDeCiclo(): Promise<CenarioDeCiclo> {
  const processoId = await criarProcessoComResultadoPrevisto();
  const api = new ApiDaRetificacao(processoId);
  const item = await preliminar(processoId);
  expect(item.situacao.codigo).toBe('ABERTO');
  const cenario = { processoId, api, produtoId: item.id };
  await publicarPreliminar(cenario);
  const publicado = await preliminar(processoId);
  expect(publicado.situacao.codigo).toBe('PUBLICADO');
  expect(publicado.ciclo).toBe(1);
  expect(publicado.cicloNovoNaRetificacao).toEqual(
    expect.objectContaining({ atoCodigo: 'RESULTADO_CLASSIFICACAO', papel: 'PRELIMINAR' }),
  );
  return cenario;
}
