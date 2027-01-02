import { describe, expect, it } from 'vitest';

import { COLEGIADA } from '../../shared/deliberacao/regra-de-deliberacao.testing';
import { ID_AVALIACAO, ID_BANCA_HETERO } from './cronograma.testing';
import { type ContextoDoCronograma, usarCronograma } from './cronograma-passo.testing';
import {
  AjudantesDeRecusasDasFases,
  PAGINAS_DE_ERRO,
} from './cronograma-recusas-das-fases.testing';

const QUORUM = 'uniplus.selecao.banca.quorum_fora_do_intervalo';
const REGRA_OBRIGATORIA = 'uniplus.selecao.banca.regra_de_deliberacao_obrigatoria';
const CAMINHO = 'fases[0].bancasRequeridas[0].regraDeDeliberacao';
const REGRA = `fase-AVALIACAO-regra-${ID_BANCA_HETERO}`;
const GRUPO = `fase-AVALIACAO-bancas-${ID_BANCA_HETERO}`;
const NOTA = 'conferida de novo na próxima gravação';
const DO_QUORUM = {
  field: `${CAMINHO}.quorum`,
  code: QUORUM,
  message: 'O quórum fica entre 1 e o número de integrantes.',
};

const SEM_UNANIMIDADE = {
  field: `${CAMINHO}.semUnanimidade`,
  code: QUORUM,
  message: 'Escolha o resultado.',
};

