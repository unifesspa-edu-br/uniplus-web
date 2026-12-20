import { Component, signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { EditorDeCondicoesComponent } from './editor-de-condicoes';
import { COM_LISTA, COM_ORDEM, SO_IGUALDADE } from './operadores-de-exemplo.testing';
import {
  clausulasDe,
  comClausulaEm,
  semCondicaoEm,
  type CondicaoEmClausula,
} from './condicoes/condicoes-em-clausulas';
import { deClausulasDoWire, paraClausulasDoWire } from './condicoes/condicoes-no-wire';
import { problemasDeCondicoes } from './condicoes/conferencia-da-condicao';
import {
  dadoEscolhivel,
  dadosEscolhiveis,
  type DadoDoCatalogo,
  type DadoEscolhivel,
} from './condicoes/dados-escolhiveis';

const CATALOGO: readonly DadoDoCatalogo[] = [
  {
    codigo: 'SEXO',
    nome: 'Sexo',
    dominio: { codigo: 'OPCAO', rotulo: 'OPCAO' },
    valoresDominio: ['FEMININO', 'MASCULINO', 'INTERSEXO'],
    binding: 'CAMPO_FORMULARIO:SEXO',
    operadoresAdmitidos: COM_LISTA,
  },
  {
    codigo: 'PCD',
    nome: 'Pessoa com deficiência',
    dominio: { codigo: 'SIM_OU_NAO', rotulo: 'SIM_OU_NAO' },
    binding: 'CAMPO_FORMULARIO:PCD',
    operadoresAdmitidos: SO_IGUALDADE,
  },
  {
    codigo: 'FAIXA_ETARIA',
    nome: 'Faixa etária',
    dominio: { codigo: 'NUMERICO', rotulo: 'NUMERICO' },
    binding: 'ATRIBUTO_CANDIDATO:IDADE',
    operadoresAdmitidos: COM_ORDEM,
  },
  {
    codigo: 'MODALIDADE',
    nome: 'Modalidade',
    dominio: { codigo: 'OPCAO', rotulo: 'OPCAO' },
    valoresDominio: null,
    binding: 'REGRA_DE_CALCULO:MODALIDADE',
    operadoresAdmitidos: COM_LISTA,
  },
  {
    codigo: 'NOME',
    nome: 'Nome',
    dominio: { codigo: 'TEXTO', rotulo: 'TEXTO' },
    binding: 'CAMPO_FORMULARIO:NOME',
    operadoresAdmitidos: [],
  },
];

const DADOS: readonly DadoEscolhivel[] = dadosEscolhiveis(CATALOGO, new Map(), ['MODALIDADE']);

function condicao(
  clausula: number,
  dado: string,
  operador = 'IGUAL',
  valor = '',
): CondicaoEmClausula {
  return { clausula, dado, operador, valor };
}

describe('o catálogo na forma que o editor oferece', () => {
  it('aceita os dois prefixos de campo do formulário como coletáveis', () => {
    expect(dadoEscolhivel(CATALOGO[0])?.coletavel).toBe(true);
    expect(dadoEscolhivel(CATALOGO[1])?.coletavel).toBe(true);
    expect(dadoEscolhivel(CATALOGO[2])?.coletavel).toBe(false);
  });

  it('não oferece domínio dinâmico vazio sem citação', () => {
    expect(dadosEscolhiveis([CATALOGO[3]], new Map([['MODALIDADE', []]]))).toEqual([]);
  });

  it('não oferece domínio que o editor não sabe escrever, nem o dado omitido', () => {
    expect(DADOS.map((dado) => dado.codigo)).toEqual(['SEXO', 'PCD', 'FAIXA_ETARIA']);
  });
});

describe('as alternativas do predicado', () => {
  it('a nova alternativa leva a condição do controle externo, que o editor não mostra', () => {
    const lista = [condicao(1, 'MODALIDADE', 'ALGUM_DE', '["AC"]'), condicao(1, 'PCD')];

    const nova = comClausulaEm(lista, DADOS[0], 'MODALIDADE');

    expect(nova.map((item) => [item.clausula, item.dado])).toEqual([
      [1, 'MODALIDADE'],
      [1, 'PCD'],
      [2, 'SEXO'],
      [2, 'MODALIDADE'],
    ]);
    expect(clausulasDe(nova, 'MODALIDADE').map((clausula) => clausula.numero)).toEqual([1, 2]);
  });

  it('a alternativa que fica sem condição some e as demais renumeram', () => {
    const lista = [condicao(1, 'PCD'), condicao(2, 'SEXO'), condicao(3, 'FAIXA_ETARIA')];

    expect(semCondicaoEm(lista, 1).map((item) => item.clausula)).toEqual([1, 2]);
  });

  it('confere cada condição e pula as que outro controle confere', () => {
    const porCodigo = new Map(DADOS.map((dado) => [dado.codigo, dado]));
    const lista = [condicao(1, 'PCD'), condicao(1, 'MODALIDADE')];

    expect(problemasDeCondicoes(lista, porCodigo, new Map(), ['MODALIDADE'])).toEqual([
      '"Pessoa com deficiência" está sem valor',
    ]);
  });
});

@Component({
  standalone: true,
  imports: [EditorDeCondicoesComponent],
  template: `
    <insc-editor-de-condicoes
      legenda="Condições do teste"
      idBase="teste"
      dadoDoControleExterno="MODALIDADE"
      [condicoes]="condicoes()"
      [dados]="dados()"
      [erros]="erros()"
      (condicoesChange)="condicoes.set($event)"
    />
  `,
})
class HospedeiroDeTeste {
  readonly condicoes = signal<readonly CondicaoEmClausula[]>([condicao(1, 'PCD')]);
  readonly dados = signal<readonly DadoEscolhivel[]>(DADOS);
  readonly erros = signal<Readonly<Record<number, string>>>({});
}

describe('o predicado na forma aninhada da API', () => {
  it('vai e volta sem perder cláusula, operador nem valor', () => {
    const wire = [
      [
        { dado: 'SEXO', operador: 'IGUAL', valor: 'FEMININO' },
        { dado: 'IDADE', operador: 'MAIOR_IGUAL', valor: 18 },
      ],
      [{ dado: 'MODALIDADE', operador: 'ALGUM_DE', valor: ['AC', 'LB_PPI'] }],
    ];

    const editor = deClausulasDoWire(wire);

    expect(editor.map((c) => [c.clausula, c.valor])).toEqual([
      [1, '"FEMININO"'],
      [1, '18'],
      [2, '["AC","LB_PPI"]'],
    ]);
    expect(paraClausulasDoWire(editor)).toEqual(wire);
  });

  it('volta com as cláusulas na ordem e sem a que ficou vazia depois de uma remoção', () => {
    const condicoes: CondicaoEmClausula[] = [
      { clausula: 3, dado: 'SEXO', operador: 'IGUAL', valor: '"MASCULINO"' },
      { clausula: 1, dado: 'IDADE', operador: 'IGUAL', valor: '30' },
    ];

    expect(paraClausulasDoWire(condicoes)).toEqual([
      [{ dado: 'IDADE', operador: 'IGUAL', valor: 30 }],
      [{ dado: 'SEXO', operador: 'IGUAL', valor: 'MASCULINO' }],
    ]);
    expect(deClausulasDoWire(null)).toEqual([]);
  });
});

describe('EditorDeCondicoesComponent', () => {
  let fixture: ComponentFixture<HospedeiroDeTeste>;
  let raiz: HTMLElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [HospedeiroDeTeste] }).compileComponents();
    fixture = TestBed.createComponent(HospedeiroDeTeste);
    fixture.detectChanges();
    raiz = fixture.nativeElement as HTMLElement;
  });

  function botao(texto: string): HTMLButtonElement {
    const achado = Array.from(raiz.querySelectorAll('button')).find((item) =>
      (item.textContent ?? '').includes(texto),
    );
    expect(achado, `botão "${texto}"`).toBeDefined();
    return achado as HTMLButtonElement;
  }

  function escolher(seletor: string, valor: string): void {
    const campo = raiz.querySelector(seletor) as HTMLSelectElement;
    campo.value = valor;
    campo.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  describe('dado que aguarda a aprovação da proteção de dados', () => {
    const PENDENTES = dadosEscolhiveis(
      CATALOGO.map((dado) => (dado.codigo === 'PCD' ? { ...dado, protecaoAprovada: false } : dado)),
      new Map(),
      ['MODALIDADE'],
    );

    const opcao = (codigo: string): HTMLOptionElement =>
      raiz.querySelector(`#teste-0-dado option[value="${codigo}"]`) as HTMLOptionElement;

    it('aparece indisponível, com o motivo, mas segue selecionado onde a condição já o cita', () => {
      fixture.componentInstance.dados.set(PENDENTES);
      fixture.componentInstance.condicoes.set([condicao(1, 'SEXO')]);
      fixture.detectChanges();

      expect(opcao('PCD').disabled).toBe(true);
      expect(opcao('PCD').textContent).toContain('aguarda a aprovação da proteção de dados');

      fixture.componentInstance.condicoes.set([condicao(1, 'PCD')]);
      fixture.detectChanges();
      expect(opcao('PCD').disabled, 'o já citado continua escolhido e visível').toBe(false);
      expect(opcao('PCD').selected).toBe(true);
    });

    it('a condição nova não nasce citando o dado pendente', () => {
      // O dado pendente vem primeiro na lista: é ele que uma condição nova receberia sem o filtro.
      fixture.componentInstance.dados.set(
        [...PENDENTES].sort((a) => (a.codigo === 'PCD' ? -1 : 1)),
      );
      fixture.componentInstance.condicoes.set([condicao(1, 'SEXO')]);
      fixture.detectChanges();

      botao('Acrescentar condição').click();
      fixture.detectChanges();

      const novas = fixture.componentInstance.condicoes().map((item) => item.dado);
      expect(novas).toHaveLength(2);
      expect(novas).not.toContain('PCD');
    });
  });

  describe('condição gravada fora do alcance', () => {
    beforeEach(() => {
      const fora = { ...DADOS[0], soSeMantemOndeJaCitado: 'FORA_DO_ALCANCE' as const };
      fixture.componentInstance.dados.set([fora, DADOS[1]]);
      fixture.componentInstance.condicoes.set([condicao(1, 'SEXO', 'IGUAL', '"FEMININO"')]);
      fixture.detectChanges();
    });

    it('mantém a opção selecionada e permite editar o valor', () => {
      const opcao = raiz.querySelector<HTMLOptionElement>('#teste-0-dado option[value="SEXO"]');
      expect(opcao?.selected).toBe(true);
      expect(opcao?.disabled).toBe(false);
      expect(opcao?.textContent).toContain('fora do alcance');
      escolher('#teste-0-valor', 'MASCULINO');
      expect(fixture.componentInstance.condicoes()[0].valor).toBe('"MASCULINO"');
    });

    it('não oferece o dado para uma condição nova', () => {
      botao('Acrescentar condição').click();
      fixture.detectChanges();
      expect(fixture.componentInstance.condicoes()[1].dado).toBe('PCD');
    });
  });

  it('informa quando o domínio dinâmico está vazio', () => {
    const dado = { ...DADOS[0], soSeMantemOndeJaCitado: 'DOMINIO_DINAMICO_VAZIO' as const };
    fixture.componentInstance.dados.set([dado]);
    fixture.componentInstance.condicoes.set([condicao(1, 'SEXO')]);
    fixture.detectChanges();
    const opcao = raiz.querySelector('#teste-0-dado option[value="SEXO"]');
    expect(opcao?.textContent).toContain('sem valores disponíveis nesta fase');
    expect(opcao?.textContent).not.toContain('fora do alcance');
  });

  it('todo controle tem rótulo associado e os ids não se repetem', () => {
    botao('Acrescentar alternativa').click();
    fixture.detectChanges();

    const controles = Array.from(raiz.querySelectorAll('select, input[type="text"]'));
    expect(controles.length).toBeGreaterThan(0);

    for (const controle of controles) {
      if (controle.getAttribute('role') === 'combobox') continue;
      expect(controle.id).not.toBe('');
      expect(raiz.querySelector(`label[for="${controle.id}"]`), controle.id).not.toBeNull();
    }

    const ids = Array.from(raiz.querySelectorAll('[id]'), (elemento) => elemento.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('o conjunto é um fieldset com legenda, e as ações são botões nativos', () => {
    expect(raiz.querySelector('fieldset > legend')?.textContent).toContain('Condições do teste');
    for (const item of Array.from(raiz.querySelectorAll('button'))) {
      expect(item.type).toBe('button');
    }
  });

  it('escolher o valor devolve a lista inteira, com o valor no wire', () => {
    escolher('#teste-0-valor', 'true');

    expect(fixture.componentInstance.condicoes()).toEqual([condicao(1, 'PCD', 'IGUAL', 'true')]);
  });

  it('trocar o dado recomeça operador e valor, mantendo a cláusula', () => {
    escolher('#teste-0-valor', 'true');
    escolher('#teste-0-dado', 'SEXO');

    expect(fixture.componentInstance.condicoes()).toEqual([condicao(1, 'SEXO')]);
  });

  it('anuncia o que a condição alcança como status, ligado ao controle de valor', () => {
    escolher('#teste-0-valor', 'false');

    const nota = raiz.querySelector('#teste-0-alcance') as HTMLElement;
    expect(nota.getAttribute('role')).toBe('status');
    expect(nota.textContent).toContain('respondeu que não');
    expect(raiz.querySelector('#teste-0-valor')?.getAttribute('aria-describedby')).toBe(
      'teste-0-alcance',
    );
  });

  it('anuncia o erro como alert e marca o controle como inválido', () => {
    fixture.componentInstance.erros.set({ 0: 'está sem valor' });
    fixture.detectChanges();

    const erro = raiz.querySelector('#teste-0-erro') as HTMLElement;
    expect(erro.getAttribute('role')).toBe('alert');
    expect(erro.textContent).toContain('está sem valor');

    const valor = raiz.querySelector('#teste-0-valor') as HTMLElement;
    expect(valor.getAttribute('aria-invalid')).toBe('true');
    expect(valor.getAttribute('aria-describedby')).toContain('teste-0-erro');
  });

  it('nomeia cada alternativa quando há mais de uma', () => {
    expect(raiz.querySelector('[role="group"]')?.getAttribute('aria-label')).toBeNull();

    botao('Acrescentar alternativa').click();
    fixture.detectChanges();

    const rotulos = Array.from(raiz.querySelectorAll('[role="group"]'), (grupo) =>
      grupo.getAttribute('aria-label'),
    );
    expect(rotulos).toEqual(['Alternativa 1', 'Alternativa 2']);
  });

  it('remover a única condição deixa o texto de vazio', () => {
    botao('Remover condição').click();
    fixture.detectChanges();

    expect(fixture.componentInstance.condicoes()).toEqual([]);
    expect(raiz.textContent).toContain('Nenhuma condição declarada.');
  });

  it('oferece o valor pela descrição do cadastro, gravando o código', () => {
    const sexo = dadoEscolhivel({
      ...CATALOGO[0],
      valoresDominioDeclarados: [{ codigo: 'FEMININO', descricao: 'Feminino' }],
    }) as DadoEscolhivel;
    fixture.componentInstance.dados.set([sexo]);
    fixture.componentInstance.condicoes.set([condicao(1, 'SEXO')]);
    fixture.detectChanges();

    const opcoes = Array.from(
      raiz.querySelectorAll<HTMLOptionElement>('#teste-0-valor option'),
      (opcao) => [opcao.value, opcao.textContent?.trim()],
    );
    expect(opcoes).toEqual([
      ['', 'Escolha o valor'],
      ['FEMININO', 'Feminino'],
      ['MASCULINO', 'MASCULINO'],
      ['INTERSEXO', 'INTERSEXO'],
    ]);
  });

  it('sem catálogo, avisa e não deixa acrescentar', () => {
    fixture.componentInstance.dados.set([]);
    fixture.detectChanges();

    expect(raiz.textContent).toContain('catálogo de dados do candidato não foi carregado');
    expect(botao('Acrescentar alternativa').getAttribute('aria-disabled')).toBe('true');
    const anteriores = fixture.componentInstance.condicoes();
    botao('Acrescentar alternativa').click();
    expect(fixture.componentInstance.condicoes()).toEqual(anteriores);
  });
});
