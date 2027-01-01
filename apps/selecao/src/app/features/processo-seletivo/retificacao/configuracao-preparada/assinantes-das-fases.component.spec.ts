import { TestBed } from '@angular/core/testing';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { beforeEach, describe, expect, it } from 'vitest';
import { RetificacaoEmEdicao } from '../retificacao-em-edicao';
import { baseDaRetificacao } from '../retificacao.testing';
import {
  AssinantesDasFasesComponent,
  type AssinantesDasFases,
} from './assinantes-das-fases.component';

type FaseDeAssinantes = NonNullable<AssinantesDasFases>[number];
type Assinante = FaseDeAssinantes['antes'][number];

const CGA = { nome: 'Centro de Gestão Acadêmica', sigla: 'CGA' };

function umAssinante(dados: Partial<Assinante> = {}): Assinante {
  return { posicao: 1, nome: 'Betina Teste', unidade: CGA, ...dados };
}

function umaFase(dados: Partial<FaseDeAssinantes> = {}): FaseDeAssinantes {
  return {
    faseChave: 'resultado',
    faseNome: 'Resultado final',
    antes: [],
    agora: [],
    ...dados,
  };
}

/** A versão publicada tem a fase `resultado`; qualquer outra chave é fase incluída. */
const publicado = {
  ...baseDaRetificacao().documento,
  cronograma: {
    fases: [{ chave: 'resultado', tipoFaseCodigo: 'RESULTADO', tipoFaseNome: 'Resultado final' }],
  },
} as unknown as DocumentoDaConfiguracao;

