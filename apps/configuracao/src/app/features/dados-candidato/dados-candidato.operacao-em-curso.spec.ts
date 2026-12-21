import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { esperarOperacaoEmCurso } from '@uniplus/shared-testing';
import { comAprovacao, trabalha } from './dados-candidato.fixtures';
import {
  compilarPaginaUmaVez,
  montarPagina,
  problema,
  sucesso,
  urlDoDado,
  type Pagina,
} from './dados-candidato.testing';

const inativo = { ...trabalha, ativo: false };
const ajuste = comAprovacao(trabalha, 'AJUSTE_RECOMENDADO', 'SENSIVEL');
const confirmar = 'dialog[open] [data-testid="confirm-dialog-confirm"]';
const status = 'dialog[open] span.sr-only[role="status"]';

describe('Dados do candidato — operação em curso', () => {
  beforeAll(compilarPaginaUmaVez);
  let p: Pagina;
  afterEach(() => {
    p.atenderApoios();
    p.atenderPendencias();
    p.http.verify();
  });

  it('descreve a reativação', async () => {
    p = await montarPagina([inativo]);
    await p.acionar(p.reativar(inativo));
    await p.acionar(p.elemento(confirmar));
    esperarOperacaoEmCurso(p.elemento('dialog[open]'), 'Aguarde a reativação terminar.');
    p.http.expectOne(`${urlDoDado(inativo)}/ativacao`).flush(...sucesso());
    await p.recarregarCom([trabalha]);
  });

  it('descreve a desativação', async () => {
    p = await montarPagina([trabalha]);
    await p.acionar(p.desativar());
    await p.acionar(p.elemento(confirmar));
    esperarOperacaoEmCurso(p.elemento('dialog[open]'), 'Aguarde a desativação terminar.');
    p.http.expectOne((r) => r.method === 'DELETE').flush(...sucesso());
    await p.recarregarCom([]);
  });

  it('descreve a aceitação da recomendação', async () => {
    p = await montarPagina([ajuste]);
    p.edicao.pedirAceite(ajuste);
    await p.propagar();
    await p.acionar(p.elemento(confirmar));
    esperarOperacaoEmCurso(
      p.elemento('dialog[open]'),
      'Aguarde a aceitação da recomendação terminar.',
    );
    p.http.expectOne(`${urlDoDado(trabalha)}/aceite-da-recomendacao`).flush(...sucesso());
    await p.recarregarCom([ajuste]);
  });

  const recusar = (): void => {
    p.http
      .expectOne((r) => r.method === 'DELETE')
      .flush(...problema(409, { code: 'uniplus.concorrencia.conflito', title: 'Conflito' }));
  };

  it('anuncia a recusa após a releitura sem perder a mensagem', async () => {
    p = await montarPagina([trabalha]);
    await p.acionar(p.desativar());
    await p.acionar(p.elemento(confirmar));
    recusar();
    await p.propagar();
    const recusa = p.texto('dialog[open] .field__error');
    expect(recusa).toContain('Outra pessoa alterou este dado enquanto você decidia.');
    expect(p.texto(status).trim()).toBe('');
    esperarOperacaoEmCurso(p.elemento('dialog[open]'), 'Aguarde a desativação terminar.');
    await p.recarregarCom([trabalha]);
    expect(p.texto('dialog[open] .field__error')).toBe(recusa);
    expect(p.texto(status)).toContain(recusa);
  });
});
