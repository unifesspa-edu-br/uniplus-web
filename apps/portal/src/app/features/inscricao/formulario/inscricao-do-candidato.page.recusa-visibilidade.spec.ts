import { OperadorCodigo } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GravacaoDaInscricao } from './gravacao-da-inscricao';
import { CenarioDaInscricao, campoDe, inscricao } from './inscricao-do-candidato.page.testing';
import { conferirRecusaNaTela, formularioComGrupo } from './recusa-de-grupo.page.testing';

type Pagina = ReturnType<typeof formularioComGrupo>['formulario']['regras']['paginas'][number];
type Grupo = Pagina['grupos'][number];
type Subitem = Grupo['subitens'][number];

function subitemCondicional(subitem: Subitem, indice: number, alternativa: boolean): Subitem {
  const valor = indice === 0 ? 'Ana Silva' : 'Bia Silva';
  const exibicao =
    indice === 0 || alternativa ? [[{ dado: 'NOME', operador: OperadorCodigo.IGUAL, valor }]] : [];
  return { ...subitem, regras: { ...subitem.regras, exibicao } };
}

function paginaCondicional(pagina: Pagina, alternativa: boolean): Pagina {
  const grupos = pagina.grupos.map((grupo) => ({
    ...grupo,
    subitens: grupo.subitens.map((subitem, i) => subitemCondicional(subitem, i, alternativa)),
  }));
  return { ...pagina, grupos };
}

function formularioCondicional(alternativa: boolean) {
  const formulario = formularioComGrupo();
  const regras = formulario.formulario.regras;
  const paginas = regras.paginas.map((p, i) => (i ? p : paginaCondicional(p, alternativa)));
  return {
    ...formulario,
    formulario: { ...formulario.formulario, regras: { ...regras, paginas } },
  };
}

async function abrir(cenario: CenarioDaInscricao, caminho: string, alternativa = false) {
  cenario.servico.formularios = [formularioCondicional(alternativa)];
  cenario.servico.inscricao = inscricao({ grupos: { FAMILIA: [{ id: 'um', respostas: {} }] } });
  const tela = await cenario.abrir();
  cenario.fixture.debugElement.injector
    .get(GravacaoDaInscricao)
    .errosDoServidor.set([{ campo: caminho, mensagem: 'Renda inválida.' }]);
  await cenario.atenderOFormulario();
  return tela;
}

async function mudarNome(cenario: CenarioDaInscricao, tela: HTMLElement, valor: string) {
  const campo = campoDe(tela, 'NOME');
  campo.value = valor;
  campo.dispatchEvent(new Event('input'));
  await cenario.atenderOFormulario();
}

const titulo = 'h4[data-campo="FAMILIA.um"]';
const renda = '[data-campo="FAMILIA.um.RENDA"] input';
const nome = '[data-campo="FAMILIA.um.OUTRO_CAMPO"] input';
const campo = { resumo: 'Renda, 1ª ocorrência', destino: renda };
const ocorrencia = { resumo: 'Integrante, 1ª ocorrência', destino: renda };

describe('recusa e mudanças de visibilidade na inscrição', () => {
  let cenario: CenarioDaInscricao;
  beforeEach(() => {
    cenario = CenarioDaInscricao.preparar();
  });
  afterEach(() => {
    cenario.encerrar();
  });

  it('linha 4: usa outro subcampo visível da mesma ocorrência', async () => {
    const tela = await abrir(cenario, 'FAMILIA.um.RENDA', true);
    await mudarNome(cenario, tela, 'Bia Silva');
    await conferirRecusaNaTela(cenario, tela, { ...campo, destino: nome });
  });

  it('linha 4: usa o título quando nenhum subcampo está visível', async () => {
    const tela = await abrir(cenario, 'FAMILIA.um.RENDA');
    await mudarNome(cenario, tela, 'Bia Silva');
    await conferirRecusaNaTela(cenario, tela, { ...campo, destino: titulo, tipo: 'titulo' });
  });

  it('linha 5: retorna ao campo quando ele volta a aparecer', async () => {
    const tela = await abrir(cenario, 'FAMILIA.um.RENDA');
    await mudarNome(cenario, tela, 'Bia Silva');
    await conferirRecusaNaTela(cenario, tela, { ...campo, destino: titulo, tipo: 'titulo' });
    await mudarNome(cenario, tela, 'Ana Silva');
    await conferirRecusaNaTela(cenario, tela, campo);
  });

  it('linha 10: recalcula entre campo e título na mesma ocorrência', async () => {
    const tela = await abrir(cenario, 'FAMILIA[0]');
    await mudarNome(cenario, tela, 'Ana Silva');
    await conferirRecusaNaTela(cenario, tela, ocorrencia);
    await mudarNome(cenario, tela, 'Bia Silva');
    await conferirRecusaNaTela(cenario, tela, { ...ocorrencia, destino: titulo, tipo: 'titulo' });
    await mudarNome(cenario, tela, 'Ana Silva');
    await conferirRecusaNaTela(cenario, tela, ocorrencia);
    expect(tela.querySelector(titulo)?.getAttribute('aria-invalid')).toBeNull();
  });
});
