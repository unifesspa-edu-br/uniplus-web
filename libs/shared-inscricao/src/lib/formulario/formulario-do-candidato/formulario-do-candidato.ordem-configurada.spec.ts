import type { FormularioDoCandidato } from './formulario-do-candidato.model';
import { CenarioDoFormularioDoCandidato } from './formulario-do-candidato.testing';
import {
  FORMULARIO_COM_GRUPO_DA_FAMILIA,
  apresentacaoDaPagina,
  campoApresentado,
  grupoDasRegras,
  itemDasRegras,
} from './formularios-de-exemplo.testing';
import {
  CAMINHO_DO_FATOR,
  CenarioDaRevisaoDoFator,
  MUNICIPIO_DO_FATOR,
  SOLICITA_O_FATOR,
  comOGrupo,
  formularioComOFator,
} from './fator-de-atenuacao.testing';

const PAGINA = 'Inscricao:DADOS';
const SO_COM_SIM = [[{ dado: 'APELIDO', operador: 'IGUAL', valor: 'sim' }]] as const;

function exibicao(condicional: boolean) {
  return condicional ? { exibicao: SO_COM_SIM.map((grupo) => [...grupo]) } : {};
}

/** Pergunta, grupo e pergunta, nessa ordem; as condicionais só aparecem com o apelido "sim". */
function formulario(condicionais: readonly string[] = []): FormularioDoCandidato {
  const perguntas = [
    campoApresentado('APELIDO', 'Apelido', 'TEXTO', { ordem: 0 }),
    campoApresentado('MOTIVO', 'Motivo', 'TEXTO', { ordem: 1 }),
    campoApresentado('OBSERVACAO', 'Observação', 'TEXTO', { ordem: 3 }),
    campoApresentado('EXTRA', 'Extra', 'TEXTO', { ordem: 4 }),
  ];
  const grupo = { ...FORMULARIO_COM_GRUPO_DA_FAMILIA.coleta.grupos[0], ordem: 2 };
  return {
    ...FORMULARIO_COM_GRUPO_DA_FAMILIA,
    paginas: [
      {
        codigo: 'DADOS',
        codigoNasRegras: PAGINA,
        ordem: 0,
        tipo: { codigo: 'SECAO' },
        apresentacao: apresentacaoDaPagina('Dados'),
      },
    ],
    coleta: { itens: perguntas, grupos: [grupo] },
    regras: {
      paginas: [
        {
          codigo: PAGINA,
          itens: perguntas.map(({ dadoCodigo }) =>
            itemDasRegras(dadoCodigo, {
              obrigatoriedade: { tipo: 'SEMPRE' },
              ...exibicao(condicionais.includes(dadoCodigo)),
            }),
          ),
          grupos: [
            grupoDasRegras('FAMILIA', [itemDasRegras('RENDA')], {
              regras: {
                obrigatoriedade: { tipo: 'SEMPRE' },
                ...exibicao(condicionais.includes('FAMILIA')),
              },
            }),
          ],
        },
      ],
    },
  };
}

/** O mesmo formulário com dois subitens, configurados na ordem contrária à das regras. */
function comProfissaoAntesDaRenda(base: FormularioDoCandidato): FormularioDoCandidato {
  const [grupo] = base.coleta.grupos;
  const subitens = [
    campoApresentado('RENDA', 'Renda', 'NUMERO', { ordem: 1 }),
    campoApresentado('PROFISSAO', 'Profissão', 'TEXTO'),
  ];
  const [pagina] = base.regras.paginas ?? [];
  const [regra] = pagina.grupos ?? [];
  const regras = { ...regra, subitens: [itemDasRegras('RENDA'), itemDasRegras('PROFISSAO')] };
  return {
    ...base,
    coleta: { ...base.coleta, grupos: [{ ...grupo, subitens }] },
    regras: { paginas: [{ ...pagina, grupos: [regras] }] },
  };
}

/** O rascunho com as duas últimas perguntas, facultativas, ainda sem seção. */
function comAsUltimasSemSecao(base: FormularioDoCandidato): FormularioDoCandidato {
  const [secao] = base.regras.paginas ?? [];
  const semSecao = {
    codigo: 'Inscricao',
    itens: [itemDasRegras('OBSERVACAO'), itemDasRegras('EXTRA')],
  };
  const naSecao = { ...secao, itens: (secao.itens ?? []).slice(0, 2) };
  return { ...base, regras: { paginas: [naSecao, semSecao] } };
}

/** Uma pessoa já acrescentada ao grupo, para o subitem dela aparecer. */
const COM_UMA_PESSOA = {
  inicial: {
    respostas: {},
    grupos: { FAMILIA: [{ id: 'a', respostas: {} }] },
    paginasConcluidas: [],
    pressupostos: {},
    envio: {},
  },
};

/** Os códigos das perguntas e dos grupos na ordem em que estão na tela, sem os subitens. */
function naTela(tela: HTMLElement): string[] {
  return [...tela.querySelectorAll<HTMLElement>('[data-campo]')]
    .map((elemento) => elemento.dataset['campo'] as string)
    .filter((codigo) => !codigo.includes('.'));
}

function entrada(tela: HTMLElement, codigo: string): HTMLInputElement | null {
  return tela.querySelector<HTMLInputElement>(`[data-campo="${codigo}"] input`);
}

/** Põe a tela no documento, para o foco valer, e o leva ao subitem da pessoa do grupo. */
function focarRenda(tela: HTMLElement): HTMLInputElement {
  document.body.appendChild(tela);
  const renda = tela.querySelector('[data-campo$=".RENDA"] input') as HTMLInputElement;
  renda.focus();
  return renda;
}

