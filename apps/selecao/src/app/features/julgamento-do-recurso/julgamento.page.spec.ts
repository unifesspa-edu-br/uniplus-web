import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { AuthService } from '@uniplus/shared-auth/bootstrap';
import { ConfirmacaoDeSaida } from '../processo-seletivo/wizard/shared/saida-com-ato-digitado.guard';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import {
  SELECAO_BASE_PATH,
  SentidoDoMotivoCodigo,
  SituacaoDoJulgamentoCodigo,
  type JulgamentoDeRecursoParaABancaDto,
  type VotacaoNoJulgamentoDto,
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
const PRONTO = {
  ...JULGAMENTO,
  situacao: { codigo: SituacaoDoJulgamentoCodigo.PRONTO_PARA_JULGAR, rotulo: 'Pronto' },
  minhaParticipacao: {
    ...JULGAMENTO.minhaParticipacao,
    conduz: true,
    impedimentosDoEncerramento: [{ codigo: 'votos', mensagem: 'Faltam votos.' }],
  },
  proposta: { id: 'a', numero: 1, registradaEm: '2026-12-01T12:00:00Z', melhora: false },
} satisfies JulgamentoDeRecursoParaABancaDto;
const VOTACAO = {
  votosNecessarios: 2,
  votosRegistrados: 0,
  faltam: 2,
  placar: null,
  encerraSozinha: false,
} satisfies VotacaoNoJulgamentoDto;
describe('JulgamentoPage', () => {
  let fixture: ComponentFixture<JulgamentoPage>;
  let http: HttpTestingController;
  const sessaoEncerrada = signal(false);
  const host = () => fixture.nativeElement as HTMLElement;
  const texto = () => host().textContent?.replace(/\s+/g, ' ') ?? '';
  async function propagar() {
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    TestBed.tick();
    fixture.detectChanges();
  }
  async function carregarJulgamentoPronto() {
    await propagar();
    http.expectOne(URL).flush(PRONTO);
    await propagar();
    http.expectOne(`${URL}/conteudo`).flush({ pessoa: {}, recursos: [] });
    await propagar();
  }
  async function concluirAtualizacao() {
    http.expectOne(URL).flush({
      ...PRONTO,
      proposta: { ...PRONTO.proposta, id: 'b', numero: 2 },
      minhaParticipacao: { ...PRONTO.minhaParticipacao, podeVotar: true },
      votacao: VOTACAO,
    } satisfies JulgamentoDeRecursoParaABancaDto);
    await propagar();
  }
  beforeEach(() => {
    sessaoEncerrada.set(false);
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
              capacidades: { ...SEM_CAPACIDADES, bancasDeRecurso: [] },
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
  it('pede confirmação pelo texto digitado e dispensa após o encerramento da sessão', async () => {
    const confirmar = vi
      .spyOn(TestBed.inject(ConfirmacaoDeSaida), 'confirmar')
      .mockReturnValue(false);
    await propagar();
    http.expectOne(URL).flush({
      ...JULGAMENTO,
      situacao: { codigo: SituacaoDoJulgamentoCodigo.PRONTO_PARA_JULGAR, rotulo: 'Pronto' },
      minhaParticipacao: PRONTO.minhaParticipacao,
      decididoPorUmaPessoa: false,
      proposta: { id: 'a', numero: 1, registradaEm: '2026-12-01T12:00:00Z', melhora: false },
    } satisfies JulgamentoDeRecursoParaABancaDto);
    await propagar();
    http.expectOne(`${URL}/conteudo`).flush({ pessoa: {}, recursos: [] });
    await propagar();
    const campo = host().querySelector<HTMLTextAreaElement>('#justificativa-devolucao');
    if (!campo) throw new Error('Justificativa ausente');
    campo.value = 'Texto fictício';
    campo.dispatchEvent(new Event('input'));
    expect(fixture.componentInstance.confirmarSaida()).toBe(false);
    expect(confirmar).toHaveBeenCalledWith(
      'As escolhas e os textos que você não enviou serão perdidos. Sair mesmo assim?',
    );
    sessaoEncerrada.set(true);
    expect(fixture.componentInstance.confirmarSaida()).toBe(true);
  });
  it.each([
    SituacaoDoJulgamentoCodigo.AGUARDANDO_FIM_DO_PRAZO,
    SituacaoDoJulgamentoCodigo.AGUARDANDO_REEXAME,
  ])('apresenta a espera e atualiza: %s', async (situacao) => {
    await propagar();
    http.expectOne(URL).flush({
      ...JULGAMENTO,
      situacao: { codigo: situacao, rotulo: 'Aguardando' },
    } satisfies JulgamentoDeRecursoParaABancaDto);
    await propagar();
    expect(texto()).toContain('123');
    expect(texto()).toContain('Pessoa fictícia');
    expect(texto()).toContain('Documentos');
    expect(texto()).toContain('2ª chamada');
    expect(texto()).toContain('Aguarde');
    expect(document.activeElement).toBe(host().querySelector('h1'));
    host().querySelector('button')?.click();
    await propagar();
    http.expectOne(URL).flush(JULGAMENTO);
    await propagar();
  });
  it('preserva texto, foco e conteúdo durante a atualização', async () => {
    await carregarJulgamentoPronto();
    const campo = host().querySelector<HTMLTextAreaElement>('#justificativa-devolucao');
    if (!campo) throw new Error('Justificativa ausente');
    campo.value = 'Texto digitado';
    campo.dispatchEvent(new Event('input'));
    campo.focus();
    const botao = [...host().querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === 'Atualizar',
    );
    expect(botao).toBeDefined();
    botao?.click();
    await propagar();
    expect(document.activeElement).toBe(campo);
    expect(host().querySelector('sel-conteudo-do-recurso')).not.toBeNull();
    await concluirAtualizacao();
    expect(campo.value).toBe('Texto digitado');
    expect(document.activeElement).toBe(campo);
  });
  it.each([403, 404])('mantém a justificativa para copiar após leitura %s', async (status) => {
    const confirmar = vi
      .spyOn(TestBed.inject(ConfirmacaoDeSaida), 'confirmar')
      .mockReturnValue(false);
    await carregarJulgamentoPronto();
    const campo = host().querySelector<HTMLTextAreaElement>('#justificativa-devolucao');
    if (!campo) throw new Error('Justificativa ausente');
    campo.value = 'Texto para copiar';
    campo.dispatchEvent(new Event('input'));
    [...host().querySelectorAll('button')]
      .find((b) => b.textContent?.trim() === 'Atualizar')
      ?.click();
    await propagar();
    http
      .expectOne(URL)
      .flush(
        { status, title: 'Recusa' },
        { status, statusText: 'Recusa', headers: { 'Content-Type': 'application/problem+json' } },
      );
    await propagar();
    expect(texto()).not.toContain('Pessoa fictícia');
    expect(host().querySelector('sel-escritos-por-copiar')?.textContent).toContain(
      'Texto para copiar',
    );
    expect(fixture.componentInstance.confirmarSaida()).toBe(false);
    expect(confirmar).toHaveBeenCalled();
  });
  it.each([403, 404])('mantém a justificativa após devolução recusada com %s', async (status) => {
    vi.spyOn(TestBed.inject(ConfirmacaoDeSaida), 'confirmar').mockReturnValue(false);
    await carregarJulgamentoPronto();
    const campo = host().querySelector<HTMLTextAreaElement>('#justificativa-devolucao');
    if (!campo) throw new Error('Justificativa ausente');
    campo.value = 'Texto para copiar';
    campo.dispatchEvent(new Event('input'));
    [...host().querySelectorAll('button')]
      .find((b) => b.textContent?.trim() === 'Devolver proposta')
      ?.click();
    fixture.detectChanges();
    host()
      .querySelectorAll<HTMLButtonElement>('sel-conducao [data-testid="confirm-dialog-confirm"]')[1]
      ?.click();
    http
      .expectOne(`${URL}/propostas/a/devolucao`)
      .flush(
        { status, title: 'Recusa' },
        { status, statusText: 'Recusa', headers: { 'Content-Type': 'application/problem+json' } },
      );
    await propagar();
    http.expectOne(URL).flush(PRONTO);
    await propagar();
    expect(texto()).not.toContain('Pessoa fictícia');
    expect(host().querySelector('sel-escritos-por-copiar')?.textContent).toContain(
      'Texto para copiar',
    );
    expect(fixture.componentInstance.confirmarSaida()).toBe(false);
  });
  it.each(['decisao', 'devolucao'])(
    'preserva justificativa de %s após falha e nova tentativa',
    async (tipo) => {
      const confirmar = vi
        .spyOn(TestBed.inject(ConfirmacaoDeSaida), 'confirmar')
        .mockReturnValue(false);
      const julgamento = {
        ...PRONTO,
        votacao: {
          ...VOTACAO,
          placar: {
            sentido: { codigo: SentidoDoMotivoCodigo.FAVORAVEL, rotulo: 'Favorável' },
            favoraveis: 2,
            desfavoraveis: 0,
          },
        },
      } satisfies JulgamentoDeRecursoParaABancaDto;
      await propagar();
      http.expectOne(URL).flush(julgamento);
      await propagar();
      http.expectOne(`${URL}/conteudo`).flush({ pessoa: {}, recursos: [] });
      await propagar();
      const seletor = `#justificativa-${tipo}`;
      const campo = host().querySelector<HTMLTextAreaElement>(seletor);
      expect(campo).not.toBeNull();
      if (!campo) throw new Error('Justificativa ausente');
      campo.value = 'Texto fictício\ncom espaços  preservados';
      campo.dispatchEvent(new Event('input'));
      const atualizar = [...host().querySelectorAll('button')].find(
        (b) => b.textContent?.trim() === 'Atualizar',
      );
      expect(atualizar).toBeDefined();
      atualizar?.click();
      await propagar();
      http
        .expectOne(URL)
        .flush({ title: 'Falha', status: 503 }, { status: 503, statusText: 'Erro' });
      await propagar();
      expect(texto()).not.toContain('Pessoa fictícia');
      expect(host().querySelector(seletor)).toBeNull();
      expect(fixture.componentInstance.confirmarSaida()).toBe(false);
      expect(confirmar).toHaveBeenCalledWith(
        'As escolhas e os textos que você não enviou serão perdidos. Sair mesmo assim?',
      );
      const tentar = [...host().querySelectorAll('button')].find(
        (b) => b.textContent?.trim() === 'Tentar novamente',
      );
      expect(tentar).toBeDefined();
      tentar?.click();
      await propagar();
      http.expectOne(URL).flush(julgamento);
      await propagar();
      http.expectOne(`${URL}/conteudo`).flush({ pessoa: {}, recursos: [] });
      await propagar();
      expect(host().querySelector<HTMLTextAreaElement>(seletor)?.value).toBe(
        'Texto fictício\ncom espaços  preservados',
      );
    },
  );
  it('apresenta a proposta e a votação atualizadas', async () => {
    await carregarJulgamentoPronto();
    [...host().querySelectorAll('button')]
      .find((b) => b.textContent?.trim() === 'Atualizar')
      ?.click();
    await propagar();
    await concluirAtualizacao();
    expect(texto().replace(/\s/g, '')).toContain('Número2');
    expect(texto()).toContain('Escolha seu voto');
    expect(texto()).toContain('Os dados foram atualizados.');
  });
  it('apresenta a decisão concluída para leitura', async () => {
    await propagar();
    http.expectOne(URL).flush({
      ...JULGAMENTO,
      situacao: { codigo: SituacaoDoJulgamentoCodigo.DECIDIDO, rotulo: 'Decidido' },
      decisaoDoRecurso: {
        sentido: { codigo: SentidoDoMotivoCodigo.FAVORAVEL, rotulo: 'Favorável' },
        motivo: { id: '00000000-0000-4000-8000-000000000003', nome: 'Motivo' },
        justificativa: 'Justificativa fictícia',
        decididaEm: '2026-12-02T12:00:00Z',
        itensDoEdital: ['3.1', '4.2'],
      },
    } satisfies JulgamentoDeRecursoParaABancaDto);
    await propagar();
    http.expectOne(`${URL}/conteudo`).flush({ pessoa: {}, recursos: [] });
    await propagar();
    expect(texto()).toContain('Favorável');
    expect(texto()).toContain('Motivo');
    expect(texto()).toContain('Justificativa fictícia');
    expect(texto()).toContain('3.1');
    expect(texto()).toContain('4.2');
    expect(texto()).toContain('02/12/2026');
    expect(host().querySelector('button')).toBeNull();
  });
  it.each([403, 404, 503, 422])('trata a resposta %s após atualização', async (status) => {
    await propagar();
    http.expectOne(URL).flush(JULGAMENTO);
    await propagar();
    host().querySelector('button')?.click();
    await propagar();
    http.expectOne(URL).flush(
      {
        code: 'uniplus.selecao.recurso.teste',
        title: 'Falha',
        detail: 'Mensagem da API',
        status,
      },
      { status, statusText: 'Erro', headers: { 'Content-Type': 'application/problem+json' } },
    );
    await propagar();
    expect(texto()).not.toContain('Pessoa fictícia');
    if (status === 403 || status === 404) {
      expect(host().querySelector('button')).toBeNull();
    } else {
      expect(texto()).toContain(status === 503 ? 'Falha' : 'Mensagem da API');
      host().querySelector('button')?.click();
      await propagar();
      http.expectOne(URL).flush(JULGAMENTO);
      await propagar();
      expect(texto()).toContain('Pessoa fictícia');
    }
  });
  it.each([403, 404])('retira os dados quando a proposta recebe %s', async (status) => {
    await propagar();
    http.expectOne(URL).flush({
      ...JULGAMENTO,
      situacao: { codigo: SituacaoDoJulgamentoCodigo.PRONTO_PARA_JULGAR, rotulo: 'Pronto' },
      minhaParticipacao: PRONTO.minhaParticipacao,
      decididoPorUmaPessoa: false,
      proposta: null,
    } satisfies JulgamentoDeRecursoParaABancaDto);
    await propagar();
    http.expectOne(`${URL}/conteudo`).flush({ pessoa: {}, recursos: [] });
    await propagar();
    host().querySelector('sel-proposta button')?.dispatchEvent(new MouseEvent('click'));
    http.expectOne(`${URL}/propostas`).flush(
      {
        code: 'uniplus.selecao.recurso.julgamento_nao_encontrado',
        title: 'Acesso recusado',
        status,
      },
      { status, statusText: 'Erro', headers: { 'Content-Type': 'application/problem+json' } },
    );
    await propagar();
    http.expectOne(URL).flush(JULGAMENTO);
    await propagar();
    expect(texto()).not.toContain('Pessoa fictícia');
    expect(texto()).toContain('Acesso recusado');
  });
});
