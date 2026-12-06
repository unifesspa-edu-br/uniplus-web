import type { Page, Route } from '@playwright/test';
import type { FormularioApresentadoDoProcessoDto } from '@uniplus/shared-data/selecao';
import { SENHA_DAS_PERSONAS } from '@uniplus/shared-e2e';
import { avaliacao, formulario, inscricao } from './inscricao-para-refluxo';
import { keycloakLogin } from './keycloak-login';
import { CABECALHOS_DA_API } from './lista-de-espera-simulada';

const PROCESSO_ID = '0199e000-0000-7000-8000-000000000001';

export const ROTULO_DOS_TIPOS = 'Quais são os seus tipos de deficiência?';
export const AJUDA_DOS_TIPOS =
  'Marque todos os que se aplicam a você. Quem tem deficiência múltipla marca cada uma delas.';
export const TIPOS = ['Deficiência auditiva', 'Deficiência visual'];
const pagina = 'Inscricao:RESERVA';
const regra = {
  exibicao: null,
  obrigatoriedade: { tipo: 'SEMPRE', predicado: null },
  restricoes: [],
  impedimento: null,
};
const condicao = [[{ dado: 'PCD', operador: 'IGUAL', valor: true }]];
const campos = [
  {
    dadoCodigo: 'PCD',
    ordem: 0,
    paginaCodigo: pagina,
    formato: null,
    valoresSelecionaveis: null,
    apresentacao: {
      rotulo: 'Você é pessoa com deficiência?',
      tipoDeCampo: { codigo: 'SIM_OU_NAO', rotulo: 'Sim ou não' },
      ajuda: null,
      pedirConfirmacao: false,
    },
  },
  {
    dadoCodigo: 'TIPO_DEFICIENCIA',
    ordem: 1,
    paginaCodigo: pagina,
    formato: null,
    valoresSelecionaveis: TIPOS.map((descricao, ordem) => ({
      codigo: ['AUDITIVA', 'VISUAL'][ordem],
      descricao,
      ordem,
    })),
    apresentacao: {
      rotulo: ROTULO_DOS_TIPOS,
      tipoDeCampo: { codigo: 'ESCOLHA_MULTIPLA', rotulo: 'Escolha múltipla' },
      ajuda: AJUDA_DOS_TIPOS,
      pedirConfirmacao: false,
    },
  },
];
const formularioDaReserva = {
  ...formulario,
  formulario: {
    ...formulario.formulario,
    paginas: [
      {
        codigo: 'RESERVA',
        codigoNasRegras: pagina,
        ordem: 0,
        tipo: { codigo: 'SECAO', rotulo: 'Seção' },
        bloco: null,
        apresentacao: { titulo: 'Reserva de vagas', descricao: null, aviso: null },
      },
    ],
    coleta: { itens: campos, grupos: [] },
    regras: {
      ...formulario.formulario.regras,
      paginas: [
        {
          codigo: pagina,
          exibicao: null,
          grupos: [],
          itens: [
            { dadoCodigo: 'PCD', oferta: null, formato: null, regras: regra },
            {
              dadoCodigo: 'TIPO_DEFICIENCIA',
              oferta: null,
              formato: null,
              regras: { ...regra, exibicao: condicao },
            },
          ],
        },
      ],
    },
  },
} as FormularioApresentadoDoProcessoDto;

function responder(rota: Route): Promise<void> {
  const headers = CABECALHOS_DA_API;
  if (rota.request().method() === 'OPTIONS') return rota.fulfill({ status: 204, headers });
  const url = rota.request().url();
  const json = url.endsWith('/formularios')
    ? [formularioDaReserva]
    : url.endsWith('/avaliacoes')
      ? avaliacao
      : { ...inscricao(false), processoSeletivoId: PROCESSO_ID };
  return rota.fulfill({ headers, json });
}

export async function abrirReservaSimulada(page: Page): Promise<void> {
  await page.route(
    /\/api\/selecao\/processos-seletivos\/[^/]+\/inscricao(?:\/(?:formularios|avaliacoes))?$/,
    responder,
  );
  await page.goto(`/inscricao/${PROCESSO_ID}`);
  await keycloakLogin(page, 'betina.neves', SENHA_DAS_PERSONAS, {
    expectRedirectTo: new RegExp(`/inscricao/${PROCESSO_ID}`),
  });
}
