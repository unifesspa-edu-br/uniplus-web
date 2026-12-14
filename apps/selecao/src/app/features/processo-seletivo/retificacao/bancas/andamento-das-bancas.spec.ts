import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { NEVER } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import {
  ConsequenciaDoDescumprimentoCodigo,
  MotivosDeDecisaoApi,
  type DocumentoDaConfiguracao,
} from '@uniplus/shared-data/selecao';
import { provideTiposDeDecisaoDaApi } from '../../wizard/shared/decisoes-da-fase-ou-etapa/tipos-de-decisao-da-api.testing';
import { CatalogoDeBancas } from '../../wizard/passos/cronograma/catalogos/catalogo-de-bancas.service';
import { CatalogoDasConsequenciasDeIndeferimento } from '../../wizard/passos/cronograma/catalogos/catalogo-das-consequencias-de-indeferimento.service';
import { CatalogoDasOpcoesDoRecurso } from '../../wizard/passos/cronograma/catalogos/catalogo-das-opcoes-do-recurso.service';
import { ConsequenciaDaAusenciaComponent } from '../../wizard/shared/bancas/consequencia-da-ausencia.component';
import { RegraDeDeliberacaoComponent } from '../../wizard/shared/deliberacao/regra-de-deliberacao.component';
import { MotivosDaFaseOuEtapaComponent } from '../../wizard/shared/motivos/motivos-da-fase-ou-etapa.component';
import { ParametrosDoRecursoComponent } from '../../wizard/shared/configuracao-do-recurso/parametros-do-recurso.component';
import { ListaDeBancasComponent } from '../../wizard/shared/bancas/lista-de-bancas.component';
import { VocabulariosDaRegra } from '../../wizard/shared/deliberacao/vocabularios-da-regra.service';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { LeituraDaVersaoVigente } from '../leitura-da-versao-vigente.service';
import { ParteDeBancasDaRetificacaoComponent } from './parte-de-bancas-da-retificacao.component';
import { BancasDaRetificacaoComponent } from './bancas-da-retificacao.component';

const documento = {
  formato: 'uniplus.selecao.configuracao',
  versaoFormato: 1,
  cronograma: {
    fases: [
      {
        chave: 'fase',
        tipoFaseCodigo: 'INSCRICAO',
        tipoFaseNome: 'Inscrição',
        noMesmoMomentoDaAnterior: false,
        bancasRequeridas: [{ chave: 'banca', tipoBancaCodigo: 'TIPO', desconhecido: 'guardado' }],
        regraRecurso: { prazoValor: 2, desconhecido: 'guardado' },
      },
    ],
  },
} as unknown as DocumentoDaConfiguracao;

function catalogoDeBancas() {
  return {
    provide: CatalogoDeBancas,
    useValue: {
      bancas: signal([
        { id: 'id', codigo: { codigo: 'TIPO', rotulo: 'Tipo' } },
        { id: 'outro', codigo: { codigo: 'OUTRO', rotulo: 'Outro' } },
      ]),
      carregar: vi.fn(),
      erro: signal(null),
    },
  };
}

function catalogoDeConsequencias() {
  const consequencias = signal([
    { codigo: ConsequenciaDoDescumprimentoCodigo.ELIMINA_DO_PROCESSO, rotulo: 'Indeferimento' },
  ]);
  return {
    provide: CatalogoDasConsequenciasDeIndeferimento,
    useValue: {
      opcoes: signal([{ valor: 'ELIMINA_DO_PROCESSO', rotulo: 'Indeferimento' }]),
      consequencias,
      situacao: signal('pronto'),
      carregar: vi.fn(),
      erro: signal(null),
    },
  };
}

function opcoesDoRecurso() {
  return signal([
    { codigo: 'SEM_EFEITO_SUSPENSIVO', rotulo: 'Sem efeito' },
    { codigo: 'TODOS_OS_PARTICIPANTES_DO_ATO', rotulo: 'Todos' },
    { codigo: 'ATE_O_RESULTADO_DEFINITIVO', rotulo: 'Até o resultado' },
  ]);
}

