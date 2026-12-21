import { expect, it } from 'vitest';
import { alterarRegra } from '../../shared/deliberacao/regra-de-deliberacao';
import {
  ATO_INDIVIDUAL,
  REGRA_COM_FAIXA,
  conferirErroDeTitulares,
  digitarEApagar,
} from '../../shared/deliberacao/regra-de-deliberacao.testing';
import { faseDoServidor } from '../../shared/cronograma-do-servidor.testing';
import {
  type ContextoDoCertame,
  PROCESSO_ID,
  ROTA_FASES,
  ROTA_ETAPAS,
  ROTA_PROCESSO,
  ROTA_DOCUMENTOS,
  ID_AVALIACAO,
  ID_RESULTADO,
  ID_BANCA_HETERO,
  ID_CATEGORIA_RACA,
  PROCESSO_COM_ETAPA_GRAVADA,
  usarFaseECronograma,
} from './fase-e-cronograma.testing';

/**
 * Os dois passos que escrevem a mesma coleção de fases, montados sobre o mesmo
 * rascunho — que é como eles existem na página do wizard.
 *
 * O que se prova aqui não é alcançável testando cada um sozinho: a linha do
 * tempo e a superfície da fase espelham e reescrevem `cronograma.fases`, e a
 * gravação substitui a coleção inteira. Uma reescrita que não respeitasse o que
 * o outro passo acabou de declarar apagaria trabalho sem erro nenhum, e só a
 * releitura do processo revelaria — depois.
 */
