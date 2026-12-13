import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { NEVER } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import {
  ConsequenciaDoDescumprimentoCodigo,
  ModoDeDeliberacao,
  MotivosDeDecisaoApi,
  type DocumentoDaConfiguracao,
  type DocumentoDaConfiguracaoRecursoDaEtapa,
} from '@uniplus/shared-data/selecao';
import { provideTiposDeDecisaoDaApi } from '../../wizard/shared/decisoes-da-fase-ou-etapa/tipos-de-decisao-da-api.testing';
import { CatalogoDeBancas } from '../../wizard/passos/cronograma/catalogos/catalogo-de-bancas.service';
import { CatalogoDasConsequenciasDeIndeferimento } from '../../wizard/passos/cronograma/catalogos/catalogo-das-consequencias-de-indeferimento.service';
import { CatalogoDasOpcoesDoRecurso } from '../../wizard/passos/cronograma/catalogos/catalogo-das-opcoes-do-recurso.service';
import { ConsequenciaDaAusenciaComponent } from '../../wizard/shared/bancas/consequencia-da-ausencia.component';
import { RegraDeDeliberacaoComponent } from '../../wizard/shared/deliberacao/regra-de-deliberacao.component';
import { MotivosDaFaseOuEtapaComponent } from '../../wizard/shared/motivos/motivos-da-fase-ou-etapa.component';
import { ParametrosDoRecursoComponent } from '../../wizard/shared/configuracao-do-recurso/parametros-do-recurso.component';
import { VocabulariosDaRegra } from '../../wizard/shared/deliberacao/vocabularios-da-regra.service';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { BancasDaRetificacaoComponent } from './bancas-da-retificacao.component';
import {
  casosDosParametros,
  comConsequencia,
  comRecurso,
  comRegra,
  leituraComFaseEmAndamento,
} from './controles-da-retificacao.testing';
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

