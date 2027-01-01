import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import {
  ConsequenciaDoDescumprimentoCodigo,
  type DocumentoDaConfiguracao,
} from '@uniplus/shared-data/selecao';
import { provideTiposDeDecisaoDaApi } from '../../wizard/shared/decisoes-da-fase-ou-etapa/tipos-de-decisao-da-api.testing';
import { CatalogoDeBancas } from '../../wizard/passos/cronograma/catalogos/catalogo-de-bancas.service';
import { CatalogoDasConsequenciasDeIndeferimento } from '../../wizard/passos/cronograma/catalogos/catalogo-das-consequencias-de-indeferimento.service';
import { CatalogoDasOpcoesDoRecurso } from '../../wizard/passos/cronograma/catalogos/catalogo-das-opcoes-do-recurso.service';
import { recusasDoProblema } from '@uniplus/shared-core/http';
import { recusasDasBancasNoDocumento } from './recusas-das-bancas-no-documento';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { BancasDaRetificacaoComponent } from './bancas-da-retificacao.component';
import {
  comRegra,
  comRecurso,
  diferencaDoItem,
  documentoComItem,
  leituraComFaseEmAndamento,
  motivosDasBancas,
} from './controles-da-retificacao.testing';
import { fornecerVocabulariosDaRegra } from '../../wizard/shared/deliberacao/vocabularios-da-regra.testing';
import { provideSubclassificacoesDosMotivos } from '../../wizard/shared/motivos/subclassificacoes-dos-motivos-da-api.testing';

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
      carregando: signal(false),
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
      carregando: signal(false),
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
      leituras: [],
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