describe('a linha do tempo e a superfície da fase sobre o mesmo cronograma', () => {
  let cronograma: ContextoDoCertame['cronograma'];
  let superficie: ContextoDoCertame['superficie'];
  let publicacoes: ContextoDoCertame['publicacoes'];
  let bancas: ContextoDoCertame['bancas'];
  let nativo: ContextoDoCertame['nativo'];
  let store: ContextoDoCertame['store'];
  let controller: ContextoDoCertame['controller'];
  let detectar: ContextoDoCertame['detectar'];
  let proximoPasso: ContextoDoCertame['proximoPasso'];
  let comCertame: ContextoDoCertame['comCertame'];
  let abrirFase: ContextoDoCertame['abrirFase'];

  usarFaseECronograma((tela) => {
    ({
      cronograma,
      superficie,
      publicacoes,
      bancas,
      nativo,
      store,
      controller,
      detectar,
      proximoPasso,
      comCertame,
      abrirFase,
    } = tela);
  });

  /**
   * O caminho real do operador: ele desenha a linha do tempo, entra na fase
   * para declarar o que ela publica e quem a julga, volta para acertar uma data
   * e grava. Nada do que ele fez em qualquer um dos dois passos pode ficar para
   * trás no corpo que sai.
   */
  it('não perde o que foi declarado num passo quando o outro é editado', async () => {
    store.processoSeletivoId.set(PROCESSO_ID);
    comCertame();

    // 1. Linha do tempo: acerta o fim da primeira fase.
    cronograma.fases.at(0).controls.fim.setValue('2026-03-11T18:00');
    detectar();

    // 2. Superfície da fase: declara o que a segunda publica e quem a julga.
    abrirFase(ID_RESULTADO);
    publicacoes().acrescentarProduto();
    publicacoes().escolherAto(0, 'RESULTADO_FINAL');
    publicacoes().escolherPapel(0, 'DEFINITIVO');
    const seletor = nativo.querySelector<HTMLSelectElement>('sel-lista-de-bancas select');
    if (!seletor) throw new Error('Seletor ausente');
    seletor.value = ID_BANCA_HETERO;
    seletor.dispatchEvent(new Event('change'));
    nativo.querySelector<HTMLButtonElement>('sel-lista-de-bancas button')?.click();
    detectar();
    const caixa = nativo.querySelector<HTMLInputElement>('sel-bancas-da-fase input[type=checkbox]');
    if (!caixa) throw new Error('Categoria ausente');
    caixa.checked = true;
    caixa.dispatchEvent(new Event('change'));
    detectar();

    // 3. Linha do tempo de novo: acerta o início da segunda fase. A superfície
    //    reescreveu a coleção entre as duas edições; se ela tivesse partido de
    //    uma cópia velha, a mudança do passo 1 sumiria aqui.
    expect(cronograma.fases.at(0).controls.fim.value).toBe('2026-03-11T18:00');
    cronograma.fases.at(1).controls.inicio.setValue('2026-04-02T08:00');
    detectar();

    // A superfície continua mostrando o que declarou, depois de duas reescritas
    // vindas da outra tela.
    expect(publicacoes().produtos).toEqual([{ atoCodigo: 'RESULTADO_FINAL', papel: 'DEFINITIVO' }]);
    expect(bancas().bancas).toEqual([
      {
        id: null,
        identificadorLocal: 'banca_heteroidentificacao',
        consequenciaDaAusencia: null,
        copiaDoTipo: {
          rotulo: 'Heteroidentificação',
          papel: null,
          exigeDuasOuMaisBancas: false,
          encerraRecursoNaPrimeiraInstancia: false,
        },
        tipoBancaId: ID_BANCA_HETERO,
        categoriasDocumentoIds: [ID_CATEGORIA_RACA],
        regraDeDeliberacao: null,
      },
    ]);

    // 4. Grava pela linha do tempo — é ela que leva as etapas junto.
    const gravacao = cronograma.persistir();

    // O cronograma vai primeiro: a etapa declara a fase e o servidor recusa etapa cuja fase
    // ainda não esteja lá.
    const enviadas = controller.expectOne(ROTA_FASES);
    const corpo = enviadas.request.body as Record<string, unknown>[];

    expect(corpo[0]).toMatchObject({
      tipoFaseId: ID_AVALIACAO,
      ordem: 1,
      inicio: '2026-03-01T08:00:00-03:00',
      fim: '2026-03-11T18:00:00-03:00',
    });
    expect(corpo[1]).toMatchObject({
      tipoFaseId: ID_RESULTADO,
      ordem: 2,
      inicio: '2026-04-02T08:00:00-03:00',
      fim: '2026-04-05T18:00:00-03:00',
      produtos: [{ atoCodigo: 'RESULTADO_FINAL', papel: 'DEFINITIVO' }],
      bancasRequeridas: [
        { tipoBancaId: ID_BANCA_HETERO, categoriasDocumentoIds: [ID_CATEGORIA_RACA] },
      ],
    });

    enviadas.flush(null, { status: 204, statusText: 'No Content' });
    await proximoPasso();
    const bancaLida = faseDoServidor().bancasRequeridas[0];
    controller.expectOne(ROTA_PROCESSO).flush({
      ...PROCESSO_COM_ETAPA_GRAVADA,
      cronogramaFases: [
        faseDoServidor({ tipoFase: { origemId: ID_AVALIACAO }, bancasRequeridas: [] }),
        faseDoServidor({
          tipoFase: { origemId: ID_RESULTADO },
          bancasRequeridas: [
            {
              ...bancaLida,
              id: 'banca-gravada',
              tipoBancaOrigemId: ID_BANCA_HETERO,
              candidatosAtendidos: [
                {
                  ...bancaLida.candidatosAtendidos[0],
                  categoriaDocumentoOrigemId: ID_CATEGORIA_RACA,
                },
              ],
            },
          ],
        }),
      ],
    });
    await proximoPasso();
    controller.expectOne(ROTA_ETAPAS).flush(null, { status: 204, statusText: 'No Content' });
    await proximoPasso();
    controller.expectOne(ROTA_PROCESSO).flush(PROCESSO_COM_ETAPA_GRAVADA);
    await proximoPasso();

    // A última gravação do passo: relê as fases para traduzir o código do tipo de fase que o
    // rascunho guarda no id que a exigência referencia, e substitui a árvore documental.
    controller.expectOne(ROTA_PROCESSO).flush(PROCESSO_COM_ETAPA_GRAVADA);
    await proximoPasso();
    controller.expectOne(ROTA_DOCUMENTOS).flush(null, { status: 204, statusText: 'No Content' });
    await proximoPasso();

    expect((await gravacao).valid).toBe(true);
  });

  /**
   * A linha em branco nasce no rascunho no instante em que o operador clica em
   * "Acrescentar publicação", e a gravação do cronograma substitui a coleção
   * inteira. A conferência da linha do tempo precisa cobrar o que a superfície
   * deixou pela metade: sem isso, mexer numa data manda a publicação sem ato ao
   * servidor, e a recusa volta falando de um campo que aquele passo não mostra.
   */
  it('recusa gravar pela linha do tempo a publicação que a fase deixou sem ato', async () => {
    store.processoSeletivoId.set(PROCESSO_ID);
    comCertame();

    publicacoes().acrescentarProduto();
    detectar();

    cronograma.fases.at(0).controls.fim.setValue('2026-03-11T18:00');
    detectar();

    const resultado = await cronograma.persistir();

    expect(resultado.valid).toBe(false);
    expect(resultado.messages?.join(' ')).toContain('Escolha o tipo de ato');
    expect(resultado.messages?.join(' ')).toContain('Configuração por fase');
    controller.expectNone(ROTA_FASES);
    controller.expectNone(ROTA_ETAPAS);
  });

  function definirBancaIndividual(regra: typeof ATO_INDIVIDUAL): void {
    superficie.formulario()?.controls.bancasRequeridas.setValue([
      {
        id: null,
        identificadorLocal: 'banca-1',
        consequenciaDaAusencia: null,
        copiaDoTipo: null,
        tipoBancaId: ID_BANCA_HETERO,
        categoriasDocumentoIds: [],
        regraDeDeliberacao: regra,
      },
    ]);
    detectar();
  }

  it('bloqueia a gravação sem titulares e envia após a correção', async () => {
    store.processoSeletivoId.set(PROCESSO_ID);
    comCertame();
    definirBancaIndividual({ ...ATO_INDIVIDUAL, integrantes: '' });
    const resultado = await cronograma.persistir();
    expect(resultado.valid).toBe(false);
    expect(resultado.messages?.join(' ')).toContain('titulares');
    controller.expectNone(ROTA_FASES);
    definirBancaIndividual(ATO_INDIVIDUAL);
    const gravacao = cronograma.persistir();
    controller.expectOne(ROTA_FASES).flush({}, { status: 500, statusText: 'Erro' });
    await gravacao;
  });

  function montarTitularesApagados(): HTMLInputElement {
    definirBancaIndividual(REGRA_COM_FAIXA);
    const campo = nativo.querySelector<HTMLInputElement>('input[id$="-integrantes"]');
    if (!campo) throw new Error('Campo de titulares ausente.');
    digitarEApagar(campo, detectar);
    return campo;
  }

  it('recusa titulares vazios depois de substituir a faixa e apagar o número', async () => {
    store.processoSeletivoId.set(PROCESSO_ID);
    comCertame();
    const campo = montarTitularesApagados();
    expect(nativo.querySelector('[id$="-integrantes-dica"]')).toBeNull();
    const resultado = await cronograma.persistir();
    detectar();
    conferirErroDeTitulares(nativo, campo);
    expect(resultado.valid).toBe(false);
    controller.expectNone(ROTA_FASES);
  });

  async function conferirConflito(): Promise<void> {
    const resultado = await cronograma.persistir();
    expect(resultado.valid).toBe(false);
    expect(resultado.messages?.join(' ')).toContain(
      'Declare só o número de titulares ou só a faixa, não os dois.',
    );
    controller.expectNone(ROTA_FASES);
    controller.expectNone(ROTA_ETAPAS);
  }

  async function conferirFormaEnviada(esperado: unknown[]): Promise<void> {
    const gravacao = cronograma.persistir();
    const requisicao = controller.expectOne(ROTA_FASES);
    const corpo = requisicao.request.body as {
      bancasRequeridas: { regraDeDeliberacao: Record<string, unknown> }[];
    }[];
    const enviada = corpo[0].bancasRequeridas[0].regraDeDeliberacao;
    expect([
      enviada['integrantes'],
      enviada['faixaDeIntegrantes'],
      Object.hasOwn(enviada, 'faixaDeIntegrantes'),
    ]).toEqual(esperado);
    requisicao.flush({}, { status: 500, statusText: 'Erro' });
    await gravacao;
  }

  it.each([
    ['3', [3, undefined, false]],
    ['', [null, { minimo: 2, maximo: 4 }, true]],
  ])(
    'bloqueia formas simultâneas e grava após editar titulares para %s',
    async (valor, esperado) => {
      store.processoSeletivoId.set(PROCESSO_ID);
      comCertame();
      const regra = {
        ...ATO_INDIVIDUAL,
        integrantes: '3',
        faixaDeIntegrantes: { minimo: 2, maximo: 4 },
      };
      definirBancaIndividual(regra);
      await conferirConflito();
      definirBancaIndividual(alterarRegra(regra, 'integrantes', valor));
      await conferirFormaEnviada(esperado);
    },
  );

  it('recusa gravar pela linha do tempo a banca que a fase deixou sem tipo', async () => {
    store.processoSeletivoId.set(PROCESSO_ID);
    comCertame();

    superficie.formulario()?.controls.bancasRequeridas.setValue([
      {
        id: null,
        identificadorLocal: 'banca-1',
        consequenciaDaAusencia: null,
        copiaDoTipo: null,
        tipoBancaId: '',
        categoriasDocumentoIds: [],
        regraDeDeliberacao: null,
      },
    ]);
    detectar();

    const resultado = await cronograma.persistir();

    expect(resultado.valid).toBe(false);
    expect(resultado.messages?.join(' ')).toContain('Escolha o tipo de cada banca requerida');
    controller.expectNone(ROTA_FASES);
  });

  /**
   * "Cabe recurso" marcado sem regra nem prazo: `comoComandoDeFase` converteria
   * o prazo vazio em zero e mandaria a unidade em branco, e o servidor recusaria
   * a gravação inteira por causa de um campo que a linha do tempo não edita.
   */
  it('recusa gravar pela linha do tempo o recurso declarado pela metade', async () => {
    store.processoSeletivoId.set(PROCESSO_ID);
    comCertame();

    superficie.formulario()?.controls.admiteRecurso.setValue(true);
    detectar();

    const resultado = await cronograma.persistir();

    expect(resultado.valid).toBe(false);
    expect(resultado.messages?.join(' ')).toContain(
      'Escolha a regra que rege a contagem do prazo de recurso.',
    );
    expect(resultado.messages?.join(' ')).toContain(
      'Responda se o recurso admite instância superior.',
    );
    controller.expectNone(ROTA_FASES);
  });
});
