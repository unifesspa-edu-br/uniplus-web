import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, type Route } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { appRoutes } from '../../../app.routes';
import { URL_DO_CADASTRO } from '../cadastro/cadastro.testing';
import {
  BANCA_1,
  BANCA_2,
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

  const titulo = () => tela.um('h1');
  const itens = () => tela.todos('sel-pre-analise-do-convocado');

  it('lê a lista uma vez ao abrir, sem pedir o cadastro da análise', async () => {
    await tela.ver([preAnalise()]);

    tela.http.expectNone(ROTA_DAS_PRE_ANALISES);
    tela.http.expectNone(URL_DO_CADASTRO);
    expect(titulo().textContent?.trim()).toBe('Pré-análises da pessoa candidata');
    expect(itens()).toHaveLength(1);
  });

  it.each([
    [403, 'Você não tem acesso a estas pré-análises.'],
    [404, 'Estas pré-análises não estão disponíveis para você.'],
  ])('recusada a leitura com %s, mostra só o motivo, que recebe o foco', async (status, motivo) => {
    await tela.assentar();

    await tela.recusar(tela.pedidoDaLista(), status, {});

    const retirado = tela.um('sel-cadastro-retirado');
    expect(retirado.textContent).toContain('Não é possível ver estas pré-análises');
    expect(retirado.textContent).toContain(motivo);
    expect(document.activeElement).toBe(retirado);
    expect(tela.textoDaSecao()).not.toContain('Atualizar pré-análises');
    expect(tela.todos('ui-falha-de-leitura button')).toHaveLength(0);
  });

  it('recusada a nova tentativa, o foco fica no motivo, e não no título', async () => {
    await tela.assentar();
    await tela.recusar(tela.pedidoDaLista(), 500, {});
    tela.botao('Tentar novamente').focus();
    await tela.clicar('Tentar novamente');

    await tela.recusar(tela.pedidoDaLista(), 403, {});

    expect(document.activeElement).toBe(tela.um('sel-cadastro-retirado'));
  });

  it('perdido o acesso ao atualizar, as pré-análises saem da tela', async () => {
    await tela.ver([preAnalise()]);
    expect(itens()).toHaveLength(1);

    await tela.clicar('Atualizar pré-análises');
    await tela.recusar(tela.pedidoDaLista(), 403, {});

    expect(itens()).toHaveLength(0);
    expect(tela.texto()).not.toContain(BANCA_1);
    expect(document.activeElement).toBe(tela.um('sel-cadastro-retirado'));
  });

  it('anuncia o carregamento, mantém o foco no botão e diz quantas encontrou', async () => {
    await tela.assentar();
    const botao = tela.botao('Atualizar pré-análises');
    const situacao = tela.um('#sel-pre-analises-situacao');
    botao.focus();

    expect(situacao.getAttribute('role')).toBe('status');
    expect(situacao.textContent?.trim()).toBe('Carregando as pré-análises');
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    botao.click();
    await tela.responderLista([preAnalise(), SEGUNDA]);

    expect(situacao.textContent?.trim()).toBe('2 pré-análises encontradas.');
    expect(document.activeElement).toBe(botao);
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

    expect(itens()).toHaveLength(2);
  });

  it('a falha ao ler oferece tentar de novo e, lida a lista, leva o foco ao título', async () => {
    await tela.assentar();
    await tela.recusar(tela.pedidoDaLista(), 500, {});

    expect(tela.textoDaSecao()).toContain('Não foi possível carregar as pré-análises');
    tela.botao('Tentar novamente').focus();
    await tela.clicar('Tentar novamente');
    await tela.responderLista([preAnalise()]);
    expect(itens()).toHaveLength(1);
    expect(document.activeElement).toBe(titulo());
  });

  it('dá a cada pré-análise o nome da banca, a situação, a conclusão e o prazo', async () => {
    await tela.ver([preAnalise(), SEGUNDA]);

    expect(tela.titulos('sel-pre-analise-do-convocado h2')).toEqual([BANCA_1, BANCA_2]);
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
});

const PESSOA = 'inscrição 2027000001, Pessoa Candidata 1, Ampla concorrência, chamada 1';
const SEM_O_NOME =
  'O nome da pessoa candidata não fica guardado quando a página é recarregada ou aberta em outra aba.';
const DA_BANCA = '/processo-seletivo/p/fases/f/etapas/e/bancas/b';

/** A rota do aplicativo, sem as guardas, que têm teste próprio. */
function rotaDasPreAnalises(trabalho: string): Route {
  const rota = appRoutes
    .flatMap(({ children }) => children ?? [])
    .find(({ path }) => path?.endsWith(`/${trabalho}/:avaliacaoId/pre-analises`));
  if (!rota) throw new Error(`Sem a rota das pré-análises em ${trabalho}`);
  return { ...rota, canActivate: [], canDeactivate: [] };
}

/** A página aberta por uma navegação de verdade, que é o que leva a pessoa até ela. */
async function navegar(trabalho: string, info?: object): Promise<HTMLElement> {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([rotaDasPreAnalises(trabalho)]),
      provideHttpClient(withInterceptors([apiResultInterceptor])),
      provideHttpClientTesting(),
      { provide: SELECAO_BASE_PATH, useValue: '' },
    ],
  });
  const harness = await RouterTestingHarness.create();
  await TestBed.inject(Router).navigateByUrl(`${DA_BANCA}/${trabalho}/a1/pre-analises`, { info });
  harness.detectChanges();
  return harness.routeNativeElement as HTMLElement;
}

const texto = (elemento: HTMLElement) => elemento.textContent?.replace(/\s+/g, ' ') ?? '';

describe('de quem são as pré-análises', () => {
  it('diz a pessoa que a navegação trouxe, sem levá-la ao endereço', async () => {
    const pagina = await navegar('analise-documental', { avaliacaoId: 'a1', descricao: PESSOA });

    expect(texto(pagina)).toContain(`Cadastro da ${PESSOA}.`);
    expect(texto(pagina)).not.toContain(SEM_O_NOME);
    expect(TestBed.inject(Router).url).toBe(`${DA_BANCA}/analise-documental/a1/pre-analises`);
    expect(JSON.stringify(history.state)).not.toContain('Pessoa Candidata');
  });

  it.each([
    ['sem nada da navegação, como ao recarregar', undefined],
    ['com a pessoa de outro cadastro', { avaliacaoId: 'a2', descricao: PESSOA }],
  ])('%s, diz que o nome não fica guardado, sem aviso de erro', async (_caso, info) => {
    const pagina = await navegar('analise-documental', info);

    expect(texto(pagina)).toContain(SEM_O_NOME);
    expect(texto(pagina)).not.toContain('Pessoa Candidata');
    expect(pagina.querySelector('ui-alert')).toBeNull();
  });

  it.each(['analise-documental', 'votacao'])(
    'aberta por %s, volta à lista de onde se chega a ela',
    async (trabalho) => {
      const pagina = await navegar(trabalho);

      expect(pagina.querySelector('ui-page-header a')?.getAttribute('href')).toBe(
        `${DA_BANCA}/${trabalho}`,
      );
    },
  );
});
