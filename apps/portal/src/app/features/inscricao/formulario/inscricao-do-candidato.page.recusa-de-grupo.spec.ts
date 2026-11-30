import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { GravacaoDaInscricao } from './gravacao-da-inscricao';
import { CenarioDaInscricao, botao, campoDe } from './inscricao-do-candidato.page.testing';

import { abrirComRecusa, conferirRecusaNaTela } from './recusa-de-grupo.page.testing';

const CAMPO_RENDA = '[data-campo="FAMILIA.dois.RENDA"] input';
const TITULO = 'h4[data-campo="FAMILIA.dois"]';
const GERAL = { resumo: 'Resposta recusada' };
const CAMPO = { resumo: 'Renda, 2ª ocorrência', destino: CAMPO_RENDA };
const OCORRENCIA = { resumo: 'Integrante, 2ª ocorrência', destino: CAMPO_RENDA };
const GRUPO_ESPERADO = {
  resumo: 'Integrante',
  destino: '[data-campo="FAMILIA.um.RENDA"] input',
  tipo: 'grupo' as const,
};

describe('recusa de ocorrência no resumo da inscrição', () => {
  let cenario: CenarioDaInscricao;
  beforeEach(() => {
    cenario = CenarioDaInscricao.preparar();
  });
  afterEach(() => {
    cenario.encerrar();
  });

  it('linha 2: apresenta dado desconhecido como mensagem geral', async () => {
    const tela = await abrirComRecusa(cenario, 'DESCONHECIDO');
    await conferirRecusaNaTela(cenario, tela, GERAL);
  });

  it('linha 3: localiza o campo da ocorrência', async () => {
    const tela = await abrirComRecusa(cenario, 'FAMILIA.dois.RENDA');
    await conferirRecusaNaTela(cenario, tela, CAMPO);
  });

  it('linha 6: trata ocorrência inexistente e removida por identidade', async () => {
    const tela = await abrirComRecusa(cenario, 'FAMILIA.outra.RENDA');
    await conferirRecusaNaTela(cenario, tela, GERAL);
    cenario.fixture.debugElement.injector
      .get(GravacaoDaInscricao)
      .errosDoServidor.set([{ campo: 'FAMILIA.dois.RENDA', mensagem: 'Renda inválida.' }]);
    await cenario.atenderOFormulario();
    await cenario.clicar(botao(tela, 'Remover Integrante 2'));
    await conferirRecusaNaTela(cenario, tela, GERAL);
  });

  it('linha 7: trata subcampo desconhecido como mensagem geral', async () => {
    const tela = await abrirComRecusa(cenario, 'FAMILIA.dois.DESCONHECIDO');
    await conferirRecusaNaTela(cenario, tela, GERAL);
  });

  it.each(['FAMILIA[1]', 'FAMILIA[1].id', 'grupos.FAMILIA[1]', 'grupos.FAMILIA[1].id'])(
    'linha 8: localiza %s no primeiro subcampo visível',
    async (caminho) => {
      const tela = await abrirComRecusa(cenario, caminho);
      await conferirRecusaNaTela(cenario, tela, OCORRENCIA);
    },
  );

  it('linha 9: localiza no título quando não há subcampo visível', async () => {
    const tela = await abrirComRecusa(cenario, 'FAMILIA[1]', true);
    expect(tela.querySelector(TITULO)?.getAttribute('tabindex')).toBe('-1');
    await conferirRecusaNaTela(cenario, tela, { ...OCORRENCIA, destino: TITULO, tipo: 'titulo' });
  });

  it('linha 11: trata posição inexistente e ocorrência removida', async () => {
    const tela = await abrirComRecusa(cenario, 'FAMILIA[2]');
    await conferirRecusaNaTela(cenario, tela, GERAL);
    cenario.fixture.debugElement.injector
      .get(GravacaoDaInscricao)
      .errosDoServidor.set([{ campo: 'FAMILIA[1]', mensagem: 'Renda inválida.' }]);
    await cenario.atenderOFormulario();
    await cenario.clicar(botao(tela, 'Remover Integrante 2'));
    await conferirRecusaNaTela(cenario, tela, GERAL);
  });

  it.each([
    ['12', 'FAMILIA'],
    ['13', 'FAMILIA.dois'],
  ])('linha %s: mantém a mensagem junto ao grupo', async (_linha, caminho) => {
    const tela = await abrirComRecusa(cenario, caminho);
    await conferirRecusaNaTela(cenario, tela, GRUPO_ESPERADO);
    expect(tela.querySelector(TITULO)?.getAttribute('aria-describedby')).toBeNull();
  });

  it.each([
    ['14', 'DESCONHECIDO[0]'],
    ['14', 'DESCONHECIDO.um.CAMPO'],
    ['14', 'DESCONHECIDO.x'],
    ['14', 'grupos.DESCONHECIDO.um.CAMPO'],
    ['14', 'grupos.DESCONHECIDO.x'],
    ['14', 'grupos.DESCONHECIDO[0]'],
    ['15', 'aceites[0]'],
    ['15', 'aceites[0].campo'],
    ['16', 'FAMILIA[]'],
    ['16', 'FAMILIA[-1]'],
    ['16', 'FAMILIA.um.'],
    ['16', ''],
  ])('linha %s: apresenta caminho %s como geral', async (_linha, caminho) => {
    const tela = await abrirComRecusa(cenario, caminho);
    await conferirRecusaNaTela(cenario, tela, GERAL);
  });

  it('associa a recusa ao campo e o focaliza pelo resumo', async () => {
    const tela = await cenario.abrir();
    cenario.fixture.debugElement.injector
      .get(GravacaoDaInscricao)
      .errosDoServidor.set([{ campo: 'NOME', mensagem: 'Nome recusado.' }]);
    await cenario.atenderOFormulario();
    const campo = campoDe(tela, 'NOME');
    expect(campo.getAttribute('aria-invalid')).toBe('true');
    expect(tela.querySelector(`#${campo.getAttribute('aria-describedby')}`)?.textContent).toContain(
      'Nome recusado.',
    );
    await cenario.clicar(botao(tela, 'Nome completo'));
    expect(document.activeElement).toBe(campo);
  });

  it.each(['FAMILIA.dois.RENDA', 'FAMILIA[1]', 'FAMILIA[1].id'])(
    'liga %s ao segundo campo, ao resumo e ao leitor de tela',
    async (caminho) => {
      const tela = await abrirComRecusa(cenario, caminho);
      const campo = campoDe(tela, 'FAMILIA.dois.RENDA');
      expect(campo.getAttribute('aria-invalid')).toBe('true');
      expect(
        tela.querySelector(`#${campo.getAttribute('aria-describedby')}`)?.textContent,
      ).toContain('Renda inválida.');
      await cenario.clicar(
        botao(tela, caminho.includes('[') ? 'Integrante, 2ª ocorrência' : 'Renda, 2ª ocorrência'),
      );
      expect(document.activeElement).toBe(campo);
    },
  );

  it('mantém a recusa na mesma identidade ao remover uma ocorrência anterior', async () => {
    const tela = await abrirComRecusa(cenario, 'FAMILIA[1].id');
    await cenario.clicar(botao(tela, 'Remover Integrante 1'));
    const campo = campoDe(tela, 'FAMILIA.dois.RENDA');
    await cenario.clicar(botao(tela, 'Integrante, 1ª ocorrência'));
    expect(document.activeElement).toBe(campo);
    expect(campo.getAttribute('aria-invalid')).toBe('true');
  });

  it('mostra mensagem geral ao remover a própria ocorrência recusada', async () => {
    const tela = await abrirComRecusa(cenario, 'FAMILIA[1].id');
    await cenario.clicar(botao(tela, 'Remover Integrante 2'));
    expect(tela.querySelector('ui-alert[variant="danger"]')?.textContent).toContain(
      'Renda inválida.',
    );
    const resumo = tela.querySelector('#inscricao-recusas-titulo')?.parentElement;
    expect(resumo?.textContent).toContain('Resposta recusada: Renda inválida.');
    expect(resumo?.querySelector('button')).toBeNull();
  });

  it('mostra ocorrência inexistente como mensagem geral sem navegação', async () => {
    const tela = await abrirComRecusa(cenario, 'grupos.FAMILIA[2].id');
    expect(tela.querySelector('ui-alert[variant="danger"]')?.textContent).toContain(
      'Renda inválida.',
    );
    const resumo = tela.querySelector('#inscricao-recusas-titulo')?.parentElement;
    expect(resumo?.textContent).toContain('Resposta recusada: Renda inválida.');
    expect(resumo?.querySelector('button')).toBeNull();
  });

  it('mostra caminho antigo desconhecido junto ao grupo', async () => {
    const tela = await abrirComRecusa(cenario, 'FAMILIA.antigo');
    expect(
      tela.querySelector('fieldset.formulario-candidato__grupo .field__error')?.textContent,
    ).toContain('Renda inválida.');
  });

  it('mantém o caminho antigo somente junto do grupo', async () => {
    const tela = await abrirComRecusa(cenario, 'FAMILIA.dois', true);
    const grupo = tela.querySelector('fieldset.formulario-candidato__grupo');
    const titulo = grupo?.querySelectorAll('h4')[1];
    expect(grupo?.querySelectorAll('.field__error')).toHaveLength(1);
    expect(grupo?.querySelector('.field__error')?.textContent).toContain('Renda inválida.');
    expect(titulo?.getAttribute('aria-describedby')).toBeNull();
  });

  it('navega ao primeiro controle do grupo', async () => {
    const tela = await abrirComRecusa(cenario, 'FAMILIA.dois');
    await cenario.clicar(botao(tela, 'Integrante'));
    expect(document.activeElement).toBe(campoDe(tela, 'FAMILIA.um.RENDA'));
  });

  it('escolhe o primeiro subcampo visível da ocorrência', async () => {
    const tela = await abrirComRecusa(cenario, 'FAMILIA[1].id', true, true);
    const campo = campoDe(tela, 'FAMILIA.dois.OUTRO_CAMPO');
    expect(campo.getAttribute('aria-invalid')).toBe('true');
    await cenario.clicar(botao(tela, 'Integrante, 2ª ocorrência'));
    expect(document.activeElement).toBe(campo);
  });

  it('liga a recusa ao título quando nenhum subcampo está visível', async () => {
    const tela = await abrirComRecusa(cenario, 'FAMILIA[1].id', true);
    const titulo = Array.from(tela.querySelectorAll('h4')).find((h) =>
      h.textContent?.includes('2'),
    );
    expect(titulo?.getAttribute('tabindex')).toBe('-1');
    expect(titulo?.getAttribute('aria-invalid')).toBeNull();
    expect(
      tela.querySelector(`#${titulo?.getAttribute('aria-describedby')}`)?.textContent,
    ).toContain('Renda inválida.');
    await cenario.clicar(botao(tela, 'Integrante, 2ª ocorrência'));
    expect(document.activeElement).toBe(titulo);
  });
});
