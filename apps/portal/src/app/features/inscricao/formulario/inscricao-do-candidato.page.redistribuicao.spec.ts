import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { GravacaoDaInscricao } from './gravacao-da-inscricao';
import {
  CenarioDaInscricao,
  botao,
  campoDe,
  inscricao,
} from './inscricao-do-candidato.page.testing';
import { formularioComGrupo } from './recusa-de-grupo.page.testing';

const RECUSAS = [
  { campo: 'NOME', mensagem: 'Nome recusado.' },
  { campo: 'FAMILIA[1]', mensagem: 'Integrante recusado.' },
];

const INSCRICAO = inscricao({
  grupos: {
    FAMILIA: [
      { id: 'um', respostas: {} },
      { id: 'dois', respostas: {} },
    ],
  },
});

async function abrir(cenario: CenarioDaInscricao): Promise<HTMLElement> {
  cenario.servico.formularios = [formularioComGrupo()];
  cenario.servico.inscricao = INSCRICAO;
  const tela = await cenario.abrir();
  await recusar(cenario);
  expect(tela.textContent).toContain('Nome recusado.');
  expect(tela.textContent).toContain('Integrante recusado.');
  return tela;
}

async function recusar(cenario: CenarioDaInscricao): Promise<void> {
  cenario.fixture.debugElement.injector.get(GravacaoDaInscricao).errosDoServidor.set([...RECUSAS]);
  await cenario.atenderOFormulario();
}

async function corrigirERemover(cenario: CenarioDaInscricao, tela: HTMLElement): Promise<void> {
  const nome = campoDe(tela, 'NOME');
  expect(nome.getAttribute('aria-invalid')).toBe('true');
  nome.value = 'Nome corrigido';
  nome.dispatchEvent(new Event('input'));
  await cenario.atenderOFormulario();
  expect(nome.getAttribute('aria-invalid')).not.toBe('true');
  const remover = botao(tela, 'Remover Integrante 2');
  campoDe(tela, 'FAMILIA.um.RENDA').focus();
  await cenario.clicar(remover);
}

describe('redistribuição das recusas', () => {
  let cenario: CenarioDaInscricao;
  beforeEach(() => {
    cenario = CenarioDaInscricao.preparar();
  });
  afterEach(() => {
    cenario.encerrar();
  });

  it('não devolve o erro corrigido nem muda o foco ao remover a ocorrência recusada', async () => {
    const tela = await abrir(cenario);
    await corrigirERemover(cenario, tela);
    expect(campoDe(tela, 'NOME').getAttribute('aria-invalid')).not.toBe('true');
    expect(tela.textContent).not.toContain('Nome recusado.');
    expect(document.activeElement).toBe(campoDe(tela, 'FAMILIA.um.RENDA'));
  });

  it('mostra novamente e focaliza o erro de uma nova resposta do servidor', async () => {
    const tela = await abrir(cenario);
    await corrigirERemover(cenario, tela);
    await recusar(cenario);
    expect(campoDe(tela, 'NOME').getAttribute('aria-invalid')).toBe('true');
    expect(tela.textContent).toContain('Nome recusado.');
    expect(document.activeElement).toBe(campoDe(tela, 'NOME'));
  });
});
