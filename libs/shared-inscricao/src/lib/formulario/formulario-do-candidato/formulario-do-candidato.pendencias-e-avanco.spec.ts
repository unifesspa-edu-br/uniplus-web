import { CenarioDoFormularioDoCandidato } from './formulario-do-candidato.testing';
import {
  CODIGO_DA_SECAO_DE_DADOS,
  FORMULARIO_COM_TERMO_DE_VERACIDADE,
  FORMULARIO_COM_TERMOS_OBRIGATORIOS_E_OPCIONAL,
  FORMULARIO_DE_DUAS_SECOES,
  FORMULARIO_DE_ENDERECO_COM_ALDEIA,
  apresentacaoDaPagina,
  campoApresentado,
  itemDasRegras,
} from './formularios-de-exemplo.testing';

describe('FormularioDoCandidatoComponent', () => {
  let cenario: CenarioDoFormularioDoCandidato;

  beforeEach(() => {
    cenario = CenarioDoFormularioDoCandidato.preparar();
  });

  it('concluir a seção mostra a pendência do obrigatório sem resposta ao lado dele', () => {
    const tela = cenario.montar(FORMULARIO_DE_ENDERECO_COM_ALDEIA);
    expect(tela.textContent).not.toContain('Responda este campo.');

    cenario.clicar(cenario.botao('Concluir a seção'));

    expect(tela.querySelector('.field__error')?.textContent).toContain('Responda este campo.');
    expect(cenario.simulacoes.at(-1)?.paginasConcluidas).toEqual([CODIGO_DA_SECAO_DE_DADOS]);
  });

  it('concluir de novo uma seção já concluída não muda a simulação', () => {
    cenario.montar(FORMULARIO_DE_ENDERECO_COM_ALDEIA);
    cenario.clicar(cenario.botao('Concluir a seção'));
    const quantas = cenario.simulacoes.length;

    cenario.clicar(cenario.botao('Concluir a seção'));

    expect(cenario.simulacoes).toHaveLength(quantas);
  });

  it('o termo obrigatório não aceito mostra a pendência ao concluir a revisão', () => {
    const tela = cenario.montar(FORMULARIO_COM_TERMO_DE_VERACIDADE);
    expect(tela.querySelector('.formulario-candidato__termo ui-alert')).toBeNull();

    cenario.clicar(cenario.botao('Concluir a seção'));
    const alerta = tela.querySelector('.formulario-candidato__termo ui-alert');
    const caixa = tela.querySelector('.formulario-candidato__termo input');
    expect(alerta?.textContent).toContain('Aceite o termo para concluir.');
    expect(alerta?.querySelector('.alert--danger')).not.toBeNull();
    expect(caixa?.getAttribute('aria-invalid')).toBe('true');
    expect(alerta?.querySelector('[id]')?.id).toBe(caixa?.getAttribute('aria-describedby'));

    cenario.clicar(tela.querySelector('.formulario-candidato__termo input') as HTMLInputElement);
    expect(tela.textContent).not.toContain('Aceite o termo para concluir.');
    expect(
      tela.querySelector('.formulario-candidato__termo input')?.hasAttribute('aria-invalid'),
    ).toBe(false);
  });

  it('só os cards dos termos obrigatórios sem aceite ficam destacados, e cada um sai ao ser aceito', () => {
    const tela = cenario.montar(FORMULARIO_COM_TERMOS_OBRIGATORIOS_E_OPCIONAL);
    const cards = Array.from(tela.querySelectorAll('.formulario-candidato__termo'));
    const destacados = (): (string | null)[] =>
      cards
        .filter((card) => card.classList.contains('formulario-candidato__termo--pendente'))
        .map((card) => card.getAttribute('data-campo'));
    const caixaDe = (indice: number): HTMLInputElement =>
      cards[indice].querySelector('input') as HTMLInputElement;
    expect(destacados()).toEqual([]);

    cenario.clicar(cenario.botao('Concluir a seção'));
    expect(destacados()).toEqual(['Inscricao:VERACIDADE', 'Inscricao:LGPD']);
    const descricao = caixaDe(0).getAttribute('aria-describedby') ?? '';
    expect(caixaDe(0).getAttribute('aria-invalid')).toBe('true');
    expect(tela.querySelector(`[id="${descricao}"]`)?.textContent).toContain(
      'Aceite o termo para concluir.',
    );
    expect(caixaDe(2).hasAttribute('aria-invalid')).toBe(false);

    cenario.clicar(caixaDe(0));
    expect(destacados()).toEqual(['Inscricao:LGPD']);
    expect(caixaDe(0).hasAttribute('aria-invalid')).toBe(false);

    cenario.clicar(caixaDe(1));
    expect(destacados()).toEqual([]);
  });

  it('o termo aceito na retomada volta marcado, e desmarcá-lo emite a lista sem ele', () => {
    const aceites: (readonly string[])[] = [];
    const tela = cenario.montar(FORMULARIO_COM_TERMO_DE_VERACIDADE, {
      termosAceitosIniciais: ['VERACIDADE'],
    });
    cenario.fixture.componentInstance.termosAceitosChange.subscribe((a) => aceites.push(a));
    const termo = tela.querySelector('.formulario-candidato__termo input') as HTMLInputElement;
    expect(termo.checked).toBe(true);

    cenario.clicar(termo);

    expect(aceites.at(-1)).toEqual([]);
  });

  it('escolher a seção em que já está leva o foco ao título na hora, e a renderização seguinte não o tira do campo', () => {
    const tela = cenario.montar(FORMULARIO_DE_DUAS_SECOES);
    const titulo = tela.querySelector('h3') as HTMLElement;
    const input = tela.querySelector('input') as HTMLInputElement;

    // Sem renderizar no clique, como quando a detecção de mudanças agrupa os eventos do quadro.
    cenario.botao('1').click();
    expect(document.activeElement).toBe(titulo);

    input.focus();
    cenario.fixture.detectChanges();

    expect(document.activeElement).toBe(input);
  });

  it('ao avançar leva o foco ao título da seção seguinte', async () => {
    const tela = cenario.montar(FORMULARIO_DE_DUAS_SECOES);
    cenario.clicar(cenario.botao('Avançar para'));
    await cenario.fixture.whenStable();
    expect(document.activeElement).toBe(tela.querySelector('h3'));
  });

  it('a última seção conclui por padrão; quem hospeda a ação final tira o botão dela', () => {
    cenario.montar(FORMULARIO_DE_DUAS_SECOES);
    cenario.clicar(cenario.botao('Avançar para'));
    expect(cenario.botao('Concluir a seção')).toBeDefined();

    cenario.montar(FORMULARIO_DE_DUAS_SECOES, { concluirNaUltimaSecao: false });
    expect(cenario.botao('Avançar para')).toBeDefined();
    cenario.clicar(cenario.botao('Avançar para'));
    expect(cenario.botao('Concluir a seção')).toBeUndefined();
    expect(cenario.botao('Voltar para')).toBeDefined();
  });

  describe('com a seção válida exigida para avançar', () => {
    const emailPreenchido = (tela: HTMLElement): void =>
      cenario.digitar(
        tela.querySelector('input[type="text"], input:not([type])') as HTMLInputElement,
        'a@b.br',
      );

    it('não avança com pergunta obrigatória pendente: fica na seção, com o foco na pergunta', () => {
      const tela = cenario.montar(FORMULARIO_DE_DUAS_SECOES, { exigirSecaoValida: true });

      cenario.clicar(cenario.botao('Avançar para'));

      expect(cenario.botao('1').getAttribute('aria-current')).toBe('step');
      expect(document.activeElement?.tagName).toBe('INPUT');
      expect(tela.textContent).toContain('Há 1 item a corrigir na seção Contato.');
    });

    it('na última seção, concluir também barra com pergunta obrigatória pendente', () => {
      const tela = cenario.montar(
        {
          ...FORMULARIO_DE_DUAS_SECOES,
          paginas: [FORMULARIO_DE_DUAS_SECOES.paginas[0]],
          regras: { paginas: FORMULARIO_DE_DUAS_SECOES.regras.paginas?.slice(0, 1) },
        },
        { exigirSecaoValida: true },
      );

      cenario.clicar(cenario.botao('Concluir a seção'));

      expect(tela.textContent).toContain('Há 1 item a corrigir na seção Contato.');
    });

    it('avança quando a seção está respondida', () => {
      const tela = cenario.montar(FORMULARIO_DE_DUAS_SECOES, { exigirSecaoValida: true });
      emailPreenchido(tela);

      cenario.clicar(cenario.botao('Avançar para'));

      expect(cenario.botao('2').getAttribute('aria-current')).toBe('step');
    });

    it('o indicador de passos não pula uma seção pendente, mas volta sempre', () => {
      const tela = cenario.montar(FORMULARIO_DE_DUAS_SECOES, { exigirSecaoValida: true });

      cenario.clicar(cenario.botao('2'));
      expect(cenario.botao('1').getAttribute('aria-current')).toBe('step');

      emailPreenchido(tela);
      cenario.clicar(cenario.botao('2'));
      expect(cenario.botao('2').getAttribute('aria-current')).toBe('step');

      cenario.clicar(cenario.botao('Voltar para'));
      expect(cenario.botao('1').getAttribute('aria-current')).toBe('step');
    });

    it('sem a exigência — a simulação do administrador — avança com pendência', () => {
      cenario.montar(FORMULARIO_DE_DUAS_SECOES);

      cenario.clicar(cenario.botao('Avançar para'));

      expect(cenario.botao('2').getAttribute('aria-current')).toBe('step');
    });

    it('lista as pendências por seção sem dar nenhuma como concluída', () => {
      cenario.montar(FORMULARIO_DE_DUAS_SECOES);

      expect(cenario.fixture.componentInstance.pendenciasPorSecao()).toEqual([
        {
          chave: expect.any(String),
          titulo: 'Contato',
          itens: [expect.objectContaining({ rotulo: expect.any(String) })],
        },
        {
          chave: expect.any(String),
          titulo: 'Nome',
          itens: [expect.objectContaining({ rotulo: expect.any(String) })],
        },
      ]);
    });
  });

  it('a seção concluída com pendência aparece com o estado de erro, e não como concluída', () => {
    cenario.montar(FORMULARIO_DE_DUAS_SECOES);

    cenario.clicar(cenario.botao('Avançar para'));

    expect(cenario.itemDoPasso('1').classList).toContain('is-error');
    expect(cenario.itemDoPasso('1').classList).not.toContain('is-done');
  });

  it('concluir a seção esconde o destino: o avanço para na seção que ficou no lugar dele', () => {
    const tela = cenario.montar(
      {
        ...FORMULARIO_DE_DUAS_SECOES,
        paginas: [
          {
            codigo: 'A',
            codigoNasRegras: 'Inscricao:A',
            ordem: 0,
            tipo: { codigo: 'SECAO' },
            apresentacao: apresentacaoDaPagina('Seção A'),
          },
          {
            codigo: 'B',
            codigoNasRegras: 'Inscricao:B',
            ordem: 1,
            tipo: { codigo: 'SECAO' },
            apresentacao: apresentacaoDaPagina('Seção B'),
          },
          {
            codigo: 'C',
            codigoNasRegras: 'Inscricao:C',
            ordem: 2,
            tipo: { codigo: 'SECAO' },
            apresentacao: apresentacaoDaPagina('Seção C'),
          },
          {
            codigo: 'D',
            codigoNasRegras: 'Inscricao:D',
            ordem: 3,
            tipo: { codigo: 'SECAO' },
            apresentacao: apresentacaoDaPagina('Seção D'),
          },
        ],
        coleta: {
          itens: [
            campoApresentado('TEM_BOLSA', 'Tem bolsa', 'TEXTO'),
            campoApresentado('APELIDO', 'Apelido', 'TEXTO', { ordem: 1 }),
            campoApresentado('EMAIL', 'E-mail', 'TEXTO', { ordem: 2 }),
          ],
          grupos: [],
        },
        regras: {
          paginas: [
            {
              codigo: 'Inscricao:A',
              itens: [itemDasRegras('TEM_BOLSA', { obrigatoriedade: { tipo: 'NUNCA' } })],
            },
            {
              codigo: 'Inscricao:B',
              exibicao: [[{ dado: 'BOLSISTA', operador: 'DIFERENTE', valor: false }]],
            },
            {
              codigo: 'Inscricao:C',
              itens: [itemDasRegras('APELIDO', { obrigatoriedade: { tipo: 'NUNCA' } })],
            },
            { codigo: 'Inscricao:D', itens: [itemDasRegras('EMAIL')] },
          ],
          derivacoes: [
            {
              dadoCodigo: 'BOLSISTA',
              booleano: true,
              regras: [{ quando: [[{ dado: 'TEM_BOLSA', operador: 'IGUAL', valor: 'SIM' }]] }],
            },
          ],
        },
      },
      { exigirSecaoValida: true },
    );
    expect(tela.textContent).toContain('Seção B');

    cenario.clicar(cenario.botao('Avançar para'));

    expect(tela.textContent).not.toContain('Seção B');
    expect(tela.querySelector('h3')?.textContent).toContain('Seção C');
  });

  function montarFormularioComBolsaOpcional(): HTMLElement {
    return cenario.montar(
      {
        ...FORMULARIO_DE_DUAS_SECOES,
        coleta: {
          itens: [
            campoApresentado('TEM_BOLSA', 'Tem bolsa', 'TEXTO'),
            campoApresentado('JUSTIFICATIVA', 'Justificativa', 'TEXTO', { ordem: 1 }),
          ],
          grupos: [],
        },
        regras: {
          paginas: [
            {
              codigo: 'Inscricao:CONTATO',
              itens: [
                itemDasRegras('TEM_BOLSA', { obrigatoriedade: { tipo: 'NUNCA' } }),
                itemDasRegras('JUSTIFICATIVA', {
                  exibicao: [[{ dado: 'BOLSISTA', operador: 'IGUAL', valor: false }]],
                }),
              ],
            },
            { codigo: 'Inscricao:NOME', itens: [] },
          ],
          derivacoes: [
            {
              dadoCodigo: 'BOLSISTA',
              booleano: true,
              regras: [{ quando: [[{ dado: 'TEM_BOLSA', operador: 'IGUAL', valor: 'SIM' }]] }],
            },
          ],
        },
      },
      { exigirSecaoValida: true },
    );
  }

  it('revela e foca a pendência escolhida ainda oculta', async () => {
    const tela = montarFormularioComBolsaOpcional();
    const componente = cenario.fixture.componentInstance;
    const secao = componente.pendenciasPorSecao()[0];
    expect(tela.textContent).not.toContain('Justificativa');
    componente.conferencia.irAPendencia(secao.chave, secao.itens[0]);
    cenario.fixture.detectChanges();
    await cenario.fixture.whenStable();
    expect(document.activeElement).toBe(tela.querySelector('[data-campo="JUSTIFICATIVA"] input'));
  });

  it('ao avançar, revela a pendência do opcional em branco e foca o campo', async () => {
    const tela = montarFormularioComBolsaOpcional();
    expect(tela.textContent).not.toContain('Justificativa');
    // O motivo do envio já conta o obrigatório que concluir vai mostrar, antes do clique.
    expect(
      cenario.fixture.componentInstance.pendenciasPorSecao().map((s) => s.itens.length),
    ).toEqual([1]);
    cenario.clicar(cenario.botao('Avançar para'));
    cenario.fixture.detectChanges();
    await cenario.fixture.whenStable();
    expect(document.activeElement).toBe(tela.querySelector('[data-campo="JUSTIFICATIVA"] input'));
    expect(cenario.itemDoPasso('1').classList).toContain('is-error');
    expect(cenario.itemDoPasso('1').classList).not.toContain('is-done');
  });
});