function prepararProvedores() {
  TestBed.configureTestingModule({
    providers: [
      RetificacaoEmEdicao,
      leituraComFaseEmAndamento(),
      provideTiposDeDecisaoDaApi(),
      provideSubclassificacoesDosMotivos(),
      ...motivosDasBancas(),
      catalogoDeBancas(),
      catalogoDeConsequencias(),
      catalogoDeRecurso(),
      fornecerVocabulariosDaRegra(),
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

function controle<T extends HTMLElement>(raiz: HTMLElement, sufixo: string): T {
  const encontrado = raiz.querySelector<T>(`#retificacao-fase-fase-${sufixo}`);
  if (!encontrado) throw new Error(`Controle ausente: ${sufixo}`);
  return encontrado;
}

function mudar(controle: HTMLInputElement | HTMLSelectElement, valor: string, evento: string) {
  controle.value = valor;
  controle.dispatchEvent(new Event(evento));
}

function baseDoPrazo() {
  return comRecurso(documento, {
    prazoValor: 5,
    prazoUnidade: 'DIAS',
    admiteInstanciaSuperior: true,
    prazoSegundaInstanciaValor: 5,
    prazoSegundaInstanciaUnidade: 'DIAS',
    desconhecido: { valor: 'guardado' },
  });
}

function conferirAviso(raiz: HTMLElement, campo: HTMLInputElement) {
  const aviso = raiz.querySelector(`#${campo.id}-nao-aceito`);
  expect(aviso?.textContent).toContain('O prazo de 5 dias continua valendo.');
  expect(aviso?.getAttribute('role')).toBe('alert');
  expect(campo.getAttribute('aria-describedby')).toContain(aviso?.id);
}

describe('Prazo durante a edição', () => {
  it.each(['prazo-interposicao-valor', 'prazo-segunda-valor'])(
    'avisa junto ao campo %s e restaura ao perder foco',
    (sufixo) => {
      const base = baseDoPrazo();
      const { tela, edicao } = montar(base);
      const campo = controle<HTMLInputElement>(tela.nativeElement, `recurso-${sufixo}`);
      mudar(campo, '-', 'input');
      tela.detectChanges();
      conferirAviso(tela.nativeElement, campo);
      expect(edicao.documento()).toEqual(base);
      campo.dispatchEvent(new Event('blur'));
      tela.detectChanges();
      expect(campo.value).toBe('5');
      expect(tela.nativeElement.querySelector(`#${campo.id}-nao-aceito`)).toBeNull();
    },
  );
  it('retira o aviso quando o valor volta a ser válido', () => {
    const { tela, edicao } = montar();
    const campo = controle<HTMLInputElement>(
      tela.nativeElement,
      'recurso-prazo-interposicao-valor',
    );
    mudar(campo, '', 'input');
    tela.detectChanges();
    mudar(campo, '3', 'input');
    tela.detectChanges();
    expect(tela.nativeElement.querySelector(`#${campo.id}-nao-aceito`)).toBeNull();
    expect(edicao.documento()?.cronograma?.fases?.[0].regraRecurso?.prazoValor).toBe(3);
  });
});

const escolhas = [
  ['modo', 'ATO_INDIVIDUAL'],
  ['criterio', 'UNANIMIDADE'],
  ['encerramento', 'PRESIDENCIA_NO_QUORUM'],
  ['desempate', 'NOVA_VOTACAO'],
  ['semUnanimidade', 'DESFAVORAVEL'],
] as const;

function baseDaEscolha(campo: string) {
  const base = comRegra(documento);
  const regra = base.cronograma?.fases?.[0].bancasRequeridas?.[0].regraDeDeliberacao;
  if (!regra) throw new Error('Regra ausente');
  Object.assign(regra, {
    criterio: campo === 'semUnanimidade' ? 'UNANIMIDADE' : 'MAIORIA_SIMPLES',
    encerramento: 'TODOS_OS_TITULARES',
    quorum: 4,
    desempate: campo === 'semUnanimidade' ? undefined : 'VOTO_DA_PRESIDENCIA',
    semUnanimidade: campo === 'semUnanimidade' ? 'FAVORAVEL' : undefined,
    [campo + 'Rotulo']: 'Rótulo antigo',
  });
  return base;
}

function documentoEsperado(base: DocumentoDaConfiguracao, campo: string, valor: string) {
  const esperado = structuredClone(base);
  const regra = esperado.cronograma?.fases?.[0].bancasRequeridas?.[0].regraDeDeliberacao;
  if (!regra) throw new Error('Regra ausente');
  Object.assign(regra, { [campo]: valor });
  Reflect.deleteProperty(regra, `${campo}Rotulo`);
  if (campo === 'criterio') Reflect.deleteProperty(regra, 'desempate');
  return esperado;
}

describe('Deliberação pela tela', () => {
  it.each(escolhas)('muda %s e retira o rótulo antigo', (campo, valor) => {
    const base = baseDaEscolha(campo);
    const { tela, edicao } = montar(base);
    const seletor = controle<HTMLSelectElement>(tela.nativeElement, `regra-banca-${campo}`);
    mudar(seletor, valor, 'change');
    tela.detectChanges();
    const regra = banca(edicao)?.regraDeDeliberacao;
    expect(regra).toMatchObject({ [campo]: valor, desconhecido: { valor: 'guardado' } });
    expect(regra?.[`${campo}Rotulo`]).toBeUndefined();
    expect(seletor.selectedOptions[0]?.textContent).not.toContain('Rótulo antigo');
    expect(edicao.documento()).toEqual(documentoEsperado(base, campo, valor));
  });
  it('muda titulares e preserva o restante', () => {
    const base = comRegra(documento);
    const { tela, edicao } = montar(base);
    mudar(controle<HTMLInputElement>(tela.nativeElement, 'regra-banca-integrantes'), '6', 'input');
    tela.detectChanges();
    expect(banca(edicao)?.regraDeDeliberacao).toEqual({
      ...base.cronograma?.fases?.[0].bancasRequeridas?.[0].regraDeDeliberacao,
      integrantes: 6,
    });
    expect(edicao.documento()).toEqual(documentoComIntegrantes(base));
  });
});

const problemaDeBanca = {
  code: 'recusa',
  title: 'Falha',
  status: 422,
  type: 'about:blank',
  traceId: '',
};

function mapaDeRecusas(mensagem: string, campo = 'integrantes') {
  const field = '/cronograma/fases/0/bancasRequeridas/0/' + campo;
  const errors = [{ field, code: 'erro', message: mensagem }];
  const recusas = recusasDoProblema({ ...problemaDeBanca, errors }).deCampo;
  return recusasDasBancasNoDocumento(recusas, documento, 'Falha');
}

describe('Foco nas recusas das bancas', () => {
  it.each([
    ['tipoBancaCodigo', 'select[id$="-tipo-banca"]'],
    ['tipoBancaId', 'select[id$="-tipo-banca"]'],
    ['formaDaSessao', 'input[id$="-indefinida"]'],
    ['declaracaoDeParticipacao/liberacao', 'input[id$="-liberacao"]'],
    ['consequenciaDaAusencia', 'sel-consequencia-da-ausencia select'],
    ['limiteDeCadastrosPorAvaliador', 'input[id$="-limite"]'],
    ['formaDeAtribuicaoAosAvaliadores', 'select[id$="-atribuicao"]'],
    ['modalidadesDaConvocacao/0', '[data-recusa-composicao="modalidades"]'],
    ['regraDeDeliberacao/faixaDeIntegrantes', '[data-recusa-composicao="composicao"]'],
    ['regraDeDeliberacao/integrantes', '[data-recusa-composicao="composicao"]'],
    ['', 'sel-recusas-do-campo[data-chave-da-banca]'],
    ['regraDeDeliberacao/modo', 'select[id$="-modo"]'],
    ['regraDeDeliberacao/suplentes', 'input[id$="-suplentes"]'],
    ['regraDeDeliberacao/quorum', 'input[id$="-quorum"]'],
    ['regraDeDeliberacao/criterio', 'select[id$="-criterio"]'],
    ['regraDeDeliberacao/encerramento', 'select[id$="-encerramento"]'],
  ])('mostra e foca a recusa de %s', (campo, seletor) => {
    const { tela } = montar(comRegra(documento));
    const raiz: HTMLElement = tela.nativeElement;
    document.body.appendChild(raiz);
    tela.componentRef.setInput('recusasPorBanca', mapaDeRecusas('Confira este campo', campo));
    tela.detectChanges();
    const destino = raiz.querySelector<HTMLElement>(seletor);
    expect(destino).not.toBeNull();
    expect(raiz.textContent?.match(/Confira este campo/g)).toHaveLength(1);
    expect(document.activeElement).toBe(destino);
    if (destino?.matches('input, select, textarea')) {
      expect(destino.getAttribute('aria-invalid')).toBe('true');
      const ids = destino.getAttribute('aria-describedby')?.split(' ') ?? [];
      expect(
        ids.some((id) => document.getElementById(id)?.textContent?.includes('Confira este campo')),
      ).toBe(true);
    }
    raiz.remove();
  });

  it.each(['desempate', 'semUnanimidade'])('foca %s visível', (campo) => {
    conferirFocoDaDeliberacao(campo, baseDaEscolha(campo), campo);
  });

  it.each(['desempate', 'semUnanimidade'])('foca o modo quando %s está oculto', (campo) => {
    conferirFocoDaDeliberacao(campo, comRegra(documento), 'modo');
  });

  it('foca o item de conferência selecionado', () => {
    const base = documentoComItem(documento);
    const { tela } = montar(base);
    const raiz: HTMLElement = tela.nativeElement;
    document.body.appendChild(raiz);
    const item = controle<HTMLInputElement>(raiz, 'itens-banca-texto-item');
    item.scrollIntoView = vi.fn();
    tela.componentInstance.focarDiferenca(diferencaDoItem(base));
    tela.detectChanges();
    expect(document.activeElement?.id).toBe('retificacao-fase-fase-itens-banca-texto-item');
    raiz.remove();
  });

  it('reabre a seção e foca a primeira recusa quando chega outra resposta', () => {
    const { tela } = montar();
    const raiz: HTMLElement = tela.nativeElement;
    document.body.appendChild(raiz);
    tela.componentRef.setInput('recusasPorBanca', mapaDeRecusas('Primeira'));
    tela.detectChanges();
    fecharBancas(tela, raiz);
    tela.componentRef.setInput('recusasPorBanca', mapaDeRecusas('Nova recusa'));
    tela.detectChanges();
    const recusa = raiz.querySelector<HTMLElement>('[data-chave-da-banca]');
    expect(recusa?.textContent).toContain('Nova recusa');
    expect(document.activeElement).toBe(recusa);
    raiz.remove();
  });
});

function conferirFocoDaDeliberacao(campo: string, base: DocumentoDaConfiguracao, destino: string) {
  const { tela } = montar(base);
  const raiz: HTMLElement = tela.nativeElement;
  document.body.appendChild(raiz);
  tela.componentRef.setInput(
    'recusasPorBanca',
    mapaDeRecusas('Confira este campo', `regraDeDeliberacao/${campo}`),
  );
  tela.detectChanges();
  const controle = raiz.querySelector<HTMLElement>(`select[id$="-${destino}"]`);
  expect(controle).not.toBeNull();
  expect(document.activeElement).toBe(controle);
  expect(raiz.textContent?.match(/Confira este campo/g)).toHaveLength(1);
  expect(controle?.getAttribute('aria-invalid')).toBe('true');
  raiz.remove();
}

function fecharBancas(
  tela: ReturnType<typeof TestBed.createComponent<BancasDaRetificacaoComponent>>,
  raiz: HTMLElement,
) {
  raiz.querySelector<HTMLButtonElement>('button')?.click();
  tela.detectChanges();
  expect(raiz.querySelector('[data-chave-da-banca]')).toBeNull();
}

function documentoComIntegrantes(base: DocumentoDaConfiguracao) {
  const fase = base.cronograma?.fases?.[0];
  const bancaOriginal = fase?.bancasRequeridas?.[0];
  if (!fase || !bancaOriginal?.regraDeDeliberacao) throw new Error('Regra ausente');
  const bancaEsperada = {
    ...bancaOriginal,
    regraDeDeliberacao: { ...bancaOriginal.regraDeDeliberacao, integrantes: 6 },
  };
  return {
    ...base,
    cronograma: { ...base.cronograma, fases: [{ ...fase, bancasRequeridas: [bancaEsperada] }] },
  };
}
