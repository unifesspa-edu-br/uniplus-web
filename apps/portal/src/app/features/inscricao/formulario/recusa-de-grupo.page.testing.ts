import { expect } from 'vitest';
import { TipoDeCampoCodigo, TipoObrigatoriedadeCodigo } from '@uniplus/shared-data/selecao';
import { GravacaoDaInscricao } from './gravacao-da-inscricao';
import { CenarioDaInscricao, inscricao } from './inscricao-do-candidato.page.testing';
import {
  DADOS,
  FORMULARIO_DE_INSCRICAO_MOCK,
  campoColetado,
  comFormulario,
  item,
} from './inscricao-do-candidato.testing';

const OCORRENCIAS = { minimo: 0, maximo: null, incluiCandidato: false };
const focoAntesDaRecusa = new WeakMap<CenarioDaInscricao, Element | null>();
const GRUPO = {
  codigo: 'FAMILIA',
  ordem: 0,
  paginaCodigo: DADOS,
  rotulo: 'Integrante',
  ocorrencias: OCORRENCIAS,
  subitens: [
    campoColetado('RENDA', 'Renda', TipoDeCampoCodigo.NUMERO),
    { ...campoColetado('OUTRO_CAMPO', 'Nome', TipoDeCampoCodigo.TEXTO), ordem: 1 },
  ],
};
const REGRA = {
  codigo: 'FAMILIA',
  ocorrencias: OCORRENCIAS,
  regras: {
    exibicao: null,
    obrigatoriedade: { tipo: TipoObrigatoriedadeCodigo.SEMPRE, predicado: null },
  },
  subitens: [item('RENDA')],
};

export function formularioComGrupo(ocultarRenda = false, mostrarNome = false) {
  const { coleta, regras } = FORMULARIO_DE_INSCRICAO_MOCK.formulario;
  return comFormulario(FORMULARIO_DE_INSCRICAO_MOCK, {
    coleta: { ...coleta, grupos: [GRUPO] },
    regras: {
      ...regras,
      paginas: regras.paginas.map((pagina, indice) =>
        indice === 0
          ? { ...pagina, grupos: [grupoComVisibilidade(ocultarRenda, mostrarNome)] }
          : pagina,
      ),
    },
  });
}

function grupoComVisibilidade(ocultarRenda: boolean, mostrarNome: boolean) {
  const renda = item('RENDA');
  return {
    ...REGRA,
    subitens: [
      { ...renda, regras: { ...renda.regras, exibicao: ocultarRenda ? [] : null } },
      {
        ...item('OUTRO_CAMPO'),
        regras: { ...item('OUTRO_CAMPO').regras, exibicao: mostrarNome ? null : [] },
      },
    ],
  };
}

export async function abrirComRecusa(
  cenario: CenarioDaInscricao,
  campo: string,
  ocultarRenda = false,
  mostrarNome = false,
): Promise<HTMLElement> {
  prepararGrupo(cenario, ocultarRenda, mostrarNome);
  const tela = await cenario.abrir();
  focoAntesDaRecusa.set(cenario, document.activeElement);
  cenario.fixture.debugElement.injector
    .get(GravacaoDaInscricao)
    .errosDoServidor.set([{ campo, mensagem: 'Renda inválida.' }]);
  await cenario.atenderOFormulario();
  return tela;
}

function prepararGrupo(cenario: CenarioDaInscricao, ocultarRenda: boolean, mostrarNome: boolean) {
  cenario.servico.formularios = [formularioComGrupo(ocultarRenda, mostrarNome)];
  cenario.servico.inscricao = inscricaoComIntegrantes();
}

function inscricaoComIntegrantes() {
  return inscricao({
    grupos: {
      FAMILIA: [
        { id: 'um', respostas: {} },
        { id: 'dois', respostas: {} },
      ],
    },
  });
}

type EsperaDaRecusa = { resumo: string; destino?: string; tipo?: 'campo' | 'titulo' | 'grupo' };

export async function conferirRecusaNaTela(
  cenario: CenarioDaInscricao,
  tela: HTMLElement,
  espera: EsperaDaRecusa,
): Promise<void> {
  const resumo = tela.querySelector('#inscricao-recusas-titulo')?.parentElement;
  const botao = resumo?.querySelector<HTMLButtonElement>('button');
  if (!espera.destino) return conferirRecusaGeral(cenario, tela, botao);
  expect(resumo?.textContent).toContain(`${espera.resumo}: Renda inválida.`);
  expect(botao).toBeTruthy();
  await cenario.clicar(botao as HTMLButtonElement);
  conferirDestino(tela, espera);
}

function conferirDestino(tela: HTMLElement, espera: EsperaDaRecusa): void {
  const destino = tela.querySelector<HTMLElement>(espera.destino as string);
  expect(destino).toBeTruthy();
  conferirMensagem(tela, destino, espera.tipo);
  expect(document.activeElement).toBe(destino);
}

function conferirRecusaGeral(
  cenario: CenarioDaInscricao,
  tela: HTMLElement,
  botao: HTMLButtonElement | null | undefined,
): void {
  expect(botao).toBeNull();
  expect(document.activeElement).toBe(focoAntesDaRecusa.get(cenario));
  expect(
    tela.querySelector('#inscricao-recusas-titulo + ul [role="alert"]')?.textContent,
  ).toContain('Resposta recusada: Renda inválida.');
}

function conferirMensagem(
  tela: HTMLElement,
  destino: HTMLElement | null,
  tipo: EsperaDaRecusa['tipo'],
): void {
  if (tipo === 'grupo') {
    conferirMensagemDoGrupo(tela);
    return;
  }
  expect(destino?.getAttribute('aria-invalid')).toBe(tipo === 'titulo' ? null : 'true');
  const descricao = destino?.getAttribute('aria-describedby');
  expect(descricao).toBeTruthy();
  expect(tela.querySelector(`#${descricao}`)?.textContent).toContain('Renda inválida.');
}

function conferirMensagemDoGrupo(tela: HTMLElement): void {
  expect(
    tela.querySelector('fieldset.formulario-candidato__grupo .field__error')?.textContent,
  ).toContain('Renda inválida.');
}