function prepararProvedores() {
  TestBed.configureTestingModule({
    providers: [
      RetificacaoEmEdicao,
      leituraComFaseEmAndamento(),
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

function banca(edicao: RetificacaoEmEdicao) {
  return edicao.documento()?.cronograma?.fases?.[0].bancasRequeridas?.[0];
}

describe('Controles de bancas e recurso', () => {
  it('altera o tipo e desfaz sem alterar o restante', () => {
    const { tela, edicao } = montar();
    const seletor = (tela.nativeElement as HTMLElement).querySelector<HTMLSelectElement>(
      '#retificacao-fase-fase-tipo-banca',
    );
    if (!seletor) throw new Error('Tipo ausente');
    seletor.value = 'OUTRO';
    seletor.dispatchEvent(new Event('change'));
    tela.detectChanges();
    expect(banca(edicao)).toEqual({
      chave: 'banca',
      tipoBancaCodigo: 'OUTRO',
      desconhecido: 'guardado',
    });
    const seletorAtual = (tela.nativeElement as HTMLElement).querySelector<HTMLSelectElement>(
      '#retificacao-fase-fase-tipo-banca',
    );
    if (!seletorAtual) throw new Error('Tipo ausente');
    seletorAtual.value = 'TIPO';
    seletorAtual.dispatchEvent(new Event('change'));
    tela.detectChanges();
    expect(edicao.alterada()).toBe(false);
  });
  it('retira somente a banca escolhida e mantém a fase visível', () => {
    const { tela, edicao } = montar();
    const botao = (tela.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      'button[aria-label^="Retirar a "]',
    );
    botao?.click();
    tela.detectChanges();
    expect(edicao.documento()?.cronograma?.fases?.[0].bancasRequeridas ?? []).toEqual([]);
    expect(edicao.documento()?.cronograma?.fases?.[0].regraRecurso).toEqual({
      prazoValor: 2,
      desconhecido: 'guardado',
    });
    expect((tela.nativeElement as HTMLElement).textContent).toContain('Fase: Inscrição');
  });
  it('liga a consequência ao documento', () => {
    const { tela, edicao } = montar();
    tela.debugElement
      .query(By.directive(ConsequenciaDaAusenciaComponent))
      .componentInstance.valorChange.emit({
        codigo: ConsequenciaDoDescumprimentoCodigo.ELIMINA_DO_PROCESSO,
        rotulo: 'Indeferimento',
      });
    expect(banca(edicao)).toMatchObject({
      consequenciaDaAusencia: 'ELIMINA_DO_PROCESSO',
      desconhecido: 'guardado',
    });
  });
  it('liga a deliberação ao documento', () => {
    const { tela, edicao } = montar();
    tela.debugElement
      .query(By.directive(RegraDeDeliberacaoComponent))
      .componentInstance.regraChange.emit({
        modo: ModoDeDeliberacao.ATO_INDIVIDUAL,
        integrantes: '1',
        suplentes: '0',
        quorum: '',
        criterio: '',
        desempate: '',
        encerramento: '',
        semUnanimidade: '',
      });
    expect(banca(edicao)).toMatchObject({
      regraDeDeliberacao: { integrantes: 1 },
      desconhecido: 'guardado',
    });
  });
  it('liga a escolha de motivo ao documento', () => {
    const { tela, edicao } = montar();
    tela.debugElement
      .query(By.directive(MotivosDaFaseOuEtapaComponent))
      .componentInstance.escolher.emit({
        faseChave: 'fase',
        tipoDeDecisaoCodigo: 'HOMOLOGACAO_DAS_INSCRICOES',
        codigo: 'MOTIVO',
      });
    expect(edicao.documento()?.motivosDeDecisao).toMatchObject([
      { faseChave: 'fase', codigo: 'MOTIVO' },
    ]);
    expect(banca(edicao)).toMatchObject({ desconhecido: 'guardado' });
  });
  it('edita os parâmetros da etapa sem alterar a fase', () => {
    const recurso: DocumentoDaConfiguracaoRecursoDaEtapa & { desconhecido: string } = {
      prazoValor: 2,
      desconhecido: 'guardado',
    };
    const base: DocumentoDaConfiguracao = {
      ...documento,
      etapas: [{ chave: 'etapa', faseChave: 'fase', nome: 'Prova', recursos: [recurso] }],
    };
    const { tela, edicao } = montar(base);
    const controles = tela.debugElement.queryAll(By.directive(ParametrosDoRecursoComponent));
    controles[1].componentInstance.alterado.emit({ campo: 'prazoValor', valor: '5' });
    expect(edicao.documento()?.etapas?.[0].recursos?.[0]).toEqual({
      prazoValor: 5,
      desconhecido: 'guardado',
    });
    expect(edicao.documento()?.cronograma).toEqual(base.cronograma);
  });
  it('liga os parâmetros ao documento', () => {
    const { tela, edicao } = montar();
    tela.debugElement
      .query(By.directive(ParametrosDoRecursoComponent))
      .componentInstance.alterado.emit({ campo: 'prazoValor', valor: '4' });
    expect(edicao.documento()?.cronograma?.fases?.[0].regraRecurso).toEqual({
      prazoValor: 4,
      desconhecido: 'guardado',
    });
  });
});

describe('Leitura e edição dos controles', () => {
  it('mostra a consequência nova ao reler o documento', () => {
    const { tela, edicao } = montar(comConsequencia(documento));
    const seletor = (tela.nativeElement as HTMLElement).querySelector<HTMLSelectElement>(
      '#retificacao-fase-fase-ausencia-banca',
    );
    if (!seletor) throw new Error('Consequência ausente');
    seletor.value = 'ELIMINA_DO_PROCESSO';
    seletor.dispatchEvent(new Event('change'));
    tela.detectChanges();
    expect(banca(edicao)?.consequenciaDaAusenciaRotulo).toBe('Indeferimento');
    expect(seletor.selectedOptions[0]?.textContent).toContain('Indeferimento');
    expect(seletor.value).toBe('ELIMINA_DO_PROCESSO');
  });
  it('mostra a unidade nova ao reler o documento', () => {
    const { tela, edicao } = montar(
      comRecurso(documento, {
        prazoValor: 2,
        prazoUnidade: 'HORAS',
        prazoUnidadeRotulo: 'Rótulo antigo',
      }),
    );
    const seletor = controle<HTMLSelectElement>(tela.nativeElement, 'prazo-interposicao-unidade');
    seletor.value = 'DIAS';
    seletor.dispatchEvent(new Event('change'));
    tela.detectChanges();
    expect(recurso(edicao)).toMatchObject({ prazoUnidade: 'DIAS' });
    expect(recurso(edicao)?.prazoUnidadeRotulo).toBeUndefined();
    expect(seletor.selectedOptions[0]?.textContent).toContain('Dias');
  });

  it.each(['', '-', '3,', 'abc'])('preserva o prazo e o texto incompleto %s', (texto) => {
    const { tela, edicao } = montar();
    const campo = controle<HTMLInputElement>(tela.nativeElement, 'prazo-interposicao-valor');
    campo.value = texto;
    campo.dispatchEvent(new Event('input'));
    tela.detectChanges();
    expect(recurso(edicao)?.prazoValor).toBe(2);
    expect(campo.value).toBe(texto);
  });

  it.each(casosDosParametros.map((caso) => [caso] as const))(
    'edita o parâmetro %s pelo controle',
    ([campo, sufixo, valor, esperado, evento]) => {
      const base = comRecurso(documento, {
        prazoValor: 2,
        admiteInstanciaSuperior: campo !== 'admiteInstanciaSuperior',
        desconhecido: 'guardado',
      });
      const { tela, edicao } = montar({
        ...base,
        formularios: [{ codigo: 'formulario', titulo: 'Formulário' }],
      } as DocumentoDaConfiguracao);
      const elemento = controle<HTMLInputElement | HTMLSelectElement>(tela.nativeElement, sufixo);
      if (evento === 'click') elemento.click();
      else {
        elemento.value = valor;
        elemento.dispatchEvent(new Event(evento));
      }
      tela.detectChanges();
      expect(recurso(edicao)).toMatchObject({ [campo]: esperado, desconhecido: 'guardado' });
    },
  );

  it('retira o prazo da segunda instância pelo botão', () => {
    const { tela, edicao } = montar(
      comRecurso(documento, {
        prazoValor: 2,
        admiteInstanciaSuperior: false,
        prazoSegundaInstanciaValor: 3,
        prazoSegundaInstanciaUnidade: 'DIAS',
        desconhecido: 'guardado',
      }),
    );
    controle<HTMLButtonElement>(tela.nativeElement, 'prazo-segunda-retirar').click();
    tela.detectChanges();
    expect(recurso(edicao)).toEqual({
      prazoValor: 2,
      admiteInstanciaSuperior: false,
      desconhecido: 'guardado',
    });
  });

  it.each([
    ['suplentes', '2', 2],
    ['quorum', '3', 3],
  ] as const)('edita %s e preserva campo aninhado', (campo, valor, esperado) => {
    const { tela, edicao } = montar(comRegra(documento));
    const entrada = (tela.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
      `#retificacao-fase-fase-regra-banca-${campo}`,
    );
    if (!entrada) throw new Error('Controle ausente');
    entrada.value = valor;
    entrada.dispatchEvent(new Event('input'));
    tela.detectChanges();
    expect(banca(edicao)?.regraDeDeliberacao).toMatchObject({
      [campo]: esperado,
      desconhecido: { valor: 'guardado' },
    });
  });
});

function recurso(edicao: RetificacaoEmEdicao) {
  return edicao.documento()?.cronograma?.fases?.[0].regraRecurso;
}

function controle<T extends HTMLElement>(raiz: HTMLElement, sufixo: string): T {
  const encontrado = raiz.querySelector<T>(`#retificacao-fase-fase-recurso-${sufixo}`);
  if (!encontrado) throw new Error(`Controle ausente: ${sufixo}`);
  return encontrado;
}
