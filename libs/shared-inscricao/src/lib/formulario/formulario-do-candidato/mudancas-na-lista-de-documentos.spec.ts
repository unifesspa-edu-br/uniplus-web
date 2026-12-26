import { type MontagemDasRegras, mudancasNaLista } from './mudancas-na-lista-de-documentos';
import { type Ocorrencias, regrasDeDocumentos } from './regras-de-documentos';
import type { DocumentoAvaliado, GrupoDoDocumento } from './documentos-avaliados';
import { CANDIDATO, documento, e, FAMILIA, MAE, ou, PAI } from './documentos-avaliados.testing';
import { anuncioDasMudancas } from './textos-das-mudancas-na-lista';

describe('as mudanças na lista de documentos', () => {
  const familia = { FAMILIA: [CANDIDATO, MAE, PAI] };
  const comIntegrantes =
    (ocorrencias: Ocorrencias): MontagemDasRegras =>
    (documentos) =>
      regrasDeDocumentos(documentos, [FAMILIA], ocorrencias);
  const anuncio = (
    antes: DocumentoAvaliado[],
    depois: DocumentoAvaliado[],
    ocorrencias: Ocorrencias = familia,
  ) =>
    anuncioDasMudancas(
      mudancasNaLista({ antes, depois, comArquivo: new Map() }, comIntegrantes(ocorrencias)),
    );
  const P = 'PODE_SER_EXIGIDO';
  const naEscolha = (nome: string, situacao = 'PENDENTE', ...grupos: GrupoDoDocumento[]) =>
    documento(nome, { situacao, grupos: grupos.length > 0 ? grupos : [ou('id')] });
  /** O OU que se repete por integrante: cada um escolhe o seu. */
  const doIntegrante = (nome: string, ocorrenciaId: string) =>
    documento(nome, { grupoCodigo: 'FAMILIA', ocorrenciaId, grupos: [ou('id', 1, 'FAMILIA')] });
  /** "A e B de cada integrante, ou C". */
  const deCada = (nome: string, ocorrenciaId: string) =>
    documento(nome, {
      grupoCodigo: 'FAMILIA',
      ocorrenciaId,
      grupos: [ou('ext'), { ...e('in'), grupoDoFormularioParaRepeticao: 'FAMILIA' }],
    });
  const c = (situacao = 'PENDENTE') => documento('C', { situacao, grupos: [ou('ext')] });
  /** A regra de documento que se repete sob um grupo de alternativas escolhido uma vez. */
  const juntada = (nome: string, ocorrenciaId: string) =>
    documento(nome, {
      grupoCodigo: 'FAMILIA',
      ocorrenciaId,
      grupoDoFormularioParaRepeticao: 'FAMILIA',
      grupos: [ou('b1')],
    });

  it('cada documento que passou a ser ou deixou de ser exigido tem a sua frase', () => {
    expect(anuncio([documento('Histórico')], [documento('Laudo médico')])).toBe(
      'Passou a ser pedido: Laudo médico (obrigatório). Deixou de ser pedido: Histórico.',
    );
    expect(anuncio([documento('Laudo médico', { situacao: P })], [documento('Laudo médico')])).toBe(
      'Passou a ser pedido: Laudo médico (obrigatório).',
    );
  });

  /** O limite de cada unidade é o ponto: o documento solto não é mais uma alternativa da escolha. */
  it('a regra de documento e a escolha que entram juntas são ditas separadas', () => {
    expect(
      anuncio(
        [documento('Histórico', { situacao: P }), naEscolha('RG', P), naEscolha('CNH', P)],
        [documento('Histórico'), naEscolha('RG'), naEscolha('CNH')],
      ),
    ).toBe(
      'Passou a ser pedido: Histórico (obrigatório). Passou a ser obrigatório enviar um destes documentos, à sua escolha: RG ou CNH.',
    );
  });

  it('a escolha que deixa de ser pedida é dita inteira', () => {
    expect(
      anuncio([naEscolha('RG'), naEscolha('CNH')], [naEscolha('RG', P), naEscolha('CNH', P)]),
    ).toBe('Deixou de ser pedido: RG ou CNH.');
  });

  /** Na escolha, basta a autodeclaração: o laudo passar a ser pedido não o torna obrigatório. */
  it('a alternativa comum que muda de situação não é anunciada', () => {
    const escolha = (laudo: string) => [
      naEscolha('Laudo médico', laudo),
      naEscolha('Autodeclaração'),
    ];

    expect(anuncio(escolha(P), escolha('PENDENTE'))).toBe('');
    expect(anuncio(escolha('PENDENTE'), escolha(P))).toBe('');
  });

  it('a escolha dentro de outro grupo é lida delimitada, e a quantidade mínima de itens fecha a lista com "e"', () => {
    const comGrupoInterno = (situacao: string) => [
      naEscolha('RG', situacao, ou('ext'), ou('in')),
      naEscolha('CNH', situacao, ou('ext'), ou('in')),
      naEscolha('Passaporte', situacao, ou('ext')),
    ];
    const quantidadeMinima = (situacao: string) =>
      ['A', 'B', 'C'].map((n) => naEscolha(n, situacao, ou('n', 2)));

    expect(anuncio(comGrupoInterno(P), comGrupoInterno('PENDENTE'))).toBe(
      'Passou a ser obrigatório enviar uma destas opções, à sua escolha: RG ou CNH, ou Passaporte.',
    );
    expect(anuncio(quantidadeMinima(P), quantidadeMinima('PENDENTE'))).toBe(
      'Passou a ser obrigatório enviar 2 destes documentos, à sua escolha: A, B e C.',
    );
  });

  it('o integrante que entra ou sai da escolha que se repete tem a escolha dele', () => {
    const doCandidato = [doIntegrante('RG', 'o1'), doIntegrante('CNH', 'o1')];
    const daMae = [doIntegrante('RG', 'o2'), doIntegrante('CNH', 'o2')];

    expect(anuncio(doCandidato, [...doCandidato, ...daMae])).toBe(
      'Passou a ser obrigatório enviar um destes documentos, à sua escolha: RG — Integrante 1 ou CNH — Integrante 1.',
    );
    expect(anuncio([...doCandidato, ...daMae], doCandidato)).toBe(
      'Deixou de ser pedido: RG — Integrante 1 ou CNH — Integrante 1.',
    );
  });

  /**
   * Quem tira o integrante é o próprio candidato, e o título antigo do que saiu já é o de outro: o
   * seguinte tem o mesmo nome que ele. Anunciar a saída diria que deixou de ser exigido o documento
   * de quem continua.
   */
  describe('o integrante tirado do formulário', () => {
    const semAMae = { FAMILIA: [CANDIDATO, PAI] };
    const tirarAMae = (documentos: DocumentoAvaliado[]) =>
      anuncio(
        documentos,
        documentos.filter((d) => d.ocorrenciaId !== MAE.id),
        semAMae,
      );

    it('não anuncia a saída do documento dele', () => {
      const renda = (o: string) =>
        documento('Comprovante de renda', { grupoCodigo: 'FAMILIA', ocorrenciaId: o });

      expect(tirarAMae([renda('o1'), renda('o2'), renda('o3')])).toBe('');
    });

    it('não anuncia a saída da escolha dele, nem a troca de título de quem continua', () => {
      const escolhas = ['o1', 'o2', 'o3'].flatMap((o) => [
        doIntegrante('RG', o),
        doIntegrante('CNH', o),
      ]);

      expect(tirarAMae(escolhas)).toBe('');
    });

    it('não anuncia a escolha que só mudou por ele ter saído dela', () => {
      const deTodos = ['o1', 'o2'].flatMap((o) => [deCada('A', o), deCada('B', o)]);
      const juntadas = ['o1', 'o2', 'o3'].flatMap((o) => [juntada('RG', o), juntada('CNH', o)]);

      expect(tirarAMae([...deTodos, c()])).toBe('');
      expect(tirarAMae(juntadas)).toBe('');
    });

    it('anuncia o que mais mudou na mesma avaliação', () => {
      const renda = documento('Comprovante de renda', {
        grupoCodigo: 'FAMILIA',
        ocorrenciaId: 'o2',
      });

      expect(anuncio([renda], [documento('Laudo médico')], semAMae)).toBe(
        'Passou a ser pedido: Laudo médico (obrigatório).',
      );
    });
  });

  /** O C continua uma opção para todos: a saída do integrante muda a escolha, não a desfaz. */
  it('a saída de um integrante numa opção da escolha muda a escolha inteira', () => {
    const comMae = [
      deCada('A', 'o1'),
      deCada('B', 'o1'),
      deCada('A', 'o2'),
      deCada('B', 'o2'),
      c(),
    ];
    const soCandidato = [deCada('A', 'o1'), deCada('B', 'o1'), c()];

    expect(anuncio(comMae, soCandidato)).toBe(
      'Mudaram as opções entre as quais você deve escolher uma (obrigatório): A — Você e B — Você, ou C.',
    );
    expect(anuncio(soCandidato, comMae)).toBe(
      'Mudaram as opções entre as quais você deve escolher uma (obrigatório): A — Você e B — Você; e A — Integrante 1 e B — Integrante 1, ou C.',
    );
  });

  it('a escolha juntada que passa a ser pedida de outro integrante muda', () => {
    expect(
      anuncio(
        [juntada('RG', 'o1'), juntada('CNH', 'o1')],
        [juntada('RG', 'o1'), juntada('CNH', 'o1'), juntada('RG', 'o2'), juntada('CNH', 'o2')],
      ),
    ).toBe(
      'Mudaram os documentos entre os quais você deve escolher um (obrigatório): RG — de Você e do Integrante 1 ou CNH — de Você e do Integrante 1.',
    );
  });

  it('o item juntado fora de escolha anuncia o integrante novo', () => {
    const renda = (o: string) =>
      documento('Comprovante de renda', {
        grupoCodigo: 'FAMILIA',
        ocorrenciaId: o,
        grupoDoFormularioParaRepeticao: 'FAMILIA',
        grupos: [e('b1')],
      });

    expect(anuncio([renda('o1')], [renda('o1'), renda('o3')])).toBe(
      'Passou a ser pedido: Comprovante de renda — Integrante 2 (obrigatório).',
    );
  });

  describe('a obrigatoriedade da escolha', () => {
    const facultativa = documento('CNH', { obrigatorio: false, grupos: [ou('id')] });
    const rg = (situacao: string) => naEscolha('RG', situacao);

    it('muda quando passa a ser pedida, ou deixa de ser, uma alternativa obrigatória', () => {
      expect(anuncio([facultativa, rg(P)], [facultativa, rg('PENDENTE')])).toBe(
        'Passou a ser obrigatório enviar um destes documentos, à sua escolha: CNH ou RG.',
      );
      expect(anuncio([facultativa, rg('PENDENTE')], [facultativa, rg(P)])).toBe(
        'Agora você pode enviar, se quiser, um destes documentos: CNH ou RG.',
      );
    });

    it('é dita junto quando as alternativas também mudam', () => {
      expect(
        anuncio([facultativa, rg('PENDENTE')], [facultativa, naEscolha('Passaporte', P)]),
      ).toBe(
        'Mudaram os documentos entre os quais você pode escolher (facultativo): CNH ou Passaporte.',
      );
    });
  });

  describe('a frase da escolha de mais de um', () => {
    type Ajustes = Parameters<typeof documento>[1];
    const de = (nomes: readonly string[], ajustes: Ajustes = {}) =>
      nomes.map((n) => documento(n, { grupos: [ou('n', 2)], ...ajustes }));
    const TRES = ['A', 'B', 'C'];
    const QUATRO = [...TRES, 'D'];
    const FACULTATIVOS = { obrigatorio: false };

    it('diz a quantidade ao passar a pedir', () => {
      expect(anuncio([], de(TRES, FACULTATIVOS))).toBe(
        'Agora você pode enviar, se quiser, 2 destes documentos: A, B e C.',
      );
    });

    it('diz a quantidade na mudança, com «deve» no obrigatório e «pode» no facultativo', () => {
      expect(anuncio(de(TRES), de(QUATRO))).toBe(
        'Mudaram os documentos entre os quais você deve escolher 2 (obrigatório): A, B, C e D.',
      );
      expect(anuncio(de(TRES, FACULTATIVOS), de(QUATRO, FACULTATIVOS))).toBe(
        'Mudaram os documentos entre os quais você pode escolher 2 (facultativo): A, B, C e D.',
      );
    });
  });

  describe('o mesmo documento pedido por outra exigência', () => {
    const comprovante = (exigenciaId: string, outros: Parameters<typeof documento>[1] = {}) =>
      documento('Comprovante de pensão', {
        exigenciaId,
        grupoCodigo: 'FAMILIA',
        ocorrenciaId: 'o2',
        ...outros,
      });
    const obrigatorio = comprovante('e1');
    const facultativo = comprovante('e2', { obrigatorio: false });

    it('diz que passou a ser facultativo ou obrigatório, sem dizer que saiu e entrou', () => {
      expect(anuncio([obrigatorio], [facultativo])).toBe(
        'Passou a ser facultativo: Comprovante de pensão — Integrante 1.',
      );
      expect(anuncio([facultativo], [obrigatorio])).toBe(
        'Passou a ser obrigatório: Comprovante de pensão — Integrante 1.',
      );
    });

    it('sem mudar a obrigatoriedade nem haver arquivo, não há o que dizer', () => {
      expect(anuncio([obrigatorio], [comprovante('e3')])).toBe('');
    });

    it('com duas exigências do mesmo tipo de um lado, não diz qual tomou o lugar de qual', () => {
      const segunda = comprovante('e4', { nome: 'Comprovante de renda' });

      expect(anuncio([obrigatorio, segunda], [facultativo])).toBe(
        'Passou a ser pedido: Comprovante de pensão — Integrante 1 (facultativo). ' +
          'Deixou de ser pedido: Comprovante de pensão — Integrante 1. ' +
          'Deixou de ser pedido: Comprovante de renda — Integrante 1.',
      );
    });

    it('não junta a exigência de uma pessoa com a de outra', () => {
      const doPai = comprovante('e2', { ocorrenciaId: 'o3', obrigatorio: false });

      expect(anuncio([obrigatorio], [doPai])).toBe(
        'Passou a ser pedido: Comprovante de pensão — Integrante 2 (facultativo). ' +
          'Deixou de ser pedido: Comprovante de pensão — Integrante 1.',
      );
    });
  });

  it('a escolha entre documentos facultativos é dita facultativa', () => {
    const facultativa = ['RG', 'CNH'].map((nome) =>
      documento(nome, { obrigatorio: false, grupos: [ou('id')] }),
    );

    expect(anuncio([], facultativa)).toBe(
      'Agora você pode enviar, se quiser, um destes documentos: RG ou CNH.',
    );
  });
});
