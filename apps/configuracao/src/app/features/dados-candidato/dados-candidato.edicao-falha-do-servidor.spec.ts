import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  TITULO_DA_FALHA_DO_SERVIDOR,
  falhaDoServidorComCausa,
} from '../../shared/formulario/recusas.testing';
import type { DadoCandidatoDto } from '@uniplus/shared-data/configuracao';
import { comValores, corRaca } from './dados-candidato.fixtures';
import { campo, DESCRITIVO, ConducaoDoDescritivo } from './dados-candidato.edicao.testing';
import {
  Pagina,
  compilarPaginaUmaVez,
  montarPagina,
  problema,
  urlDoDado,
} from './dados-candidato.testing';

const NOVO = '#cfg-dado-novo-valor';

describe('DadosCandidatoPage — falha do servidor com causa de campo na edição do dado', () => {
  beforeAll(compilarPaginaUmaVez);
  let p: Pagina;
  afterEach(() => {
    p.atenderApoios();
    p.atenderPendencias();
    p.http.verify();
  });
  const { salvarDescritivo, putDoDado } = new ConducaoDoDescritivo(() => p);

  it('na descrição, a falha 503 não marca o campo e mostra o texto geral', async () => {
    p = await montarPagina([corRaca]);
    await p.abrirEdicao(corRaca);
    await salvarDescritivo();
    putDoDado().flush(...problema(503, falhaDoServidorComCausa('nome')));
    await p.propagar();

    expect(p.elemento(`${DESCRITIVO} ${campo('nome')}`).getAttribute('aria-invalid')).not.toBe(
      'true',
    );
    expect(p.texto()).not.toContain('Causa que a tela não marca.');
    expect(p.texto()).toContain(TITULO_DA_FALHA_DO_SERVIDOR);
  });

  /** Acrescenta um valor ao dado aberto e devolve o pedido que a escrita fez. */
  async function acrescentarValor(dado: DadoCandidatoDto) {
    p.digitar(`${NOVO} ${campo('codigo')}`, 'OUTRA');
    p.digitar(`${NOVO} ${campo('descricao')}`, 'Outra');
    p.submeter(NOVO);
    await p.propagar();
    return p.http.expectOne(`${urlDoDado(dado)}/valores`);
  }

  it('no valor novo, a falha 503 não marca o campo e mostra o texto geral', async () => {
    const todos = comValores();
    p = await montarPagina([todos]);
    await p.abrirEdicao(todos);
    (await acrescentarValor(todos)).flush(...problema(503, falhaDoServidorComCausa('Codigo')));
    await p.propagar();

    expect(p.elemento(`${NOVO} ${campo('codigo')}`).getAttribute('aria-invalid')).not.toBe('true');
    expect(p.texto()).toContain(TITULO_DA_FALHA_DO_SERVIDOR);
  });
});
