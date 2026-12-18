import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PermissoesService, UserContextService } from '@uniplus/shared-auth/bootstrap';
import { apiResultInterceptor } from '@uniplus/shared-core/http';
import { SELECAO_BASE_PATH, type DistribuicoesDoProcessoDto } from '@uniplus/shared-data/selecao';
import { DistribuicoesDoProcessoComponent } from './distribuicoes-do-processo.component';
import { DistribuicoesDoProcessoConsulta } from './distribuicoes-do-processo.consulta';

export const ID_A = '11111111-1111-4111-8111-111111111111';
export const ID_B = '22222222-2222-4222-8222-222222222222';
export const rota = (id: string) => `/api/selecao/processos-seletivos/${id}/distribuicoes`;

type Oferta = DistribuicoesDoProcessoDto['ofertas'][number];
type Opcao = Oferta['opcoes'][number];
type Modalidade = Opcao['modalidades'][number];

export const modalidadeDe = (sobre: Partial<Modalidade> = {}): Modalidade => ({
  codigo: 'AC',
  nome: 'Ampla concorrência',
  inscricoes: 8,
  vagas: 4,
  candidatosPorVaga: 2,
  ...sobre,
});

export const opcaoDe = (sobre: Partial<Opcao> = {}): Opcao => ({
  ordem: 1,
  totalDeInscricoes: 8,
  semModalidadeApurada: 0,
  vagas: 4,
  candidatosPorVaga: 2,
  modalidades: [modalidadeDe()],
  ...sobre,
});

export const ofertaDe = (sobre: Partial<Oferta> = {}): Oferta => ({
  ofertaCursoId: 'a1b2c3d4-0000-4000-8000-000000000001',
  codigo: 'ADM-MAB-NOT',
  nome: 'Administração (Bacharelado) — Campus de Marabá — Marabá — Noturno',
  curso: { id: 'c1', codigo: 'ADM', nome: 'Administração', grau: 'Bacharelado' },
  campus: { id: 'd1', codigo: 'MAB', nome: 'Campus de Marabá', cidade: 'Marabá' },
  regimeDeTurno: 'REGULAR',
  turnos: [{ codigo: 'NOTURNO', rotulo: 'Noturno' }],
  vagas: 4,
  opcoes: [opcaoDe()],
  ...sobre,
});

export const distribuicoes = (
  id: string,
  ofertas: readonly Oferta[] = [ofertaDe()],
): DistribuicoesDoProcessoDto => ({
  processoSeletivoId: id,
  consultadoEm: '2026-01-15T12:00:00Z',
  ofertas,
  _links: { self: rota(id), processo: `/api/selecao/processos-seletivos/${id}` },
});

export class CenarioDasDistribuicoes {
  readonly estadoDasPermissoes = signal('carregada');
  readonly codigosPermitidos = signal<readonly string[]>([]);
  readonly usuario = signal('usuario-a');
  readonly http: HttpTestingController;
  readonly fixture: ComponentFixture<DistribuicoesDoProcessoComponent>;
  readonly consulta: DistribuicoesDoProcessoConsulta;

  constructor() {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiResultInterceptor])),
        provideHttpClientTesting(),
        { provide: SELECAO_BASE_PATH, useValue: '' },
        { provide: UserContextService, useValue: { user: () => ({ id: this.usuario() }) } },
        {
          provide: PermissoesService,
          useValue: {
            estado: () => this.estadoDasPermissoes(),
            tem: (codigo: string) => this.codigosPermitidos().includes(codigo),
          },
        },
      ],
    });
    this.http = TestBed.inject(HttpTestingController);
    this.fixture = TestBed.createComponent(DistribuicoesDoProcessoComponent);
    this.consulta = this.fixture.debugElement.injector.get(DistribuicoesDoProcessoConsulta);
  }

  get tela(): HTMLElement {
    return this.fixture.nativeElement as HTMLElement;
  }

  get texto(): string {
    return (this.tela.textContent ?? '').replace(/\s+/g, ' ');
  }

  async atualizarTela(): Promise<void> {
    await Promise.resolve();
    this.fixture.detectChanges();
    TestBed.tick();
  }

  async mostrar(id: string, situacao = 'PUBLICADO'): Promise<void> {
    this.fixture.componentRef.setInput('processo', { id, situacao: { codigo: situacao } });
    await this.atualizarTela();
  }

  async responder(id: string, ofertas?: readonly Oferta[]): Promise<void> {
    this.http.expectOne(rota(id)).flush(distribuicoes(id, ofertas));
    await this.atualizarTela();
  }

  async mostrarComOfertas(ofertas: readonly Oferta[]): Promise<void> {
    await this.mostrar(ID_A);
    await this.responder(ID_A, ofertas);
  }

  botao(rotulo: string): HTMLButtonElement | undefined {
    return Array.from(this.tela.querySelectorAll('button')).find((elemento) =>
      elemento.textContent?.includes(rotulo),
    );
  }

  dados(): DistribuicoesDoProcessoDto | null {
    const situacao = this.consulta.situacao();
    if (situacao.estado === 'lido') return situacao.dados;
    return situacao.estado === 'falha' ? (situacao.anterior?.dados ?? null) : null;
  }
}
