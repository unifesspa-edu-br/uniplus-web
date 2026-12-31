import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { AuthService } from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  SituacaoDoJulgamentoCodigo,
  type JulgamentoDeRecursoParaABancaDto,
} from '@uniplus/shared-data/selecao';
import { JulgamentoPage } from './julgamento.page';
import { CapacidadesNaBancaDoProcesso } from '../../acesso/capacidades-na-banca.service';
import { SEM_CAPACIDADES } from '../../acesso/capacidades-na-banca';

const URL =
  '/api/selecao/processos-seletivos/processo/fases/fase/bancas/banca/julgamentos-de-recurso/julgamento';
const JULGAMENTO = {
  id: '00000000-0000-4000-8000-000000000001',
  numeroInscricao: '123',
  nome: 'Pessoa fictícia',
  analiseContestada: {
    nome: 'Documentos',
    chamada: { id: '00000000-0000-4000-8000-000000000002', numero: 2 },
  },
  decisao: {
    tipoFaseOrigemId: null,
    etapaProcessoId: null,
    tipoDeDecisao: 'CLASSIFICACAO',
    alvo: null,
    chamadaId: null,
  },
  encaminhadoEm: '2026-12-01T12:00:00Z',
  fimDoPrazoDeRecurso: '2026-12-01T12:00:00Z',
  situacao: {
    codigo: SituacaoDoJulgamentoCodigo.AGUARDANDO_FIM_DO_PRAZO,
    rotulo: 'Aguardando o fim do prazo',
  },
  proposta: null,
  minhaParticipacao: {
    funcao: null,
    voto: null,
    podeVotar: false,
    conduz: false,
    podeEncerrar: false,
    impedimentosDoEncerramento: null,
  },
  votacao: null,
  decididoPorUmaPessoa: false,
  motivosAceitos: [],
  atribuicao: null,
  decisaoDoRecurso: null,
} satisfies JulgamentoDeRecursoParaABancaDto;
describe('JulgamentoPage', () => {
  let fixture: ComponentFixture<JulgamentoPage>;
  let http: HttpTestingController;
  const sessaoEncerrada = signal(false);
  const preside = signal(false);
  const host = () => fixture.nativeElement as HTMLElement;
  const texto = () => host().textContent?.replace(/\s+/g, ' ') ?? '';
  async function propagar() {
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    TestBed.tick();
    fixture.detectChanges();
  }
  beforeEach(() => {
    sessaoEncerrada.set(false);
    preside.set(false);
    TestBed.configureTestingModule({
      imports: [JulgamentoPage],
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
        { provide: AuthService, useValue: { sessaoEncerrada } },
        {
          provide: CapacidadesNaBancaDoProcesso,
          useValue: {
            capacidadesDe: () => ({
              estado: 'lida',
              capacidades: {
                ...SEM_CAPACIDADES,
                bancasDeRecurso: [{ faseId: 'fase', bancaId: 'banca', podePresidir: preside() }],
              },
            }),
          },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(JulgamentoPage);
    fixture.componentRef.setInput('id', 'processo');
    fixture.componentRef.setInput('faseId', 'fase');
    fixture.componentRef.setInput('bancaId', 'banca');
    fixture.componentRef.setInput('julgamentoId', 'julgamento');
  });
  afterEach(() => http.verify());
  it('assume um recurso e relê o julgamento', async () => {
    const julgamento = {
      ...JULGAMENTO,
      situacao: { codigo: 'PRONTO_PARA_JULGAR', rotulo: 'Pronto' },
      decididoPorUmaPessoa: true,
      atribuicao: { id: null, situacao: { codigo: 'LIVRE', rotulo: 'Livre' }, podeAssumir: true },
    };
    await propagar();
    http.expectOne(URL).flush(julgamento);
    await propagar();
    const situacao = [...host().querySelectorAll('[role="status"]')].find((elemento) =>
      elemento.textContent?.includes('Situação: Livre'),
    );
    expect(situacao).toBeTruthy();
    const assumir = [...host().querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Assumir'),
    );
    expect(assumir).toBeTruthy();
    assumir?.click();
    const envio = http.expectOne(`${URL}/assuncao`);
    expect(envio.request.headers.has('Idempotency-Key')).toBe(true);
    envio.flush({ atribuicaoId: 'atribuicao' });
    await propagar();
    http.expectOne(URL).flush({
      ...julgamento,
      atribuicao: {
        ...julgamento.atribuicao,
        situacao: { codigo: 'COM_VOCE', rotulo: 'Com você' },
        podeAssumir: false,
      },
    });
    await propagar();
    http.expectOne(`${URL}/conteudo`).flush({ pessoa: {}, recursos: [] });
    await propagar();
    expect(texto()).toContain('Recurso assumido.');
    expect(situacao?.textContent).toContain('Situação: Com você');
    expect(
      [...host().querySelectorAll('[role="status"]')].find((elemento) =>
        elemento.textContent?.includes('Situação: Com você'),
      ),
    ).toBe(situacao);
  });
  it.each([
    [409, 'ja_atribuido', 'Este recurso já está com uma pessoa da banca. Consulte o julgamento.'],
    [
      422,
      'nao_permite_assumir',
      'Este recurso só pode ser recebido por atribuição. Peça à presidência da banca.',
    ],
  ])('mostra a recusa %s %s ao assumir e relê o julgamento', async (status, codigo, mensagem) => {
    const julgamento = {
      ...JULGAMENTO,
      situacao: { codigo: 'PRONTO_PARA_JULGAR', rotulo: 'Pronto' },
      decididoPorUmaPessoa: true,
      atribuicao: { id: null, situacao: { codigo: 'LIVRE', rotulo: 'Livre' }, podeAssumir: true },
    };
    await propagar();
    http.expectOne(URL).flush(julgamento);
    await propagar();
    [...host().querySelectorAll('button')].find((b) => b.textContent?.includes('Assumir'))?.click();
    http.expectOne(`${URL}/assuncao`).flush(
      {
        code: `uniplus.selecao.recurso.${codigo}`,
        title: 'Recurso não assumido',
        detail: mensagem,
        status,
      },
      {
        status,
        statusText: 'Recusa',
        headers: { 'Content-Type': 'application/problem+json' },
      },
    );
    await propagar();
    http.expectOne(URL).flush(julgamento);
    await propagar();
    expect(texto()).toContain(mensagem);
  });
  it('pede pessoa e justificativa antes de atribuir e envia a atribuição vista', async () => {
    preside.set(true);
    await propagar();
    http.expectOne(URL).flush({
      ...JULGAMENTO,
      situacao: { codigo: 'PRONTO_PARA_JULGAR', rotulo: 'Pronto' },
      decididoPorUmaPessoa: true,
      atribuicao: {
        id: 'anterior',
        situacao: { codigo: 'COM_OUTRA_PESSOA', rotulo: 'Atribuído' },
        podeAssumir: false,
      },
    });
    await propagar();
    http.expectOne(`${URL}/conteudo`).flush({ pessoa: {}, recursos: [] });
    await propagar();
    expect(texto()).toContain('Passar a outra pessoa');
    [...host().querySelectorAll('button')]
      .find((b) => b.textContent?.includes('Passar a outra pessoa'))
      ?.click();
    await propagar();
    http
      .expectOne(`${URL}/pessoas-que-podem-receber`)
      .flush([
        { designacaoId: 'destino', nome: null, funcao: { codigo: 'MEMBRO', rotulo: 'Membro' } },
      ]);
    await propagar();
    const confirmar = [...host().querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Confirmar atribuição'),
    );
    confirmar?.click();
    await propagar();
    expect(texto()).toContain('Escolha a pessoa que vai receber.');
    expect(texto()).toContain('Escreva a justificativa.');
    http.expectNone(`${URL}/atribuicoes`);
    const escolha = host().querySelector<HTMLSelectElement>('#pessoa-que-recebe');
    const justificativa = host().querySelector<HTMLTextAreaElement>('ui-textarea textarea');
    if (!escolha || !justificativa) throw new Error('Campos ausentes');
    expect(document.activeElement).toBe(escolha);
    escolha.value = 'destino';
    escolha.dispatchEvent(new Event('change'));
    confirmar?.click();
    await propagar();
    expect(document.activeElement).toBe(justificativa);
    justificativa.value = 'Justificativa fictícia';
    justificativa.dispatchEvent(new Event('input'));
    confirmar?.click();
    confirmar?.click();
    const envio = http.expectOne(`${URL}/atribuicoes`);
    expect(envio.request.body).toEqual({
      designacaoId: 'destino',
      atribuicaoVistaId: 'anterior',
      justificativa: 'Justificativa fictícia',
    });
    const chave = envio.request.headers.get('Idempotency-Key');
    const corpo = envio.request.body;
    expect(chave).toBeTruthy();
    envio.error(new ProgressEvent('error'));
    await propagar();
    [...host().querySelectorAll('button')]
      .find((b) => b.textContent?.includes('Repetir envio'))
      ?.click();
    const repeticao = http.expectOne(`${URL}/atribuicoes`);
    expect(repeticao.request.headers.get('Idempotency-Key')).toBe(chave);
    expect(repeticao.request.body).toEqual(corpo);
    repeticao.flush({ atribuicaoId: 'nova' });
    await propagar();
    http.expectOne(URL).flush(JULGAMENTO);
    await propagar();
    expect(texto()).toContain('Recurso atribuído.');
  });
  it('relê a atribuição alterada e exige confirmação com a nova atribuição', async () => {
    const julgamento = {
      ...JULGAMENTO,
      situacao: { codigo: 'PRONTO_PARA_JULGAR', rotulo: 'Pronto' },
      decididoPorUmaPessoa: true,
      atribuicao: {
        id: 'anterior',
        situacao: { codigo: 'COM_OUTRA_PESSOA', rotulo: 'Atribuído' },
        podeAssumir: false,
      },
    };
    preside.set(true);
    await propagar();
    http.expectOne(URL).flush(julgamento);
    await propagar();
    http.expectOne(`${URL}/conteudo`).flush({ pessoa: {}, recursos: [] });
    await propagar();
    [...host().querySelectorAll('button')]
      .find((b) => b.textContent?.includes('Passar a outra pessoa'))
      ?.click();
    await propagar();
    http
      .expectOne(`${URL}/pessoas-que-podem-receber`)
      .flush([
        { designacaoId: 'destino', nome: null, funcao: { codigo: 'MEMBRO', rotulo: 'Membro' } },
      ]);
    await propagar();
    const escolha = host().querySelector<HTMLSelectElement>('#pessoa-que-recebe');
    const justificativa = host().querySelector<HTMLTextAreaElement>('ui-textarea textarea');
    if (!escolha || !justificativa) throw new Error('Campos ausentes');
    escolha.value = 'destino';
    escolha.dispatchEvent(new Event('change'));
    justificativa.value = 'Justificativa fictícia';
    justificativa.dispatchEvent(new Event('input'));
    const confirmar = [...host().querySelectorAll('button')].find((b) =>
      b.textContent?.includes('Confirmar atribuição'),
    );
    confirmar?.click();
    http.expectOne(`${URL}/atribuicoes`).flush(
      {
        code: 'uniplus.selecao.recurso.atribuicao_mudou',
        title: 'A atribuição mudou',
        status: 409,
      },
      {
        status: 409,
        statusText: 'Conflito',
        headers: { 'Content-Type': 'application/problem+json' },
      },
    );
    await propagar();
    http
      .expectOne(URL)
      .flush({ ...julgamento, atribuicao: { ...julgamento.atribuicao, id: 'atual' } });
    await propagar();
    expect(justificativa.value).toBe('Justificativa fictícia');
    expect(texto()).toContain('A atribuição mudou');
    confirmar?.click();
    const novaTentativa = http.expectOne(`${URL}/atribuicoes`);
    expect(novaTentativa.request.body.atribuicaoVistaId).toBe('atual');
    novaTentativa.flush({ atribuicaoId: 'nova' });
    await propagar();
    http.expectOne(URL).flush(JULGAMENTO);
    await propagar();
  });
  it.each([
    ['LIVRE', true, 'Assuma o recurso para ver o conteúdo.'],
    ['LIVRE', false, 'A presidência da banca vai atribuir este recurso.'],
    ['COM_OUTRA_PESSOA', false, 'Só quem está com o recurso'],
  ])('protege o conteúdo quando a atribuição está %s', async (codigo, podeAssumir, mensagem) => {
    await propagar();
    http.expectOne(URL).flush({
      ...JULGAMENTO,
      situacao: { codigo: 'PRONTO_PARA_JULGAR', rotulo: 'Pronto' },
      decididoPorUmaPessoa: true,
      atribuicao: { situacao: { codigo, rotulo: codigo }, podeAssumir },
    });
    await propagar();
    expect(texto()).toContain(mensagem);
    http.expectNone(`${URL}/conteudo`);
  });
  it.each([
    ['COM_VOCE', false],
    ['LIVRE', true],
  ])('carrega o conteúdo quando a situação é %s ou há presidência', async (codigo, presidente) => {
    preside.set(presidente);
    await propagar();
    http.expectOne(URL).flush({
      ...JULGAMENTO,
      situacao: { codigo: 'PRONTO_PARA_JULGAR', rotulo: 'Pronto' },
      decididoPorUmaPessoa: true,
      atribuicao: { situacao: { codigo, rotulo: codigo }, podeAssumir: true },
    });
    await propagar();
    http.expectOne(`${URL}/conteudo`).flush({ pessoa: {}, recursos: [] });
    await propagar();
  });
  const clicar = (rotulo: string) =>
    [...host().querySelectorAll('button')].find((b) => b.textContent?.includes(rotulo))?.click();
  it.each([
    ['assuncao', 'Assumir', 'LIVRE', 'Recurso assumido.'],
    ['propostas', 'Registrar proposta', 'COM_VOCE', 'Proposta registrada.'],
  ])(
    'relê após gravar em %s com «Atualizar» em andamento',
    async (caminho, botao, antes, aviso) => {
      const julgamento = {
        ...JULGAMENTO,
        situacao: { codigo: 'PRONTO_PARA_JULGAR', rotulo: 'Pronto' },
        minhaParticipacao: { ...JULGAMENTO.minhaParticipacao, conduz: antes === 'COM_VOCE' },
        decididoPorUmaPessoa: true,
        atribuicao: { situacao: { codigo: antes, rotulo: antes }, podeAssumir: antes === 'LIVRE' },
      };
      const conteudo = () =>
        http
          .match(`${URL}/conteudo`)
          .forEach((pedido) => pedido.flush({ pessoa: {}, recursos: [] }));
      await propagar();
      http.expectOne(URL).flush(julgamento);
      await propagar();
      conteudo();
      clicar(botao);
      const envio = http.expectOne(`${URL}/${caminho}`);
      clicar('Atualizar');
      await propagar();
      const anterior = http.expectOne(URL);
      envio.flush({});
      await propagar();
      expect(anterior.cancelled).toBe(true);
      http.expectOne(URL).flush({
        ...julgamento,
        atribuicao: { situacao: { codigo: 'COM_VOCE', rotulo: 'Com você' }, podeAssumir: false },
      });
      await propagar();
      conteudo();
      expect(texto()).toContain('Situação: Com você');
      expect(texto()).toContain(aviso);
      expect(texto()).toContain('Os dados foram atualizados.');
    },
  );
});
