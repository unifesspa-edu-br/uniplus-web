import { gerarCpfFicticio } from '@uniplus/shared-testing';
import { CenarioDoFormularioDoCandidato } from './formulario-do-candidato.testing';
import {
  CODIGO_DA_SECAO_DE_DADOS,
  FORMULARIO_DE_ENDERECO_COM_ALDEIA,
  campoApresentado,
  grupoDasRegras,
  itemDasRegras,
} from './formularios-de-exemplo.testing';

const MASCARA = '***.999.999-**';
const FORMULARIO = {
  ...FORMULARIO_DE_ENDERECO_COM_ALDEIA,
  coleta: {
    itens: [campoApresentado('DOCUMENTO', 'Documento', 'TEXTO', { formato: 'CPF' })],
    grupos: [
      {
        codigo: 'FAMILIA',
        ordem: 0,
        rotulo: 'Integrante',
        ocorrencias: { minimo: 1, maximo: 2, incluiCandidato: false },
        subitens: [
          campoApresentado('CPF_MEMBRO', 'CPF do integrante', 'TEXTO', { formato: 'CPF' }),
        ],
      },
    ],
  },
  regras: {
    paginas: [
      {
        codigo: CODIGO_DA_SECAO_DE_DADOS,
        itens: [itemDasRegras('DOCUMENTO', { formato: 'CPF' })],
        grupos: [grupoDasRegras('FAMILIA', [itemDasRegras('CPF_MEMBRO', { formato: 'CPF' })])],
      },
    ],
  },
};

describe('CPF gravado no formulário', () => {
  it('mascara o CPF válido digitado sem mudar a resposta', () => {
    const cenario = CenarioDoFormularioDoCandidato.preparar();
    const tela = cenario.montar(FORMULARIO);
    const campo = tela.querySelector('[data-campo="DOCUMENTO"] input') as HTMLInputElement;
    const cpf = gerarCpfFicticio();
    cenario.digitar(campo, cpf);
    cenario.fixture.detectChanges();
    campo.dispatchEvent(new Event('blur'));
    cenario.fixture.detectChanges();
    expect(campo.value).toBe(`***.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-**`);
    expect(cenario.simulacoes.at(-1)?.respostas?.['DOCUMENTO']).toBe(cpf);
  });

  it('aceita e conserva as máscaras no campo e no grupo', () => {
    const cenario = CenarioDoFormularioDoCandidato.preparar();
    const inicial = {
      respostas: { DOCUMENTO: MASCARA },
      grupos: { FAMILIA: [{ id: 'membro', respostas: { CPF_MEMBRO: MASCARA } }] },
    };
    const tela = cenario.montar(FORMULARIO, { inicial });
    expect(tela.querySelectorAll('.field__error')).toHaveLength(0);
    expect(cenario.simulacoes.at(-1)?.respostas?.['DOCUMENTO']).toBe(MASCARA);
    verificarPrimeiroMembro(cenario);
    const documento = tela.querySelector('[data-campo="DOCUMENTO"] input') as HTMLInputElement;
    cenario.digitar(documento, '123');
    expect(documento.getAttribute('aria-invalid')).toBe('true');
  });
});

describe('descrições acessíveis do CPF', () => {
  for (const fixa of [false, true]) {
    it(`referencia apenas orientações presentes: fixa ${fixa}`, () => {
      const cenario = CenarioDoFormularioDoCandidato.preparar();
      const entradas = fixa
        ? { respostasFixas: { DOCUMENTO: { valor: null, exibicao: MASCARA } } }
        : {};
      const tela = cenario.montar(FORMULARIO, entradas);
      const entrada = entradaDeCpf(tela, false);
      const ids = (entrada.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean);
      expect(ids.every((id) => tela.querySelector(`[id="${id}"]`))).toBe(true);
      expect(ids.some((id) => id.endsWith('-cpf-orientacao'))).toBe(!fixa);
    });
  }

  it('gera CPF distinto das pessoas reservadas conhecidas', () => {
    const reservados = ['69959836371', '33257350376', '16328793014', '33434225927'];
    expect(reservados.includes(gerarCpfFicticio())).toBe(false);
  });
});