function unidadesDoRecurso() {
  return signal([
    { codigo: 'HORAS', rotulo: 'Horas' },
    { codigo: 'DIAS', rotulo: 'Dias' },
  ]);
}

function catalogoDeRecurso() {
  const opcoes = opcoesDoRecurso();
  return {
    provide: CatalogoDasOpcoesDoRecurso,
    useValue: {
      ...situacoesDoRecurso(),
      unidadesDePrazo: unidadesDoRecurso(),
      efeitosSuspensivos: opcoes,
      quemPodeRecorrer: opcoes,
      guardasDaVaga: opcoes,
    },
  };
}

function situacoesDoRecurso() {
  return {
    situacaoDasUnidades: signal('pronta'),
    situacaoDosEfeitos: signal('pronta'),
    situacaoDeQuemPodeRecorrer: signal('pronta'),
    situacaoDasGuardas: signal('pronta'),
    carregando: signal(false),
    erro: signal(null),
    carregar: vi.fn(),
  };
}

function vocabulariosDaDeliberacao() {
  const lista = signal({ situacao: 'pronta', opcoes: [] });
  return {
    provide: VocabulariosDaRegra,
    useValue: {
      modos: lista,
      criterios: lista,
      desempates: lista,
      encerramentos: lista,
      resultados: lista,
      ...situacaoDaDeliberacao(),
    },
  };
}

function situacaoDaDeliberacao() {
  return {
    indisponivel: signal(false),
    pronta: signal(true),
    mensagem: signal(null),
    recarregarIndisponiveis: vi.fn(),
    opcao: vi.fn(),
  };
}

const andamento = signal(new Map<string, string>());

function leituraDoAndamento() {
  return {
    provide: LeituraDaVersaoVigente,
    useValue: {
      andamentoConhecido: (chave: string) => andamento().has(chave),
      faseConcluida: (chave: string) => andamento().get(chave) === 'CONCLUIDA',
    },
  };
}

function prepararProvedores() {
  TestBed.configureTestingModule({
    providers: [
      RetificacaoEmEdicao,
      leituraDoAndamento(),
      provideTiposDeDecisaoDaApi(),
      { provide: MotivosDeDecisaoApi, useValue: { listar: () => NEVER } },
      catalogoDeBancas(),
      catalogoDeConsequencias(),
      catalogoDeRecurso(),
      vocabulariosDaDeliberacao(),
    ],
  });
  TestBed.overrideComponent(BancasDaRetificacaoComponent, { set: { providers: [] } });
}