describe('AssinantesDasFasesComponent', () => {
  let edicao: RetificacaoEmEdicao;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AssinantesDasFasesComponent],
      providers: [RetificacaoEmEdicao],
    });
    edicao = TestBed.inject(RetificacaoEmEdicao);
    edicao.abrir({ ...baseDaRetificacao(), documento: publicado });
  });

  function montar(fases: AssinantesDasFases) {
    const fixture = TestBed.createComponent(AssinantesDasFasesComponent);
    fixture.componentRef.setInput('fases', fases);
    fixture.detectChanges();
    const tela = fixture.nativeElement as HTMLElement;
    return { tela, listas: () => [...tela.querySelectorAll('ol')] };
  }

  const textoDosItens = (lista: Element) =>
    [...lista.querySelectorAll('li')].map((item) => item.textContent?.trim());

  it('mostra os assinantes de antes e os de agora quando a pessoa troca', () => {
    const { tela, listas } = montar([
      umaFase({
        antes: [umAssinante({ nome: 'Betina Teste' })],
        agora: [umAssinante({ nome: 'Diogo Teste' })],
      }),
    ]);
    expect(tela.textContent).toContain('Resultado final');
    expect(tela.textContent).toContain('Antes');
    expect(tela.textContent).toContain('Agora');
    expect(textoDosItens(listas()[0])).toEqual(['Betina Teste — Centro de Gestão Acadêmica (CGA)']);
    expect(textoDosItens(listas()[1])).toEqual(['Diogo Teste — Centro de Gestão Acadêmica (CGA)']);
  });

  it('mostra a ordem de antes e a de agora quando só a ordem troca', () => {
    const { listas } = montar([
      umaFase({
        antes: [
          umAssinante({ posicao: 1, nome: 'Betina Teste' }),
          umAssinante({ posicao: 2, nome: 'Diogo Teste' }),
        ],
        agora: [
          umAssinante({ posicao: 1, nome: 'Diogo Teste' }),
          umAssinante({ posicao: 2, nome: 'Betina Teste' }),
        ],
      }),
    ]);
    expect(textoDosItens(listas()[0])).toEqual([
      'Betina Teste — Centro de Gestão Acadêmica (CGA)',
      'Diogo Teste — Centro de Gestão Acadêmica (CGA)',
    ]);
    expect(textoDosItens(listas()[1])).toEqual([
      'Diogo Teste — Centro de Gestão Acadêmica (CGA)',
      'Betina Teste — Centro de Gestão Acadêmica (CGA)',
    ]);
  });

  it('mostra a primeira lista de uma fase publicada, com «Sem assinantes» de antes', () => {
    const { tela, listas } = montar([
      umaFase({ agora: [umAssinante({ nome: 'Isabella Teste' })] }),
    ]);
    expect(tela.textContent).toContain('Sem assinantes');
    expect(textoDosItens(listas()[0])).toEqual([
      'Isabella Teste — Centro de Gestão Acadêmica (CGA)',
    ]);
  });

  it('destaca a fase que fica sem assinantes quando a lista é retirada', () => {
    const { tela, listas } = montar([
      umaFase({ antes: [umAssinante({ nome: 'Betina Teste' })], agora: [] }),
    ]);
    expect(tela.textContent).toContain('A fase fica sem assinantes');
    expect(listas()).toHaveLength(1);
    const destaques = [...tela.querySelectorAll('strong')].map((item) => item.textContent?.trim());
    expect(destaques).toContain('A fase fica sem assinantes');
  });

  it('mostra os assinantes de uma fase incluída', () => {
    const { tela, listas } = montar([
      umaFase({
        faseChave: 'habilitacao',
        faseNome: 'Habilitação',
        agora: [umAssinante({ nome: 'Isabella Teste' })],
      }),
    ]);
    expect(tela.textContent).toContain('Habilitação');
    expect(tela.textContent).toContain('Assinantes');
    expect(textoDosItens(listas()[0])).toEqual([
      'Isabella Teste — Centro de Gestão Acadêmica (CGA)',
    ]);
    expect(listas()[0].getAttribute('aria-label')).toBe('Assinantes da fase Habilitação');
  });

  it('diz «Sem assinantes» numa fase incluída sem lista', () => {
    const { tela, listas } = montar([
      umaFase({ faseChave: 'habilitacao', faseNome: 'Habilitação', agora: [] }),
    ]);
    expect(tela.textContent).toContain('Sem assinantes');
    expect(listas()).toHaveLength(0);
  });

  it('não mostra a seção quando o campo falta', () => {
    const { tela } = montar(undefined);
    expect(tela.textContent?.trim()).toBe('');
    const semSecao = montar([]);
    expect(semSecao.tela.textContent?.trim()).toBe('');
  });

  it('avisa quando o nome do assinante não pôde ser lido, sem mostrar a chave da conta', () => {
    // O contrato não traz o identificador da conta; o teste o acrescenta para ver se vaza.
    const assinante = {
      ...umAssinante({ posicao: 2, nome: null, unidade: null }),
      contaId: 'conta-ficticia-777',
    } as Assinante;
    const { tela, listas } = montar([umaFase({ antes: [assinante], agora: [] })]);
    expect(textoDosItens(listas()[0])).toEqual(['Assinante da posição 2: nome não disponível']);
    expect(tela.textContent).not.toContain('conta-ficticia-777');
    expect(tela.textContent).not.toContain('resultado');
  });

  it('mostra o nome não disponível com a unidade quando o nome falta', () => {
    const { listas } = montar([
      umaFase({
        antes: [umAssinante({ posicao: 3, nome: null })],
        agora: [],
      }),
    ]);
    expect(textoDosItens(listas()[0])).toEqual([
      'Assinante da posição 3: nome não disponível — Centro de Gestão Acadêmica (CGA)',
    ]);
  });

  it('diz «unidade não disponível» quando o assinante não tem unidade', () => {
    const { listas } = montar([
      umaFase({
        antes: [umAssinante({ unidade: null })],
        agora: [umAssinante({ unidade: null })],
      }),
    ]);
    expect(textoDosItens(listas()[0])).toEqual(['Betina Teste — unidade não disponível']);
    expect(textoDosItens(listas()[1])).toEqual(['Betina Teste — unidade não disponível']);
  });

  it('usa o nome da fase do documento quando a análise não traz o nome, sem mostrar a chave', () => {
    const { tela } = montar([
      umaFase({ faseChave: 'resultado', faseNome: null, agora: [umAssinante()] }),
    ]);
    expect(tela.textContent).toContain('Resultado final');
    expect(tela.textContent).not.toContain('resultado');
  });

  it('dá às listas rótulo com o nome da fase, para o leitor de tela', () => {
    const { listas } = montar([
      umaFase({
        antes: [umAssinante()],
        agora: [umAssinante({ nome: 'Diogo Teste' })],
      }),
    ]);
    expect(listas()[0].getAttribute('aria-label')).toBe(
      'Assinantes de antes da fase Resultado final',
    );
    expect(listas()[1].getAttribute('aria-label')).toBe(
      'Assinantes de agora da fase Resultado final',
    );
  });
});