describe('confirmação de CPF', () => {
  const campo = campoApresentado('DOCUMENTO', 'Documento', 'TEXTO', { formato: 'CPF' });
  const formulario = {
    ...FORMULARIO,
    coleta: {
      itens: [{ ...campo, apresentacao: { ...campo.apresentacao, pedirConfirmacao: true } }],
      grupos: [],
    },
    regras: {
      paginas: [
        {
          codigo: CODIGO_DA_SECAO_DE_DADOS,
          itens: [itemDasRegras('DOCUMENTO', { formato: 'CPF' })],
          grupos: [],
        },
      ],
    },
  };

  it('conclui sem confirmação para o CPF gravado e exige confirmação para outro', () => {
    const cenario = CenarioDoFormularioDoCandidato.preparar();
    const tela = cenario.montar(formulario, { inicial: { respostas: { DOCUMENTO: MASCARA } } });
    expect(tela.querySelector('input[id$="-confirmacao"]')).toBeNull();
    const cpf = gerarCpfFicticio();
    cenario.digitar(entradaDeCpf(tela, false), cpf);
    expect(cenario.fixture.componentInstance.conferencia.concluirTodasENavegar()).toBe(1);
    cenario.digitar(tela.querySelector('input[id$="-confirmacao"]') as HTMLInputElement, cpf);
    expect(cenario.fixture.componentInstance.conferencia.concluirTodasENavegar()).toBe(0);
    cenario.digitar(entradaDeCpf(tela, false), MASCARA);
    expect(tela.querySelector('input[id$="-confirmacao"]')).toBeNull();
    expect(cenario.simulacoes.at(-1)?.respostas?.['DOCUMENTO']).toBe(MASCARA);
    cenario.digitar(entradaDeCpf(tela, false), cpf);
    expect(cenario.fixture.componentInstance.conferencia.concluirTodasENavegar()).toBe(1);
  });

  it('mascara a confirmação e compara o valor digitado', () => {
    const cenario = CenarioDoFormularioDoCandidato.preparar();
    const tela = cenario.montar(formulario);
    const cpf = gerarCpfFicticio();
    cenario.digitar(tela.querySelector('[data-campo="DOCUMENTO"] input') as HTMLInputElement, cpf);
    const confirmacao = tela.querySelector('input[id$="-confirmacao"]') as HTMLInputElement;
    cenario.digitar(confirmacao, cpf);
    confirmacao.dispatchEvent(new Event('blur'));
    cenario.fixture.detectChanges();
    expect(confirmacao.value).toBe(`***.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-**`);
    expect(cenario.fixture.componentInstance.conferencia.concluirTodasENavegar()).toBe(0);
    cenario.digitar(confirmacao, '123');
    expect(confirmacao.getAttribute('aria-describedby')).toContain(`${confirmacao.id}-erro`);
    expect(cenario.fixture.componentInstance.conferencia.concluirTodasENavegar()).toBe(1);
  });

  for (const confirmacao of [false, true]) {
    it(`protege CPF inválido e preserva a edição em foco: confirmação ${confirmacao}`, () => {
      const cenario = CenarioDoFormularioDoCandidato.preparar();
      const tela = cenario.montar(formulario);
      if (confirmacao) cenario.digitar(entradaDeCpf(tela, false), gerarCpfFicticio());
      const entrada = entradaDeCpf(tela, confirmacao);
      const cpf = gerarCpfFicticio().slice(0, 9) + '99';
      cenario.digitar(entrada, cpf);
      verificarErroSemCpf(tela, entrada, cpf);
      expect(entrada.value).toBe(`***.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-**`);
      entrada.dispatchEvent(new FocusEvent('focus'));
      cenario.fixture.detectChanges();
      expect(entrada.value).toBe(cpf);
      cenario.digitar(entrada, cpf.slice(0, 10));
      expect(entrada.value).toBe(cpf.slice(0, 10));
    });

    it(`seleciona a máscara e orienta a troca: confirmação ${confirmacao}`, () => {
      const cenario = CenarioDoFormularioDoCandidato.preparar();
      const tela = cenario.montar(formulario, { inicial: { respostas: { DOCUMENTO: MASCARA } } });
      if (confirmacao) cenario.digitar(entradaDeCpf(tela, false), gerarCpfFicticio());
      const entrada = entradaDeCpf(tela, confirmacao);
      if (confirmacao) cenario.digitar(entrada, MASCARA);
      entrada.dispatchEvent(new FocusEvent('focus'));
      expect([entrada.selectionStart, entrada.selectionEnd]).toEqual([0, MASCARA.length]);
      verificarOrientacao(tela, entrada);
      entrada.dispatchEvent(new InputEvent('beforeinput', { inputType: 'insertText', data: '1' }));
      entrada.setRangeText('1', entrada.selectionStart ?? 0, entrada.selectionEnd ?? 0, 'end');
      entrada.dispatchEvent(new Event('input'));
      cenario.fixture.detectChanges();
      expect(entrada.value).toBe('1');
    });
  }

  it('usa a última gravação sem descartar a edição e recusa a máscara antiga', () => {
    const cenario = CenarioDoFormularioDoCandidato.preparar();
    const tela = cenario.montar(FORMULARIO, { inicial: { respostas: { DOCUMENTO: MASCARA } } });
    const entrada = tela.querySelector('[data-campo="DOCUMENTO"] input') as HTMLInputElement;
    const cpf = gerarCpfFicticio();
    definirCpfGravado(cenario, MASCARA);
    cenario.digitar(entrada, cpf);
    const novaMascara = `***.${cpf.slice(3, 6)}.${cpf.slice(6, 9)}-**`;
    definirCpfGravado(cenario, novaMascara);
    expect(cenario.simulacoes.at(-1)?.respostas?.['DOCUMENTO']).toBe(cpf);
    cenario.digitar(entrada, MASCARA);
    expect(entrada.getAttribute('aria-invalid')).toBe('true');
  });
});