function montar(base: DocumentoDaConfiguracao = documento) {
  prepararProvedores();
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  edicao.abrir({ id: 'processo', versao: 1, etag: 'um', documento: base });
  const tela = TestBed.createComponent(BancasDaRetificacaoComponent);
  tela.detectChanges();
  (tela.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button')?.click();
  tela.detectChanges();
  return { tela, edicao };
}

const documentoComEtapa: DocumentoDaConfiguracao = {
  ...documento,
  etapas: [
    {
      chave: 'etapa',
      nome: 'Prova',
      faseChave: 'fase',
      bancas: [{ chave: 'banca-etapa', tipoBancaCodigo: 'TIPO' }],
      recursos: [{ prazoValor: 2 }],
    },
  ],
};

describe('Consulta das bancas por andamento da fase', () => {
  it('permite editar bancas de fase nova sem andamento', () => {
    andamento.set(new Map());
    const { tela, edicao } = montar({ ...documento, cronograma: { fases: [] } });
    edicao.aplicar(() => documentoComEtapa);
    tela.detectChanges();
    const tipos = (tela.nativeElement as HTMLElement).querySelectorAll<HTMLSelectElement>(
      'select[id*="-tipo-"]',
    );
    expect(tipos.length).toBe(2);
    for (const tipo of tipos) expect(tipo.disabled).toBe(false);
  });
  it.each(['fase', 'etapa'] as const)(
    'mantém %s nova acessível após retirar sua última banca',
    (tipo) => {
      andamento.set(new Map());
      const faseOriginal = documento.cronograma?.fases?.[0];
      if (!faseOriginal) throw new Error('Fase ausente');
      const faseAntiga = {
        ...faseOriginal,
        bancasRequeridas: [],
        regraRecurso: undefined,
      };
      const base = { ...documento, cronograma: { fases: [faseAntiga] } };
      const { tela, edicao } = montar(base);
      const faseNova = {
        ...faseAntiga,
        chave: 'nova',
        tipoFaseNome: 'Nova',
        bancasRequeridas: tipo === 'fase' ? [{ chave: 'nova-banca', tipoBancaCodigo: 'TIPO' }] : [],
      };
      const etapaNova = {
        chave: 'nova-etapa',
        faseChave: 'nova',
        nome: 'Nova etapa',
        bancas: tipo === 'etapa' ? [{ chave: 'nova-banca', tipoBancaCodigo: 'TIPO' }] : [],
      };
      edicao.aplicar((atual) => ({
        ...atual,
        cronograma: { fases: [faseAntiga, faseNova] },
        etapas: [etapaNova],
      }));
      tela.detectChanges();
      const raiz = tela.nativeElement as HTMLElement;
      verificarRetiradaDaBanca(
        tela,
        `retificacao-${tipo}-${tipo === 'fase' ? 'nova' : 'nova-etapa'}`,
      );
      expect(raiz.querySelector('#retificacao-fase-fase-titulo')).toBeNull();
    },
  );
  it.each(['CONCLUIDA', 'ausente'])('bloqueia fase e etapa com andamento %s', (situacao) => {
    andamento.set(situacao === 'ausente' ? new Map() : new Map([['fase', situacao]]));
    const { tela, edicao } = montar(documentoComEtapa);
    const raiz = tela.nativeElement as HTMLElement;
    for (const tipo of raiz.querySelectorAll<HTMLSelectElement>('select[id*="-tipo-"]'))
      expect(tipo.disabled).toBe(true);
    expect(raiz.querySelectorAll('select[id*="-tipo-"]').length).toBe(2);
    expect(raiz.textContent).toContain('só consulta');
    const anterior = structuredClone(edicao.documento());
    for (const tipo of raiz.querySelectorAll<HTMLSelectElement>('select[id*="-tipo-"]')) {
      tipo.value = 'OUTRO';
      tipo.dispatchEvent(new Event('change'));
    }
    expect(edicao.documento()).toEqual(anterior);
    const partes = tela.debugElement.queryAll(By.directive(ParteDeBancasDaRetificacaoComponent));
    for (const parte of partes) {
      verificarControles(parte);
      verificarEmissoes(parte, edicao);
    }
  });

  it.each(['EM_ANDAMENTO', 'POR_COMECAR'])('permite edição com andamento %s', (situacao) => {
    andamento.set(new Map([['fase', situacao]]));
    const { tela, edicao } = montar(documentoComEtapa);
    const tipos = (tela.nativeElement as HTMLElement).querySelectorAll<HTMLSelectElement>(
      'select[id*="-tipo-"]',
    );
    expect(tipos.length).toBe(2);
    for (const tipo of tipos) expect(tipo.disabled).toBe(false);
    tipos[0].value = 'OUTRO';
    tipos[0].dispatchEvent(new Event('change'));
    expect(edicao.documento()?.cronograma?.fases?.[0].bancasRequeridas?.[0].tipoBancaCodigo).toBe(
      'OUTRO',
    );
  });

  it('não bloqueia outra fase', () => {
    andamento.set(
      new Map([
        ['fase', 'CONCLUIDA'],
        ['outra', 'EM_ANDAMENTO'],
      ]),
    );
    const fase = documentoComEtapa.cronograma?.fases?.[0];
    if (!fase) throw new Error('Fase ausente');
    const base = {
      ...documentoComEtapa,
      cronograma: { fases: [fase, { ...fase, chave: 'outra' }] },
    };
    const { tela } = montar(base);
    const raiz = tela.nativeElement as HTMLElement;
    expect(
      raiz.querySelector<HTMLSelectElement>('#retificacao-fase-fase-tipo-banca')?.disabled,
    ).toBe(true);
    expect(
      raiz.querySelector<HTMLSelectElement>('#retificacao-fase-outra-tipo-banca')?.disabled,
    ).toBe(false);
  });
});

function verificarRetiradaDaBanca(
  tela: ReturnType<typeof TestBed.createComponent<BancasDaRetificacaoComponent>>,
  id: string,
): void {
  const raiz = tela.nativeElement as HTMLElement;
  const secao = raiz.querySelector<HTMLElement>(`#${id}-titulo`)?.parentElement;
  expect(secao).toBeTruthy();
  const retirar = secao?.querySelector<HTMLButtonElement>('button[aria-label^="Retirar a "]');
  expect(retirar).toBeTruthy();
  retirar?.click();
  tela.detectChanges();
  const secaoAtual = raiz.querySelector<HTMLElement>(`#${id}-titulo`)?.parentElement;
  expect(secaoAtual?.textContent).toContain('Acrescentar banca');
}

function verificarControles(parte: import('@angular/core').DebugElement): void {
  expect(parte.query(By.directive(ListaDeBancasComponent)).componentInstance.edicaoLiberada()).toBe(
    false,
  );
  expect(
    parte.query(By.directive(ConsequenciaDaAusenciaComponent)).componentInstance.desabilitada(),
  ).toBe(true);
  expect(
    parte.query(By.directive(RegraDeDeliberacaoComponent)).componentInstance.desabilitada(),
  ).toBe(true);
  verificarControlesDoRecurso(parte);
}

function verificarControlesDoRecurso(parte: import('@angular/core').DebugElement): void {
  expect(parte.query(By.directive(MotivosDaFaseOuEtapaComponent)).componentInstance.modo()).toBe(
    'consulta',
  );
  expect(
    parte.query(By.directive(ParametrosDoRecursoComponent)).componentInstance.desabilitado(),
  ).toBe(true);
}

function emitirAlteracoesDaBanca(parte: import('@angular/core').DebugElement): void {
  const componente = parte.componentInstance as {
    atualizarLista: (valor: never[]) => void;
    retirar: (valor: { faseChave: string; codigo: string; tipoDeDecisaoCodigo: string }) => void;
  };
  componente.atualizarLista([]);
  componente.retirar({ faseChave: 'fase', codigo: 'MOTIVO', tipoDeDecisaoCodigo: 'TIPO' });
  parte
    .query(By.directive(ConsequenciaDaAusenciaComponent))
    .componentInstance.valorChange.emit(null);
  parte.query(By.directive(RegraDeDeliberacaoComponent)).componentInstance.regraChange.emit(null);
}

function emitirAlteracoesDoRecurso(parte: import('@angular/core').DebugElement): void {
  parte.query(By.directive(MotivosDaFaseOuEtapaComponent)).componentInstance.escolher.emit({
    faseChave: 'fase',
    tipoDeDecisaoCodigo: 'TIPO',
    codigo: 'MOTIVO',
  });
  parte
    .query(By.directive(ParametrosDoRecursoComponent))
    .componentInstance.alterado.emit({ campo: 'prazoValor', valor: '5' });
  parte
    .query(By.directive(ParametrosDoRecursoComponent))
    .componentInstance.retirarPrazoDaSegundaInstancia.emit();
}

function verificarEmissoes(
  parte: import('@angular/core').DebugElement,
  edicao: RetificacaoEmEdicao,
): void {
  const anterior = structuredClone(edicao.documento());
  emitirAlteracoesDaBanca(parte);
  emitirAlteracoesDoRecurso(parte);
  expect(edicao.documento()).toEqual(anterior);
}
