import type { Page, Route } from '@playwright/test';
import type {
  FormularioApresentadoDoProcessoDto,
  InscricaoDto,
  SituacaoInscricaoCodigo,
  TipoDeCampoCodigo,
  TipoObrigatoriedadeCodigo,
} from '@uniplus/shared-data/selecao';
import { SENHA_DAS_PERSONAS } from '@uniplus/shared-e2e';
import { keycloakLogin } from './keycloak-login';
import { CABECALHOS_DA_API } from './lista-de-espera-simulada';
import { PROCESSO_ID } from './persona-da-inscricao';

export const TITULOS_DAS_SECOES = [
  'Dados iniciais',
  'Recurso contra o Resultado da Banca de Heteroidentificação',
  'Dados pessoais',
  'Fundamentação do recurso à equipe multiprofissional revisora',
  'Informações acadêmicas',
  'Condições de atendimento',
  'Documentação complementar',
  'Declarações finais',
];

type Formulario = FormularioApresentadoDoProcessoDto['formulario'];
const paginas: Formulario['paginas'] = TITULOS_DAS_SECOES.map((titulo, ordem) => ({
  codigo: `SECAO_${ordem}`,
  codigoNasRegras: `Inscricao:SECAO_${ordem}`,
  ordem,
  tipo: { codigo: 'SECAO' as Formulario['paginas'][number]['tipo']['codigo'], rotulo: 'Seção' },
  bloco: null,
  apresentacao: { titulo, descricao: null, aviso: null },
}));
const respostaObrigatoria: Formulario['regras']['paginas'][number]['itens'][number] = {
  dadoCodigo: 'RESPOSTA_FINAL',
  oferta: null,
  formato: null,
  regras: {
    exibicao: null,
    obrigatoriedade: { tipo: 'SEMPRE' as TipoObrigatoriedadeCodigo, predicado: null },
    restricoes: [],
    impedimento: null,
  },
};

function regrasDaPagina(
  pagina: Formulario['paginas'][number],
  indice: number,
): Formulario['regras']['paginas'][number] {
  return {
    codigo: pagina.codigoNasRegras as string,
    exibicao: null,
    grupos: [],
    itens: indice === 7 ? [respostaObrigatoria] : [],
  };
}

export const formulario: FormularioApresentadoDoProcessoDto = {
  codigo: 'INSCRICAO',
  obrigatorio: true,
  comprovacaoDocumental: null,
  dependenciasDaAvaliacao: null,
  dependenciasDoFator: null,
  faseId: 'fase',
  formulario: {
    titulo: 'Inscrição',
    paginas,
    termos: [],
    coleta: {
      itens: [
        {
          dadoCodigo: 'RESPOSTA_FINAL',
          ordem: 0,
          paginaCodigo: 'Inscricao:SECAO_7',
          formato: null,
          valoresSelecionaveis: null,
          apresentacao: {
            rotulo: 'Resposta final',
            tipoDeCampo: { codigo: 'TEXTO' as TipoDeCampoCodigo, rotulo: 'Texto' },
            ajuda: null,
            pedirConfirmacao: false,
          },
        },
      ],
      grupos: [],
    },
    pressupostos: { datasDeReferenciaDosDados: [], fusoDoEnvio: 'America/Belem', dados: [] },
    regras: {
      paginas: paginas.map(regrasDaPagina),
      termos: [],
      derivacoes: [],
      agregados: [],
    },
  },
};
export const avaliacao = {
  modalidades: {
    derivada: true,
    situacao: { codigo: 'CONCORRE', rotulo: 'Concorrendo' },
    itens: [],
    pendencias: [],
  },
  documentos: { fases: [] },
};
const oferta = {
  ofertaCursoOrigemId: 'oferta-1',
  nome: 'Curso de exemplo',
  cidadeDoLocalDeOferta: 'Marabá',
  regimeDeTurno: 'REGULAR',
  cursoNome: 'Curso de exemplo',
  cursoGrau: 'Bacharelado',
  unidadeOfertanteNome: 'Campus de exemplo',
  turnos: [],
};

const escolhasDeCurso = {
  ofertaCursoId: 'oferta-1',
  ofertaCursoSegundaOpcaoId: null,
  ofertaCursoListaDeEsperaId: null,
  indicaCursoDaListaDeEspera: false,
  numeroDeOpcoesDeCurso: 1,
  ofertas: [oferta],
};

function respostasDaInscricao(enviada: boolean): InscricaoDto['formulario'] {
  return {
    versaoFormularioId: 'versao',
    respostas: enviada ? { RESPOSTA_FINAL: 'Exemplo' } : {},
    derivados: {},
    datasDeReferenciaDosDerivados: {},
    grupos: {},
    aceites: [],
  };
}

export function inscricao(enviada: boolean): InscricaoDto {
  return {
    id: '0199e000-0000-7000-8000-0000000000e1',
    processoSeletivoId: PROCESSO_ID,
    situacao: {
      codigo: (enviada ? 'ENVIADA' : 'RASCUNHO') as SituacaoInscricaoCodigo,
      rotulo: enviada ? 'Enviada' : 'Rascunho',
    },
    numeroInscricao: enviada ? '2027-000001' : null,
    eTag: '"inscricao:1"',
    formulario: respostasDaInscricao(enviada),
    avaliacao: avaliacao as InscricaoDto['avaliacao'],
    escolhasDeCurso,
  };
}

function responder(rota: Route, enviada: boolean): Promise<void> {
  const headers = CABECALHOS_DA_API;
  if (rota.request().method() === 'OPTIONS') return rota.fulfill({ status: 204, headers });
  const url = rota.request().url();
  const json = url.endsWith('/formularios')
    ? [formulario]
    : url.endsWith('/avaliacoes')
      ? avaliacao
      : inscricao(enviada);
  return rota.fulfill({ headers, json });
}

export async function abrirInscricaoParaRefluxo(page: Page, enviada: boolean): Promise<void> {
  await page.route(
    /\/api\/selecao\/processos-seletivos\/[^/]+\/inscricao(?:\/(?:formularios|avaliacoes))?$/,
    (rota) => responder(rota, enviada),
  );
  await page.goto(`/inscricao/${PROCESSO_ID}`);
  await keycloakLogin(page, 'betina.neves', SENHA_DAS_PERSONAS, {
    expectRedirectTo: new RegExp(`/inscricao/${PROCESSO_ID}`),
  });
}