describe('ocorrências de CPF', () => {
  it('conserva máscaras por ID ao remover e incluir integrantes', () => {
    const cenario = CenarioDoFormularioDoCandidato.preparar();
    const membros = membrosGravados();
    const tela = cenario.montar(FORMULARIO, { inicial: { grupos: { FAMILIA: membros } } });
    cenario.clicar(cenario.botao('Remover Integrante 1'));
    cenario.clicar(cenario.botao('Acrescentar a integrante'));
    const grupo = cenario.simulacoes.at(-1)?.grupos?.['FAMILIA'] ?? [];
    expect(grupo[0]).toEqual(membros[1]);
    expect(grupo[1].id).not.toBe(membros[0].id);
    const campo = campoDoMembro(tela, grupo[1].id);
    cenario.digitar(campo, membros[0].respostas.CPF_MEMBRO);
    expect(campo.getAttribute('aria-invalid')).toBe('true');
    verificarRespostaDoMembro(cenario, membros[0].respostas.CPF_MEMBRO);
  });
});

function definirCpfGravado(cenario: CenarioDoFormularioDoCandidato, cpf: string): void {
  cenario.fixture.componentRef.setInput('respostasGravadas', { respostas: { DOCUMENTO: cpf } });
  cenario.fixture.detectChanges();
}

function verificarRespostaDoMembro(cenario: CenarioDoFormularioDoCandidato, cpf: string): void {
  expect(cenario.simulacoes.at(-1)?.grupos?.['FAMILIA']?.[1].respostas?.['CPF_MEMBRO']).toBe(cpf);
}

function verificarPrimeiroMembro(cenario: CenarioDoFormularioDoCandidato): void {
  expect(cenario.simulacoes.at(-1)?.grupos?.['FAMILIA']?.[0].respostas?.['CPF_MEMBRO']).toBe(
    MASCARA,
  );
}

function membrosGravados() {
  return [
    { id: 'primeiro', respostas: { CPF_MEMBRO: '***.111.222-**' } },
    { id: 'segundo', respostas: { CPF_MEMBRO: '***.333.444-**' } },
  ];
}

function campoDoMembro(tela: HTMLElement, id: string): HTMLInputElement {
  return tela.querySelector(`[data-campo="FAMILIA.${id}.CPF_MEMBRO"] input`) as HTMLInputElement;
}

function entradaDeCpf(tela: HTMLElement, confirmacao: boolean): HTMLInputElement {
  const seletor = confirmacao ? 'input[id$="-confirmacao"]' : '[data-campo="DOCUMENTO"] input';
  return tela.querySelector(seletor) as HTMLInputElement;
}

function verificarOrientacao(tela: HTMLElement, entrada: HTMLInputElement): void {
  const id = entrada.getAttribute('aria-describedby')?.split(' ')[0];
  expect(tela.querySelector(`#${id}`)?.textContent).toContain('digite o número completo');
}

function verificarErroSemCpf(tela: HTMLElement, entrada: HTMLInputElement, cpf: string): void {
  expect(entrada.getAttribute('aria-invalid')).toBe('true');
  expect(tela.textContent).not.toContain(cpf);
}
