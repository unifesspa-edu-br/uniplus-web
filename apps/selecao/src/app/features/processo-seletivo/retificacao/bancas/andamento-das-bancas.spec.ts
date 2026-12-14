import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { describe, expect, it } from 'vitest';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { ConsequenciaDaAusenciaComponent } from '../../wizard/shared/bancas/consequencia-da-ausencia.component';
import { RegraDeDeliberacaoComponent } from '../../wizard/shared/deliberacao/regra-de-deliberacao.component';
import { MotivosDaFaseOuEtapaComponent } from '../../wizard/shared/motivos/motivos-da-fase-ou-etapa.component';
import { ParametrosDoRecursoComponent } from '../../wizard/shared/configuracao-do-recurso/parametros-do-recurso.component';
import { ListaDeBancasComponent } from '../../wizard/shared/bancas/lista-de-bancas.component';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { ParteDeBancasDaRetificacaoComponent } from './parte-de-bancas-da-retificacao.component';
import { andamento, documento, montar } from './controles-da-retificacao.testing';
import { BancasDaRetificacaoComponent } from './bancas-da-retificacao.component';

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
      const conteudo = tela.nativeElement as HTMLElement;
      verificarRetiradaDaBanca(
        tela,
        `retificacao-${tipo}-${tipo === 'fase' ? 'nova' : 'nova-etapa'}`,
      );
      const faseExistente = conteudo.querySelector('#retificacao-fase-fase-titulo')?.parentElement;
      expect(faseExistente?.textContent).toContain('Andamento da fase indisponível: só consulta.');
    },
  );
  it.each(['CONCLUIDA', 'ausente'])('bloqueia fase e etapa com andamento %s', (situacao) => {
    andamento.set(situacao === 'ausente' ? new Map() : new Map([['fase', situacao]]));
    const { tela, edicao } = montar(documentoComEtapa);
    const conteudo = tela.nativeElement as HTMLElement;
    for (const tipo of conteudo.querySelectorAll<HTMLSelectElement>('select[id*="-tipo-"]'))
      expect(tipo.disabled).toBe(true);
    expect(conteudo.querySelectorAll('select[id*="-tipo-"]').length).toBe(2);
    expect(conteudo.textContent).toContain('só consulta');
    const anterior = structuredClone(edicao.documento());
    for (const tipo of conteudo.querySelectorAll<HTMLSelectElement>('select[id*="-tipo-"]')) {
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
    const conteudo = tela.nativeElement as HTMLElement;
    expect(
      conteudo.querySelector<HTMLSelectElement>('#retificacao-fase-fase-tipo-banca')?.disabled,
    ).toBe(true);
    expect(
      conteudo.querySelector<HTMLSelectElement>('#retificacao-fase-outra-tipo-banca')?.disabled,
    ).toBe(false);
  });
});

function verificarRetiradaDaBanca(
  tela: ReturnType<typeof TestBed.createComponent<BancasDaRetificacaoComponent>>,
  id: string,
): void {
  const conteudo = tela.nativeElement as HTMLElement;
  const secao = conteudo.querySelector<HTMLElement>(`#${id}-titulo`)?.parentElement;
  expect(secao).toBeTruthy();
  const retirar = secao?.querySelector<HTMLButtonElement>('button[aria-label^="Retirar a "]');
  expect(retirar).toBeTruthy();
  retirar?.click();
  tela.detectChanges();
  const secaoAtual = conteudo.querySelector<HTMLElement>(`#${id}-titulo`)?.parentElement;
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
