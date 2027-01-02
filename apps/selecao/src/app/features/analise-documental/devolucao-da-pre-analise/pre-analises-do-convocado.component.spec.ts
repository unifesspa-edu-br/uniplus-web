import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { URL_DO_CADASTRO } from '../cadastro/cadastro.testing';
import { APURADA, CADASTRO_EM_VOTACAO, TelaDaVotacao } from '../votacao/votacao.testing';
import {
  BANCA_1,
  BANCA_2,
  CADASTRO_DE_QUEM_CONDUZ,
  HABILITACAO,
  PreAnalisesNaTela,
  ROTA_DAS_PRE_ANALISES,
  SEGUNDA,
  impedida,
  preAnalise,
} from './pre-analises.testing';

describe('pré-análises da pessoa candidata', () => {
  let tela: PreAnalisesNaTela;

  beforeEach(() => {
    tela = new PreAnalisesNaTela();
  });

  afterEach(() => tela.desmontar());

  it('não lê antes do pedido, porque a leitura registra acesso', async () => {
    await tela.abrir(CADASTRO_DE_QUEM_CONDUZ);

    tela.http.expectNone(ROTA_DAS_PRE_ANALISES);
    expect(tela.textoDaSecao()).toContain('Pré-análises da pessoa candidata');
    expect(tela.botao('Ver pré-análises')).toBeDefined();
  });

  it('não aparece a quem não conduz a banca', async () => {
    await tela.abrir({ ...CADASTRO_DE_QUEM_CONDUZ, podeDevolver: undefined });

    expect(tela.textoDaSecao()).toBe('');
  });

  it('anuncia o carregamento, mantém o foco no botão e diz quantas encontrou', async () => {
    await tela.abrir(CADASTRO_DE_QUEM_CONDUZ);
    const botao = tela.botao('Ver pré-análises');
    botao.focus();
    await tela.clicar('Ver pré-análises');

    const situacao = tela.um('#sel-pre-analises-situacao');
    expect(situacao.getAttribute('role')).toBe('status');
    expect(situacao.textContent?.trim()).toBe('Carregando as pré-análises');
    botao.click();
    await tela.responderLista([preAnalise(), SEGUNDA]);

    expect(situacao.textContent?.trim()).toBe('2 pré-análises encontradas.');
    expect(document.activeElement).toBe(botao);
    expect(botao.textContent?.trim()).toBe('Atualizar pré-análises');
  });

  it.each([
    [1, '1 pré-análise encontrada.'],
    [0, 'Esta pessoa candidata não tem pré-análise ligada a esta banca.'],
  ])('com %s pré-análise, diz isso por escrito', async (quantidade, texto) => {
    await tela.ver([preAnalise()].slice(0, quantidade));

    expect(tela.um('#sel-pre-analises-situacao').textContent?.trim()).toBe(texto);
  });

  it('só lê de novo quando a pessoa pede para atualizar', async () => {
    await tela.ver([preAnalise()]);
    tela.http.expectNone(ROTA_DAS_PRE_ANALISES);

    await tela.clicar('Atualizar pré-análises');
    await tela.responderLista([preAnalise(), SEGUNDA]);

    expect(tela.todos('sel-pre-analise-do-convocado')).toHaveLength(2);
  });

  it('a falha ao ler oferece tentar de novo e, lida a lista, leva o foco ao título', async () => {
    await tela.abrir(CADASTRO_DE_QUEM_CONDUZ);
    await tela.clicar('Ver pré-análises');
    await tela.recusar(tela.pedidoDaLista(), 500, {});

    expect(tela.textoDaSecao()).toContain('Não foi possível carregar as pré-análises');
    tela.botao('Tentar novamente').focus();
    await tela.clicar('Tentar novamente');
    await tela.responderLista([preAnalise()]);
    expect(tela.todos('sel-pre-analise-do-convocado')).toHaveLength(1);
    expect(document.activeElement?.textContent?.trim()).toBe('Pré-análises da pessoa candidata');
  });

  it('dá a cada pré-análise o nome da banca, a situação, a conclusão e o prazo', async () => {
    await tela.ver([preAnalise(), SEGUNDA]);

    expect(tela.titulos('sel-pre-analise-do-convocado h3')).toEqual([BANCA_1, BANCA_2]);
    expect(tela.dados(BANCA_1)).toEqual({
      Situação: 'Concluída',
      'Concluída em': '30/01/2027, 11:20, horário de Belém',
      'Prazo de envio (Habilitação)': 'até 02/02/2027, 23:59, horário de Belém',
    });
  });

  it('sem conclusão, diz «Não concluída» e não mostra a data', async () => {
    await tela.ver([impedida(['Ainda não concluída.'], { situacao: null, concluidaEm: null })]);

    expect(tela.dados(BANCA_1)['Situação']).toBe('Não concluída');
    expect(Object.keys(tela.dados(BANCA_1))).not.toContain('Concluída em');
  });

  it('diz o prazo encerrado e o formulário sem data de fim, chamando pela posição o sem título', async () => {
    const encerrado = { ...HABILITACAO, prazoEncerrado: true };
    const semFim = { ...HABILITACAO, formularioCodigo: 'X', titulo: null, fimDoPrazo: null };

    await tela.ver([preAnalise({ formularios: [encerrado, semFim] })]);

    expect(tela.dados(BANCA_1)['Prazo de envio (Habilitação)']).toBe(
      'encerrado em 02/02/2027, 23:59, horário de Belém',
    );
    expect(tela.dados(BANCA_1)['Prazo de envio (formulário 2)']).toBe('sem data de fim');
  });

  it.each([
    [['O prazo de envio terminou.']],
    [['O resultado já foi publicado.', 'Quem pré-analisou não está em exercício.']],
  ])('mostra todos os motivos da API, na ordem recebida: %j', async (motivos) => {
    await tela.ver([impedida(motivos)]);

    const item = tela.pre(BANCA_1);
    expect(item.textContent).toContain('Esta pré-análise não pode ser devolvida:');
    expect(Array.from(item.querySelectorAll('li'), (li) => li.textContent?.trim())).toEqual(
      motivos,
    );
    expect(item.querySelector('ul')?.classList).toContain('wrap-anywhere');
  });

  it('sem motivo da API, diz que não é possível devolver agora', async () => {
    await tela.ver([impedida([])]);

    expect(tela.pre(BANCA_1).querySelector('li')?.textContent?.trim()).toBe(
      'Não é possível devolver esta pré-análise agora.',
    );
  });

  it('descarta a lista quando o cadastro deixa de ser conduzido pela pessoa', async () => {
    await tela.ver([preAnalise()]);
    await tela.clicar('Atualizar cadastro');
    await tela.responder({ ...CADASTRO_DE_QUEM_CONDUZ, podeDevolver: undefined });

    expect(tela.textoDaSecao()).toBe('');
    tela.http.expectNone(URL_DO_CADASTRO);
  });
});

describe('pré-análises no cadastro para votação', () => {
  let tela: TelaDaVotacao;

  beforeEach(() => {
    tela = new TelaDaVotacao();
  });

  afterEach(() => tela.desmontar());

  it('são oferecidas a quem conduz e lidas só a pedido', async () => {
    const cadastro = { ...CADASTRO_EM_VOTACAO, podeDevolver: false, impedimentosDaDevolucao: [] };
    await tela.abrirCom(APURADA, cadastro);
    tela.http.expectNone(ROTA_DAS_PRE_ANALISES);

    await tela.clicar('Ver pré-análises');
    tela.http.expectOne(ROTA_DAS_PRE_ANALISES).flush([preAnalise()]);
    await tela.assentar();

    expect(tela.titulos('sel-pre-analise-do-convocado h3')).toEqual([BANCA_1]);
  });
});
