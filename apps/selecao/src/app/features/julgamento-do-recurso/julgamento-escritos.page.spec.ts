import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AuthService } from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { IDEMPOTENCY_KEY_TOKEN } from '@uniplus/shared-core/idempotency';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { SEM_CAPACIDADES } from '../../acesso/capacidades-na-banca';
import { CapacidadesNaBancaDoProcesso } from '../../acesso/capacidades-na-banca.service';
import { ConfirmacaoDeSaida } from '../processo-seletivo/wizard/shared/saida-com-ato-digitado.guard';
import { JulgamentoPage } from './julgamento.page';
import { DecisaoComponent } from './decisao/decisao.component';

const CAMINHO = '/processos/p/fases/f/bancas/b/julgamentos/';
const API = '/api/selecao/processos-seletivos/p/fases/f/bancas/b/julgamentos-de-recurso/';
const JULGAMENTO = {
  id: 'j',
  numeroInscricao: '123',
  nome: 'Pessoa fictícia',
  analiseContestada: { nome: 'Documentos', chamada: null },
  fimDoPrazoDeRecurso: '2026-12-01T12:00:00Z',
  situacao: { codigo: 'PRONTO_PARA_JULGAR', rotulo: 'Pronto' },
  proposta: { id: 'a', numero: 1, registradaEm: '2026-12-01T12:00:00Z', melhora: false },
  minhaParticipacao: { conduz: true, podeVotar: true, impedimentosDoEncerramento: [] },
  votacao: { placar: { sentido: { codigo: 'DESFAVORAVEL' } } },
  decididoPorUmaPessoa: false,
  motivosAceitos: [{ id: 'm', nome: 'Motivo desfavorável', sentido: { codigo: 'DESFAVORAVEL' } }],
  edicoesDoEnemQueAceitamNota: [{ codigo: '2025', exigeAsCincoAreas: false }],
};

@Component({ template: '' })
class OutraPagina {}

const ROTAS = [
  {
    path: 'processos/:id/fases/:faseId/bancas/:bancaId/julgamentos/:julgamentoId',
    component: JulgamentoPage,
  },
  { path: 'outra', component: OutraPagina },
];

