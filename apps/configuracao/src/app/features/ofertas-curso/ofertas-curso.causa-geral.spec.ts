import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  ERRO_INTERNO,
  PROCESSANDO,
  Pagina,
  criado,
  montarPagina,
  oferta,
  problema,
  recusaDeCampos,
} from './ofertas-curso.testing';

const CAUSA_GERAL = {
  code: 'uniplus.configuracao.oferta_curso.turno_repetido',
  message: 'O turno foi informado mais de uma vez.',
};

describe('OfertasCursoPage — causa geral sem tratamento próprio na recusa ao salvar', () => {
  let p: Pagina;

  beforeEach(async () => {
    p = await montarPagina();
  });
  afterEach(() => p.encerrar());

  const chaveDe = (req: { request: { headers: { get(n: string): string | null } } }) =>
    req.request.headers.get('Idempotency-Key');
  const alertaDoDrawer = (): HTMLElement => p.elemento('ui-drawer ui-alert[variant="danger"]');

  it('o conflito de processamento com causa geral mostra a causa e mantém a chave para repetir', async () => {
    await p.abrirCadastro();
    const primeira = await p.enviar();
    const chave = chaveDe(primeira);
    primeira.flush(
      ...problema(409, { code: PROCESSANDO, title: 'Em processamento', errors: [CAUSA_GERAL] }),
    );
    await p.propagar();

    expect(alertaDoDrawer().textContent).toContain('O turno foi informado mais de uma vez.');
    expect(p.fixture.nativeElement.querySelector('.field.is-error')).toBeNull();
    const segunda = await p.enviar();
    expect(chaveDe(segunda)).toBe(chave);
    segunda.flush(...criado());
    await p.recarregarCom([oferta]);
  });

  it('a falha 5xx com causa geral mostra só o texto geral, avisa por toast e mantém a chave', async () => {
    await p.abrirCadastro();
    const primeira = await p.enviar();
    const chave = chaveDe(primeira);
    primeira.flush(...problema(500, { code: ERRO_INTERNO, errors: [CAUSA_GERAL] }));
    await p.propagar();

    expect(alertaDoDrawer().textContent).toContain('Falha');
    expect(alertaDoDrawer().textContent).not.toContain('O turno foi informado mais de uma vez.');
    expect(p.erros).toHaveBeenCalledTimes(1);
    expect(chaveDe(await p.enviar())).toBe(chave);
  });

  it('a recusa de campo com causa geral marca o campo, mostra a causa no alerta e renova a chave', async () => {
    await p.abrirCadastro();
    const primeira = await p.enviar();
    const chave = chaveDe(primeira);
    const [corpo, opcoes] = recusaDeCampos({
      field: 'codigoEmec',
      code: 'e_mec_codigo_tamanho',
      message: 'Código longo.',
    });
    const comCausaGeral = {
      ...JSON.parse(corpo),
      errors: [...JSON.parse(corpo).errors, CAUSA_GERAL],
    };
    primeira.flush(JSON.stringify(comCausaGeral), opcoes);
    await p.propagar();

    expect(p.campo('codigoEmec').getAttribute('aria-invalid')).toBe('true');
    expect(alertaDoDrawer().textContent).toContain('O turno foi informado mais de uma vez.');
    expect(p.erros).not.toHaveBeenCalled();
    expect(chaveDe(await p.enviar())).not.toBe(chave);
  });

  it('com causas, o código ligado ao curso não marca o campo: as causas vão ao alerta', async () => {
    await p.abrirCadastro();
    const primeira = await p.enviar();
    const code = 'uniplus.configuracao.oferta_curso.curso_inexistente_ou_removido';
    const errors = [CAUSA_GERAL, { code: `${code}.outra`, message: 'Curso indisponível.' }];
    primeira.flush(...problema(422, { code, title: 'Curso removido.', traceId: 't-1', errors }));
    await p.propagar();

    expect(p.elemento('#cfg-oferta-curso-id').getAttribute('aria-invalid')).toBeNull();
    expect(alertaDoDrawer().textContent).toContain(
      'O turno foi informado mais de uma vez. Curso indisponível.',
    );
    expect(alertaDoDrawer().textContent).not.toContain('Curso removido.');
  });
});