describe('CronogramaPassoComponent: recusas da gravação à regra de deliberação das bancas da fase', () => {
  let expansao: ContextoDoCronograma['expansao'];
  let nativo: ContextoDoCronograma['nativo'];
  let detectar: ContextoDoCronograma['detectar'];
  let comFases: ContextoDoCronograma['comFases'];
  let comUmaEtapa: ContextoDoCronograma['comUmaEtapa'];
  let proximoPasso: ContextoDoCronograma['proximoPasso'];
  let store: ContextoDoCronograma['store'];
  let recusarFases: AjudantesDeRecusasDasFases['recusarFases'];
  let requererBanca: AjudantesDeRecusasDasFases['requererBanca'];
  let bloco: AjudantesDeRecusasDasFases['bloco'];

  usarCronograma((tela) => {
    ({ expansao, nativo, detectar, comFases, comUmaEtapa, proximoPasso, store } = tela);
    ({ recusarFases, requererBanca, bloco } = new AjudantesDeRecusasDasFases(tela));
  });

  const campo = (sufixo: string) => nativo.querySelector(`#${REGRA}-${sufixo}`);
  const comBanca = (regra?: Parameters<typeof requererBanca>[0]) => {
    comFases(ID_AVALIACAO);
    comUmaEtapa();
    requererBanca(regra);
  };

  it('mostra a recusa sob o Quórum, com mensagem, código e página, e marca só esse campo', async () => {
    comBanca();

    const resultado = await recusarFases([DO_QUORUM]);

    expect(bloco(`${REGRA}-quorum-recusas`)).toContain('O quórum fica entre 1 e o número');
    expect(bloco(`${REGRA}-quorum-recusas`)).toContain(QUORUM);
    expect(document.querySelector(`a[href="${PAGINAS_DE_ERRO}${QUORUM}"]`)).not.toBeNull();
    expect(campo('quorum')?.getAttribute('aria-invalid')).toBe('true');
    expect(campo('quorum')?.getAttribute('aria-describedby')).toContain(`${REGRA}-quorum-recusas`);
    expect(campo('criterio')?.getAttribute('aria-invalid')).toBeNull();
    expect(campo('quorum-erro')).toBeNull();
    expect(resultado.messages).toEqual([
      `1. Avaliação: ${DO_QUORUM.message} (código ${DO_QUORUM.code}; entenda a recusa em ${PAGINAS_DE_ERRO}${DO_QUORUM.code})`,
    ]);
  });

  it('nomeia no resumo a banca que a recusa aponta, como o cartão dela mostra', async () => {
    comFases(ID_AVALIACAO);
    comUmaEtapa();
    const [fase] = store.draft().cronograma.fases;
    const copia = {
      rotulo: 'Heteroidentificação',
      papel: null,
      exigeDuasOuMaisBancas: false,
      encerraRecursoNaPrimeiraInstancia: false,
    };
    const bancas = ['banca-um', 'banca-dois'].map((identificadorLocal) => ({
      id: null,
      identificadorLocal,
      tipoBancaId: ID_BANCA_HETERO,
      consequenciaDaAusencia: null,
      copiaDoTipo: copia,
      categoriasDocumentoIds: [],
      regraDeDeliberacao: COLEGIADA,
    }));
    store.patchObjectSection('cronograma', { fases: [{ ...fase, bancasRequeridas: bancas }] });
    detectar();

    const resultado = await recusarFases([
      {
        field: 'fases[0].bancasRequeridas[1].regraDeDeliberacao.quorum',
        code: QUORUM,
        message: 'O quórum fica entre 1 e o número de integrantes.',
      },
    ]);

    const titulo = nativo
      .querySelector('#fase-AVALIACAO-bancas-banca-dois-titulo')
      ?.textContent?.trim();
    expect(titulo).toBe('Heteroidentificação 2');
    expect(resultado.messages?.[0]).toContain(`${titulo} — Quórum`);
  });

  it('não repete no bloco "Quem julga" a recusa que está sob o Quórum', async () => {
    comBanca();

    await recusarFases([DO_QUORUM]);

    expect(bloco('fase-AVALIACAO-bancas-erro')).toBeNull();
  });

  it('mostra sob o modo a recusa à regra inteira da banca', async () => {
    comBanca();

    await recusarFases([{ field: CAMINHO, code: REGRA_OBRIGATORIA, message: 'Declare a regra.' }]);

    expect(bloco(`${REGRA}-modo-recusas`)).toContain('Declare a regra.');
    expect(campo('modo')?.getAttribute('aria-invalid')).toBe('true');
  });

  it('mostra sob o modo a recusa ao campo que a tela não mostra para a regra de agora', async () => {
    comBanca();

    await recusarFases([SEM_UNANIMIDADE]);

    expect(campo('semUnanimidade')).toBeNull();
    expect(bloco(`${REGRA}-modo-recusas`)).toContain('Escolha o resultado.');
    expect(campo('modo')?.getAttribute('aria-invalid')).toBe('true');
  });

  it('leva ao grupo da banca a recusa à banca inteira e ao tipo dela', async () => {
    comBanca();

    await recusarFases([
      { field: 'fases[0].bancasRequeridas[0]', code: QUORUM, message: 'Banca inteira.' },
      { field: 'fases[0].bancasRequeridas[0].tipoBancaId', code: QUORUM, message: 'Tipo.' },
    ]);

    expect(bloco(GRUPO)).toContain('Banca inteira.');
    expect(bloco(GRUPO)).toContain('Tipo.');
    expect(campo('quorum')?.getAttribute('aria-invalid')).toBeNull();
  });

  it('leva ao bloco das bancas a recusa a uma banca que a fase enviada não tinha', async () => {
    comBanca();

    await recusarFases([
      {
        field: 'fases[0].bancasRequeridas[4].regraDeDeliberacao.quorum',
        code: QUORUM,
        message: 'Sem banca.',
      },
    ]);

    expect(bloco('fase-AVALIACAO-bancas-erro')).toContain('Sem banca.');
    expect(campo('quorum')?.getAttribute('aria-invalid')).toBeNull();
  });

  it('mantém sob o campo, com a nota, a recusa a conferir de novo, sem marcá-lo como inválido', async () => {
    comBanca();
    await recusarFases([DO_QUORUM]);

    const caixa = nativo.querySelector<HTMLInputElement>(
      '#fase-AVALIACAO-tipos-de-decisao-GABARITO_DA_PROVA',
    ) as HTMLInputElement;
    caixa.checked = true;
    caixa.dispatchEvent(new Event('change'));
    detectar();

    expect(bloco(`${REGRA}-quorum-recusas`)).toContain('O quórum fica entre 1 e o número');
    expect(bloco(`${REGRA}-quorum-recusas`)).toContain(NOTA);
    expect(campo('quorum')?.getAttribute('aria-invalid')).toBeNull();
  });

  it('abre a fase e mostra a recusa ao Quórum sem focar o campo', async () => {
    comBanca();
    await recusarFases([DO_QUORUM]);

    await proximoPasso();
    detectar();

    expect(expansao.faseExpandida(0)).toBe(true);
    expect(campo('quorum')?.getAttribute('aria-invalid')).toBe('true');
    expect(campo('quorum')?.getAttribute('aria-describedby')).toContain(`${REGRA}-quorum-recusas`);
    expect(bloco(`${REGRA}-quorum-recusas`)).toContain(DO_QUORUM.message);
    expect(bloco(`${REGRA}-quorum-recusas`)).toContain(QUORUM);
    expect(document.activeElement).not.toBe(campo('quorum'));
  });

  it('abre a fase e mostra no modo a recusa a um campo oculto sem focar o modo', async () => {
    comBanca();
    await recusarFases([SEM_UNANIMIDADE]);

    await proximoPasso();
    detectar();

    expect(expansao.faseExpandida(0)).toBe(true);
    expect(campo('modo')?.getAttribute('aria-invalid')).toBe('true');
    expect(campo('modo')?.getAttribute('aria-describedby')).toContain(`${REGRA}-modo-recusas`);
    expect(bloco(`${REGRA}-modo-recusas`)).toContain(SEM_UNANIMIDADE.message);
    expect(bloco(`${REGRA}-modo-recusas`)).toContain(QUORUM);
    expect(document.activeElement).not.toBe(campo('modo'));
  });
});