describe('escritos no julgamento', () => {
  let tela: RouterTestingHarness;
  let http: HttpTestingController;
  const host = () => tela.routeNativeElement as HTMLElement;
  async function propagar() {
    await new Promise((resolve) => setTimeout(resolve));
    tela.detectChanges();
    TestBed.tick();
    tela.detectChanges();
  }
  async function abrir(id: string) {
    await tela.navigateByUrl(CAMINHO + id, JulgamentoPage);
    await propagar();
    http.expectOne(API + id).flush(JULGAMENTO);
    await propagar();
    http.expectOne(`${API}${id}/conteudo`).flush({ pessoa: {}, recursos: [] });
    await propagar();
  }
  function preencher(seletor: string, valor: string, evento = 'input') {
    const campo = host().querySelector<HTMLInputElement>(seletor);
    if (!campo) throw new Error(`Campo ausente: ${seletor}`);
    campo.value = valor;
    campo.dispatchEvent(new Event(evento));
  }
  function clicar(texto: string) {
    const botao = [...host().querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === texto,
    );
    if (!botao) throw new Error(`Botão ausente: ${texto}`);
    botao.click();
  }
  function preencherTudo() {
    preencher('#justificativa-devolucao', 'Texto da devolução');
    preencher('#motivo-decisao', 'm', 'change');
    preencher('#justificativa-decisao', 'Justificativa');
    preencher('#item-decisao', '3.1');
    clicar('Acrescentar item');
    preencher('#item-decisao', '4.2');
  }
  function conferirCamposVazios() {
    for (const seletor of [
      '#justificativa-devolucao',
      '#justificativa-decisao',
      '#item-decisao',
      '#motivo-decisao',
    ])
      expect(host().querySelector<HTMLInputElement>(seletor)?.value).toBe('');
    expect(host().textContent).not.toContain('3.1');
  }
  async function perderAcesso() {
    clicar('Atualizar');
    await propagar();
    http
      .expectOne(API + 'j')
      .flush({ status: 403, title: 'Recusa' }, { status: 403, statusText: 'Recusa' });
    await propagar();
  }
  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(ROTAS, withComponentInputBinding()),
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
        { provide: AuthService, useValue: { sessaoEncerrada: signal(false) } },
        {
          provide: CapacidadesNaBancaDoProcesso,
          useValue: {
            capacidadesDe: () => ({
              estado: 'lida',
              capacidades: { ...SEM_CAPACIDADES, bancasDeRecurso: [] },
            }),
          },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    tela = await RouterTestingHarness.create();
  });
  afterEach(() => http.verify());

  it('registra nota corrigida e decide sobre a nova proposta por uma pessoa', async () => {
    const julgamento = {
      ...JULGAMENTO,
      decisao: { tipoDeDecisao: 'CLASSIFICACAO' },
      decididoPorUmaPessoa: true,
      atribuicao: { situacao: { codigo: 'COM_VOCE', rotulo: 'Com você' }, podeAssumir: false },
      proposta: null,
      votacao: null,
    };
    await tela.navigateByUrl(CAMINHO + 'j', JulgamentoPage);
    await propagar();
    http.expectOne(API + 'j').flush(julgamento);
    await propagar();
    http.expectOne(`${API}j/conteudo`).flush({ pessoa: {}, recursos: [] });
    await propagar();
    clicar('Acrescentar nota');
    tela.detectChanges();
    preencher('#edicao-0', '2025', 'change');
    preencher('#area-0', 'MATEMATICA', 'change');
    preencher('#nota-0', '652,3');
    clicar('Registrar proposta');
    const proposta = http.expectOne(`${API}j/propostas`);
    expect(proposta.request.body).toEqual({
      notas: [
        { edicaoCodigo: '2025', areaCodigo: 'MATEMATICA', situacao: 'PRESENTE', nota: 652.3 },
      ],
    });
    proposta.flush({ id: 'nova', melhora: true });
    await propagar();
    http.expectOne(API + 'j').flush({
      ...julgamento,
      proposta: { id: 'nova', numero: 2, registradaEm: '2026-12-01T12:00:00Z', melhora: true },
    });
    await propagar();
    preencher('#motivo-decisao', 'm', 'change');
    preencher('#justificativa-decisao', 'Justificativa fictícia');
    clicar('Registrar decisão');
    tela.detectChanges();
    host()
      .querySelector<HTMLButtonElement>('sel-decisao [data-testid="confirm-dialog-confirm"]')
      ?.click();
    const decisao = http.expectOne(`${API}j/decisao`);
    expect(decisao.request.body.propostaId).toBe('nova');
    decisao.flush({ id: 'decisao' });
    await propagar();
    http.expectOne(API + 'j').flush(julgamento);
    await propagar();
  });

  it('reúne os escritos da condução e da decisão em uma lista ao perder acesso', async () => {
    vi.spyOn(TestBed.inject(ConfirmacaoDeSaida), 'confirmar').mockReturnValue(false);
    await abrir('j');
    preencherTudo();
    await perderAcesso();
    const listas = host().querySelectorAll('sel-escritos-por-copiar');
    expect(listas).toHaveLength(1);
    for (const valor of [
      'Texto da devolução',
      'Motivo desfavorável',
      'Justificativa',
      '3.1',
      '4.2',
    ])
      expect(listas[0].textContent).toContain(valor);
    expect(listas[0].querySelectorAll('h2')).toHaveLength(1);
    expect(listas[0].querySelectorAll('[role="status"]')).toHaveLength(1);
    expect(host().querySelector('textarea')).toBeNull();
    expect(
      tela.routeDebugElement
        ?.query(By.directive(DecisaoComponent))
        .componentInstance.temTextoNaoEnviado(),
    ).toBe(true);
    expect(tela.routeDebugElement?.componentInstance.confirmarSaida()).toBe(false);
  });

  it('permite copiar a nota e confirma a saída após a recusa', async () => {
    vi.spyOn(TestBed.inject(ConfirmacaoDeSaida), 'confirmar').mockReturnValue(false);
    await abrir('j');
    clicar('Acrescentar nota');
    tela.detectChanges();
    preencher('#edicao-0', '2025', 'change');
    preencher('#area-0', 'MATEMATICA', 'change');
    preencher('#nota-0', '652,3');
    await perderAcesso();
    const lista = host().querySelector('sel-escritos-por-copiar');
    expect(lista?.textContent).toContain('Notas corrigidas do ENEM');
    expect(lista?.textContent).toContain('2025 — Matemática — Presente — 652,3');
    expect(lista?.querySelector('[role="status"]')?.textContent).not.toContain('652,3');
    expect(tela.routeDebugElement?.componentInstance.confirmarSaida()).toBe(false);
  });

  it('descarta os escritos ao navegar para outro julgamento na mesma página', async () => {
    await abrir('j');
    const pagina = tela.routeDebugElement?.componentInstance;
    preencherTudo();
    host().querySelector<HTMLInputElement>('input[name="sentido-do-voto"]')?.click();
    clicar('Registrar proposta');
    await abrir('outro');
    expect(tela.routeDebugElement?.componentInstance).toBe(pagina);
    conferirCamposVazios();
    expect(host().querySelector<HTMLInputElement>('input[name="sentido-do-voto"]')?.checked).toBe(
      false,
    );
    expect(host().querySelector<HTMLDialogElement>('sel-proposta dialog')?.open).toBe(false);
  });

  it('descarta os escritos quando a página é montada novamente para outro julgamento', async () => {
    await abrir('j');
    preencherTudo();
    await tela.navigateByUrl('/outra', OutraPagina);
    await abrir('outro');
    conferirCamposVazios();
  });

  function devolver() {
    preencher('#justificativa-devolucao', 'Texto da devolução');
    clicar('Devolver proposta');
    tela.detectChanges();
    host()
      .querySelectorAll<HTMLButtonElement>('sel-conducao [data-testid="confirm-dialog-confirm"]')[1]
      .click();
    return http.expectOne((pedido) => pedido.method === 'POST');
  }

  function votar() {
    host().querySelector<HTMLInputElement>('input[name="sentido-do-voto"]')?.click();
    tela.detectChanges();
    clicar('Registrar voto');
    tela.detectChanges();
    host()
      .querySelector<HTMLButtonElement>('sel-voto [data-testid="confirm-dialog-confirm"]')
      ?.click();
    return http.expectOne((pedido) => pedido.method === 'POST');
  }

  it.each(['devolver', 'votar'])(
    'o envio sem resposta repete no mesmo endereço e não segue para outro julgamento: %s',
    async (acao) => {
      const enviar = acao === 'devolver' ? devolver : votar;
      const falhar = async (pedido: ReturnType<typeof enviar>) => {
        pedido.flush({}, { status: 500, statusText: 'Erro' });
        await propagar();
      };
      await abrir('j');
      const primeiro = enviar();
      await falhar(primeiro);
      const repetido = enviar();
      expect(repetido.request.url).toBe(primeiro.request.url);
      expect(repetido.request.body).toEqual(primeiro.request.body);
      expect(repetido.request.context.get(IDEMPOTENCY_KEY_TOKEN)).toBe(
        primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
      );
      await falhar(repetido);

      await abrir('outro');
      expect(host().textContent).not.toContain('Confira se ele foi gravado');
      const seguinte = enviar();

      expect(seguinte.request.url).toBe(primeiro.request.url.replace('/j/', '/outro/'));
      expect(seguinte.request.context.get(IDEMPOTENCY_KEY_TOKEN)).not.toBe(
        primeiro.request.context.get(IDEMPOTENCY_KEY_TOKEN),
      );
      await falhar(seguinte);
    },
  );

  it('orienta a conferir quando a devolução ficou sem confirmação', async () => {
    await abrir('j');
    preencher('#justificativa-devolucao', 'Texto da devolução');
    clicar('Devolver proposta');
    tela.detectChanges();
    host()
      .querySelectorAll<HTMLButtonElement>('sel-conducao [data-testid="confirm-dialog-confirm"]')[1]
      .click();
    http.expectOne(`${API}j/propostas/a/devolucao`).flush({}, { status: 500, statusText: 'Erro' });
    await propagar();
    await perderAcesso();
    expect(host().textContent).toContain('Confira se ele foi gravado');
    expect(host().querySelector('sel-escritos-por-copiar')?.textContent).not.toContain(
      'não foi gravado',
    );
  });
});
