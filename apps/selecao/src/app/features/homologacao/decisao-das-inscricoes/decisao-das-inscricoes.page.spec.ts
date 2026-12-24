import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { MotivoDoAcessoNegadoService } from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { NotificationService } from '@uniplus/shared-core/notifications';
import { SELECAO_BASE_PATH } from '@uniplus/shared-data/selecao';
import { proverVocabulariosDaApuracao } from './vocabularios-da-apuracao.testing';
import { BehaviorSubject } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CapacidadesNaBancaDoProcesso } from '../../../acesso/capacidades-na-banca.service';
import { SEM_CAPACIDADES } from '../../../acesso/capacidades-na-banca';
import { DecisaoDasInscricoesPage } from './decisao-das-inscricoes.page';
import { FaixaDeDeferimentoComponent } from './faixa-de-deferimento.component';
import { TabelaDasDecisoesComponent } from './tabela-das-decisoes.component';
import { IndeferirDialogComponent } from './indeferir-dialog.component';
import { EstadoDaDecisao } from './estado-da-decisao';
import { abrir, atualizar, contagem, lista } from './decisao-das-inscricoes.testing';
import { ParecerEmConjuntoDialogComponent } from '../../parecer-da-banca/parecer-em-conjunto-dialog.component';
const parametros = convertToParamMap({ id: 'processo', faseId: 'fase', bancaId: 'banca' });
const inscricaoSugerida = { inscricaoId: 'a', sugestao: { codigo: 'DEFERIR', rotulo: 'Deferir' } };
const url =
  '/api/selecao/processos-seletivos/processo/fases/fase/bancas/banca/apuracao-da-homologacao';