describe('Ordem configurada de perguntas e grupos', () => {
  let cenario: CenarioDoFormularioDoCandidato;
  beforeEach(() => (cenario = CenarioDoFormularioDoCandidato.preparar()));

  it('mostra a pergunta, o grupo e a pergunta na ordem configurada', () => {
    const tela = cenario.montar(formulario(), COM_UMA_PESSOA);

    expect(naTela(tela)).toEqual(['APELIDO', 'MOTIVO', 'FAMILIA', 'OBSERVACAO', 'EXTRA']);
  });

  it('mostra em "Outros dados" a pergunta que o rascunho ainda não pôs numa seção', () => {
    const tela = cenario.montar(comAsUltimasSemSecao(formulario()), COM_UMA_PESSOA);
    const [titulo, semSecao] = [tela.querySelector('h3')?.textContent, naTela(tela)];

    cenario.clicar(cenario.botao('Avançar para'));

    expect(titulo).toContain('Outros dados');
    expect(semSecao).toEqual(['OBSERVACAO', 'EXTRA']);
    expect(naTela(tela)).toEqual(['APELIDO', 'MOTIVO', 'FAMILIA']);
  });

  it('lista o que falta responder na ordem da tela', () => {
    cenario.montar(formulario(), COM_UMA_PESSOA);

    const [secao] = cenario.fixture.componentInstance.pendenciasPorSecao();

    expect(secao.itens.map((item) => item.campo.split('.').at(-1))).toEqual([
      'APELIDO',
      'MOTIVO',
      'RENDA',
      'OBSERVACAO',
      'EXTRA',
    ]);
  });

  it('anuncia o que aparece na ordem da tela', () => {
    const tela = cenario.montar(formulario(['FAMILIA', 'OBSERVACAO']), COM_UMA_PESSOA);
    expect(naTela(tela)).toEqual(['APELIDO', 'MOTIVO', 'EXTRA']);

    cenario.digitar(entrada(tela, 'APELIDO') as HTMLInputElement, 'sim');

    expect(tela.textContent).toContain('Apareceu: Renda, Observação');
    expect(naTela(tela)).toEqual(['APELIDO', 'MOTIVO', 'FAMILIA', 'OBSERVACAO', 'EXTRA']);
  });

  it('anuncia os subitens na ordem do grupo, não na das regras', () => {
    const tela = cenario.montar(comProfissaoAntesDaRenda(formulario(['FAMILIA'])), COM_UMA_PESSOA);

    cenario.digitar(entrada(tela, 'APELIDO') as HTMLInputElement, 'sim');

    expect(tela.textContent).toContain('Apareceu: Profissão, Renda');
  });

  it.each(['MOTIVO', 'EXTRA'])(
    'mantém o foco dentro do grupo quando %s aparece e some',
    (condicional) => {
      const tela = cenario.montar(formulario([condicional]), COM_UMA_PESSOA);
      const renda = focarRenda(tela);

      cenario.digitar(entrada(tela, 'APELIDO') as HTMLInputElement, 'sim');
      expect([entrada(tela, condicional) !== null, document.activeElement]).toEqual([true, renda]);
      cenario.digitar(entrada(tela, 'APELIDO') as HTMLInputElement, 'não');

      expect([entrada(tela, condicional), document.activeElement]).toEqual([null, renda]);
      tela.remove();
    },
  );
});

/** Perguntas espaçadas de dez em dez, com o grupo das pessoas entre a primeira e a segunda. */
function fatorComOGrupoEntreAsPerguntas() {
  const base = comOGrupo(formularioComOFator());
  const itens = base.coleta.itens.map((item) => ({ ...item, ordem: item.ordem * 10 }));
  const grupos = base.coleta.grupos.map((grupo) => ({ ...grupo, ordem: 5 }));
  return { ...base, coleta: { itens, grupos } };
}

const COM_O_FATOR_PEDIDO = {
  dependenciasDoFator: {
    dados: [CAMINHO_DO_FATOR, MUNICIPIO_DO_FATOR, SOLICITA_O_FATOR, 'FAMILIA.RENDA'],
    grupos: ['FAMILIA'],
  },
  respostas: {
    [SOLICITA_O_FATOR]: true,
    [CAMINHO_DO_FATOR]: 'RESIDENCIA',
    [MUNICIPIO_DO_FATOR]: '2105302',
  },
  grupos: { FAMILIA: [{ id: 'a', respostas: { RENDA: 800 } }] },
};

describe('Ordem configurada no resumo do Fator de Atenuação', () => {
  let cenario: CenarioDaRevisaoDoFator;
  beforeEach(() => (cenario = CenarioDaRevisaoDoFator.preparar()));
  afterEach(() => cenario.encerrar());

  it('intercala as ocorrências do grupo entre as perguntas', () => {
    cenario.abrirNaRevisao(fatorComOGrupoEntreAsPerguntas(), COM_O_FATOR_PEDIDO);

    const rotulos = [...(cenario.resumo()?.querySelectorAll('dt') ?? [])].map((dt) =>
      dt.textContent?.trim(),
    );

    expect(rotulos).toEqual([
      'Deseja solicitar o Fator?',
      'Integrante da família (Integrante 1): Renda',
      'Por qual vínculo com a área você solicita o Fator?',
      'Em qual município você residiu?',
    ]);
  });
});