const capacidades = {
  ...SEM_CAPACIDADES,
  decidirHomologacao: true,
  bancasDeHomologacao: [{ faseId: 'fase', bancaId: 'banca', nome: 'Banca' }],
};
describe('DecisaoDasInscricoesPage', () => {
  const ler = vi.fn();
  let http: HttpTestingController;
  let rota: BehaviorSubject<typeof parametros>;
  beforeEach(() => {
    rota = new BehaviorSubject(parametros);
    ler.mockReset().mockResolvedValue({ estado: 'lida', capacidades });
    TestBed.configureTestingModule({
      imports: [DecisaoDasInscricoesPage],
      providers: [
        proverVocabulariosDaApuracao(),
        provideRouter([]),
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { paramMap: rota },
        },
        { provide: SELECAO_BASE_PATH, useValue: '' },
        { provide: CapacidadesNaBancaDoProcesso, useValue: { ler } },
        { provide: NotificationService, useValue: { success: vi.fn(), warning: vi.fn() } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  const responder = () => lista(http, url);
  it('identifica os elementos da página sem repetição', async () => {
    const fixture = await abrir();
    responder().flush(['a', 'b', 'c'].map((inscricaoId) => ({ inscricaoId })));
    await atualizar(fixture);
    document.body.appendChild(fixture.nativeElement);
    try {
      const ids = Array.from(document.querySelectorAll('[id]'), (elemento) => elemento.id);
      expect(document.querySelectorAll('#estado-da-lista-de-decisoes')).toHaveLength(1);
      expect(ids).toContain('nenhuma-decisao-na-pagina');
      [0, 1, 2].forEach((indice) => expect(ids).toContain('bloqueio-decisao-' + indice));
      expect(new Set(ids).size).toBe(ids.length);
    } finally {
      fixture.nativeElement.remove();
    }
  });
  it('relê após publicação informada pelo diálogo conjunto e oculta as ações', async () => {
    const fixture = await abrir();
    responder().flush([inscricaoSugerida]);
    await atualizar(fixture);
    fixture.nativeElement.querySelector('sel-faixa-de-deferimento button').click();
    await atualizar(fixture);
    const dialogo = fixture.debugElement.query(By.directive(ParecerEmConjuntoDialogComponent));
    dialogo.componentInstance.resultadoFoiPublicado.emit();
    await atualizar(fixture);
    responder().flush([{ inscricaoId: 'a', numeroInscricao: '101' }], {
      headers: { 'X-Resultado-Publicado': 'true' },
    });
    await atualizar(fixture);
    expect(fixture.nativeElement.querySelector('sel-faixa-de-deferimento')).toBeNull();
    expect(fixture.nativeElement.querySelector('table button')).toBeNull();
    http.match(() => true).forEach((req) => req.flush([]));
  });
  function conferirEstadoNaFaixa(fixture: Awaited<ReturnType<typeof abrir>>, id: string): void {
    const faixa = fixture.debugElement.query(By.directive(FaixaDeDeferimentoComponent));
    expect(faixa.componentInstance.idDoEstado()).toBe(id);
    const botao = fixture.nativeElement.querySelector('sel-faixa-de-deferimento button');
    expect(botao.getAttribute('aria-describedby')).toBe(id);
  }
  function conferirEstadoNaTabela(fixture: Awaited<ReturnType<typeof abrir>>, id: string): void {
    const tabela = fixture.debugElement.query(By.directive(TabelaDasDecisoesComponent));
    expect(tabela.componentInstance.idDoEstado()).toBe(id);
    const botoes = fixture.nativeElement.querySelectorAll(
      'tbody button',
    ) as NodeListOf<HTMLButtonElement>;
    expect(botoes).toHaveLength(2);
    botoes.forEach((botao) => {
      expect(botao.getAttribute('aria-disabled')).toBe('true');
      expect(botao.getAttribute('aria-describedby')).toBe(id);
    });
  }
  function conferirEstadoDaLista(fixture: Awaited<ReturnType<typeof abrir>>): void {
    const aviso = fixture.nativeElement.querySelector('#estado-da-lista-de-decisoes');
    expect(aviso.getAttribute('role')).toBe('status');
    conferirEstadoNaFaixa(fixture, aviso.id);
    conferirEstadoNaTabela(fixture, aviso.id);
  }
  it('mantém os botões indisponíveis durante a releitura e os reabilita depois', async () => {
    const fixture = await abrir();
    responder().flush([inscricaoSugerida]);
    await atualizar(fixture);
    fixture.debugElement.injector.get(EstadoDaDecisao).reler();
    await atualizar(fixture);
    conferirEstadoDaLista(fixture);
    responder().flush([inscricaoSugerida]);
    await atualizar(fixture);
    const botao = fixture.nativeElement.querySelector('tbody button[aria-label^="Indeferir"]');
    expect(botao.getAttribute('aria-disabled')).toBeNull();
    http.match(() => true).forEach((req) => req.flush([]));
  });
  it('mantém ações indisponíveis após publicação e erro na página posterior', async () => {
    const fixture = await abrir();
    responder().flush([inscricaoSugerida], {
      headers: { Link: '</api/x?cursor=p2>; rel="next"', 'X-Resultado-Publicado': 'false' },
    });
    await atualizar(fixture);
    const estado = fixture.debugElement.injector.get(EstadoDaDecisao);
    estado.lista.proximaPagina();
    await atualizar(fixture);
    responder().flush([inscricaoSugerida], { headers: { 'X-Resultado-Publicado': 'false' } });
    await atualizar(fixture);
    fixture.nativeElement.querySelector('sel-faixa-de-deferimento button').click();
    await atualizar(fixture);
    fixture.debugElement
      .query(By.directive(ParecerEmConjuntoDialogComponent))
      .componentInstance.resultadoFoiPublicado.emit();
    await atualizar(fixture);
    responder().flush({}, { status: 500, statusText: 'Erro' });
    await atualizar(fixture);
    expect(fixture.nativeElement.querySelector('sel-faixa-de-deferimento')).toBeNull();
    expect(fixture.nativeElement.querySelector('tbody button')).toBeNull();
    http.match(() => true).forEach((req) => req.flush([]));
  });
  it('mantém a consulta e explica a ausência de ações após a publicação', async () => {
    const fixture = await abrir();
    contagem(http, url).flush([]);
    responder().flush([{ inscricaoId: 'a', numeroInscricao: '101' }], {
      headers: { 'X-Resultado-Publicado': 'true' },
    });
    await atualizar(fixture);
    const pagina = fixture.nativeElement as HTMLElement;
    expect(pagina.textContent).toContain(
      'O resultado desta etapa já foi publicado e não aceita novo parecer.',
    );
    expect(pagina.querySelector('table')).not.toBeNull();
    expect(pagina.querySelector('sel-faixa-de-deferimento')).toBeNull();
    expect(pagina.querySelector('table button')).toBeNull();
  });
  it.each([
    [1, '1 inscrição cuja'],
    [3, '3 inscrições cuja'],
  ])('apresenta aviso para %s inscrições', async (total, texto) => {
    const fixture = await abrir();
    contagem(http, url).flush([], { headers: { 'X-Total-Count': String(total) } });
    responder().flush([]);
    await atualizar(fixture);
    expect(fixture.nativeElement.textContent.replace(/\s+/g, ' ')).toContain(texto);
  });
  it('relê capacidades e lista após eventos conjuntos do diálogo', async () => {
    const fixture = await abrir();
    responder().flush([
      {
        inscricaoId: 'a',
        numeroInscricao: '101',
        sugestao: { codigo: 'DEFERIR', rotulo: 'Deferir' },
      },
    ]);
    await atualizar(fixture);
    fixture.nativeElement.querySelector('sel-faixa-de-deferimento button').click();
    await atualizar(fixture);
    http.expectOne((req) => req.url.endsWith('/motivos-de-decisao')).flush([]);
    const dialogo = fixture.debugElement.query(By.directive(ParecerEmConjuntoDialogComponent));
    dialogo.componentInstance.decidido.emit(3);
    dialogo.componentInstance.mudouAConfiguracao.emit();
    await atualizar(fixture);
    await atualizar(fixture);
    expect(ler).toHaveBeenCalledTimes(2);
    responder().flush([]);
    expect(TestBed.inject(NotificationService).success).toHaveBeenCalledTimes(1);
    expect(TestBed.inject(NotificationService).success).toHaveBeenCalledWith(
      '3 inscrições deferidas.',
    );
  });
  it('abre o indeferimento da segunda inscrição e relê a lista ao decidir', async () => {
    const fixture = await abrir();
    const inicial = responder();
    const parametrosIniciais = inicial.request.params.toString();
    inicial.flush([
      { inscricaoId: 'a', numeroInscricao: '101' },
      { inscricaoId: 'b', numeroInscricao: '202' },
    ]);
    await atualizar(fixture);
    const botoes = fixture.nativeElement.querySelectorAll(
      'tbody tr button[aria-label^="Indeferir"]',
    );
    expect(botoes).toHaveLength(2);
    botoes[1].click();
    await atualizar(fixture);
    const dialogo = fixture.debugElement.query(By.directive(IndeferirDialogComponent));
    expect(dialogo).not.toBeNull();
    expect(dialogo.componentInstance.inscricao().numero).toBe('202');
    expect(dialogo.nativeElement.textContent).toContain('202');
    dialogo.componentInstance.decidido.emit();
    await atualizar(fixture);
    const novaConsulta = responder();
    expect(novaConsulta.request.params.toString()).toBe(parametrosIniciais);
    novaConsulta.flush([]);
    expect(TestBed.inject(NotificationService).success).toHaveBeenCalledWith('Parecer registrado.');
    http.match(() => true).forEach((req) => req.flush([]));
  });
  it('relê capacidades e lista quando o diálogo informa mudança de configuração', async () => {
    const fixture = await abrir();
    responder().flush([{ inscricaoId: 'a', numeroInscricao: '101' }]);
    await atualizar(fixture);
    const botao = fixture.nativeElement.querySelector('tbody tr button[aria-label^="Indeferir"]');
    expect(botao).not.toBeNull();
    botao.click();
    await atualizar(fixture);
    const dialogo = fixture.debugElement.query(By.directive(IndeferirDialogComponent));
    expect(dialogo).not.toBeNull();
    dialogo.componentInstance.mudouAConfiguracao.emit();
    await atualizar(fixture);
    await atualizar(fixture);
    expect(ler).toHaveBeenCalledTimes(2);
    responder().flush([]);
    expect(TestBed.inject(NotificationService).warning).toHaveBeenCalledWith(
      'A configuração ou a sua designação mudou. A lista foi atualizada; confira antes de repetir.',
    );
    http.match(() => true).forEach((req) => req.flush([]));
  });
  it('oferece atualização após mudança de configuração e relê capacidades e lista', async () => {
    const fixture = await abrir();
    responder().flush(
      { status: 409, title: 'Erro', code: 'uniplus.selecao.ato_da_banca.configuracao_mudou' },
      { status: 409, statusText: 'Erro', headers: { 'Content-Type': 'application/problem+json' } },
    );
    await atualizar(fixture);
    const aviso = fixture.nativeElement.querySelector('ui-alert');
    expect(aviso).not.toBeNull();
    const botao = aviso.querySelector('button');
    expect(botao).not.toBeNull();
    expect(botao.textContent).toContain('Atualizar lista');
    botao.click();
    TestBed.tick();
    await atualizar(fixture);
    await atualizar(fixture);
    expect(ler).toHaveBeenCalledTimes(2);
    responder().flush([]);
  });
  it.each([true, false])(
    'mostra link das notas para bloqueada conforme capacidade %s',
    async (permitido) => {
      ler.mockResolvedValue({
        estado: 'lida',
        capacidades: { ...capacidades, importarRetornoDoInep: permitido },
      });
      const fixture = await abrir();
      responder().flush([
        { inscricaoId: 'a', numeroInscricao: '101' },
        {
          inscricaoId: 'b',
          numeroInscricao: '202',
          sugestao: { codigo: 'DEFERIR', rotulo: 'Deferir' },
        },
      ]);
      await atualizar(fixture);
      const linhas = fixture.nativeElement.querySelectorAll('tbody tr');
      expect(linhas).toHaveLength(2);
      expect(!!linhas[0].querySelector('a')).toBe(permitido);
      if (permitido) expect(linhas[0].querySelector('a').textContent).toContain('retorno do INEP');
      expect(linhas[1].querySelector('a')).toBeNull();
    },
  );
  it('nega o acesso sem consultar a lista', async () => {
    ler.mockResolvedValue({ estado: 'lida', capacidades: SEM_CAPACIDADES });
    const registrar = vi.spyOn(TestBed.inject(MotivoDoAcessoNegadoService), 'registrar');
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(DecisaoDasInscricoesPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(registrar).toHaveBeenCalledWith('Você não tem acesso à decisão desta banca.');
    expect(
      TestBed.inject(Router).serializeUrl(
        navegar.mock.calls[0][0] as ReturnType<Router['createUrlTree']>,
      ),
    ).toBe('/acesso-negado');
    expect(fixture.nativeElement.querySelector('sel-tabela-das-decisoes')).toBeNull();
    http.expectNone((req) => req.url === url);
  });
  it('mostra as inscrições permitidas', async () => {
    const fixture = TestBed.createComponent(DecisaoDasInscricoesPage);
    fixture.detectChanges();
    await Promise.resolve();
    TestBed.tick();
    responder().flush([
      {
        inscricaoId: 'i',
        numeroInscricao: '123',
        sugestao: { codigo: 'DEFERIR', rotulo: 'Deferir' },
      },
    ]);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('123');
  });
  it('distingue referências e nomes dos botões de inscrições sem número', async () => {
    const fixture = await abrir();
    responder().flush([{ inscricaoId: 'id-3f9a21' }, { inscricaoId: 'id-abc123' }]);
    await atualizar(fixture);
    const linhas = fixture.nativeElement.querySelectorAll('tbody tr');
    expect(linhas).toHaveLength(2);
    expect(linhas[0].textContent).toContain('Número não disponível (código 3F9A21)');
    expect(linhas[1].textContent).toContain('Número não disponível (código ABC123)');
    const primeiro = linhas[0].querySelector('button');
    const segundo = linhas[1].querySelector('button');
    expect(primeiro).not.toBeNull();
    expect(segundo).not.toBeNull();
    expect(primeiro.getAttribute('aria-label')).toBe('Deferir inscrição sem número, código 3F9A21');
    expect(segundo.getAttribute('aria-label')).toBe('Deferir inscrição sem número, código ABC123');
  });
  it('nega banca fora das capacidades sem consultar a lista', async () => {
    ler.mockResolvedValue({
      estado: 'lida',
      capacidades: { ...capacidades, bancasDeHomologacao: [] },
    });
    const registrar = vi.spyOn(TestBed.inject(MotivoDoAcessoNegadoService), 'registrar');
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(DecisaoDasInscricoesPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(registrar).toHaveBeenCalledWith('Você não tem acesso à decisão desta banca.');
    expect(navegar).toHaveBeenCalled();
    expect(
      TestBed.inject(Router).serializeUrl(
        navegar.mock.calls[0][0] as ReturnType<Router['createUrlTree']>,
      ),
    ).toBe('/acesso-negado');
    expect(fixture.nativeElement.querySelector('table')).toBeNull();
    http.expectNone((req) => req.url === url);
  });
  it.each([403, 404])('redireciona quando a lista responde %s', async (status) => {
    const registrar = vi.spyOn(TestBed.inject(MotivoDoAcessoNegadoService), 'registrar');
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const fixture = await abrir();
    responder().flush(
      { status, title: 'Erro' },
      { status, statusText: 'Erro', headers: { 'Content-Type': 'application/problem+json' } },
    );
    await atualizar(fixture);
    expect(registrar).toHaveBeenCalledWith('Você não tem acesso à decisão desta banca.');
    expect(navegar).toHaveBeenCalled();
    expect(
      TestBed.inject(Router).serializeUrl(
        navegar.mock.calls[0][0] as ReturnType<Router['createUrlTree']>,
      ),
    ).toBe('/acesso-negado');
  });
  it('mostra o aviso de apuração incompleta e número sem dados pessoais', async () => {
    const fixture = TestBed.createComponent(DecisaoDasInscricoesPage);
    fixture.detectChanges();
    await Promise.resolve();
    TestBed.tick();
    responder().flush([
      {
        inscricaoId: 'i',
        numeroInscricao: '123',
        apuracaoRecusada: { codigo: 'X', rotulo: 'Falha fictícia' },
      },
    ]);
    await fixture.whenStable();
    fixture.detectChanges();
    const tabela = fixture.nativeElement.querySelector('table');
    const aviso = fixture.nativeElement.querySelector('ui-alert');
    expect(tabela).not.toBeNull();
    expect(aviso).not.toBeNull();
    expect(tabela.textContent).toContain('123');
    expect(tabela.textContent).not.toMatch(/nome|cpf/i);
    expect(aviso.textContent).toContain('apuração não foi concluída');
  });
});
