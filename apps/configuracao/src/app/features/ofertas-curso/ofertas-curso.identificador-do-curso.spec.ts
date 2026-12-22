import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  ESCRITA,
  mesmaOferta,
  montarPagina,
  oferta,
  Pagina,
  problema,
  recusaDeCampos,
  sucesso,
} from './ofertas-curso.testing';
import { CORPO_DO_PEDIDO_EM_PROCESSAMENTO } from '../../shared/formulario/recusas.testing';

const CAMPO = 'identificadorDoCursoNoSistemaAcademico';

/** Uma oferta com todos os campos opcionais preenchidos, como a API a devolve. */
const ofertaCompleta = mesmaOferta(oferta.id, {
  codigoEmec: '123456',
  codigoNoSistemaAcademico: '15',
  identificadorDoCursoNoSistemaAcademico: '2876500',
  vagasAnuaisAutorizadas: 40,
  baseLegal: 'Resolução CONSEPE nº 1/2026',
  atoAutorizacaoMec: 'Portaria SERES/MEC nº 270/2021',
});

const comandoGravado = {
  id: ofertaCompleta.id,
  codigo: ofertaCompleta.codigo,
  programaDeOferta: ofertaCompleta.programaDeOferta.codigo,
  formatoPedagogico: ofertaCompleta.formatoPedagogico.codigo,
  regimeDeTurno: ofertaCompleta.regimeDeTurno.codigo,
  regimeDeFuncionamento: ofertaCompleta.regimeDeFuncionamento.codigo,
  turnos: ofertaCompleta.turnos.map((turno) => turno.codigo),
  codigoEmec: '123456',
  codigoNoSistemaAcademico: '15',
  identificadorDoCursoNoSistemaAcademico: '2876500',
  vagasAnuaisAutorizadas: 40,
  baseLegal: 'Resolução CONSEPE nº 1/2026',
  atoAutorizacaoMec: 'Portaria SERES/MEC nº 270/2021',
};

describe('OfertasCursoPage — identificador do curso no sistema acadêmico', () => {
  let p: Pagina;

  beforeEach(async () => {
    p = await montarPagina([ofertaCompleta]);
    await p.abrirEdicao();
  });
  afterEach(() => p.encerrar());

  const salvar = () => p.enviar(`${ESCRITA}/${ofertaCompleta.id}`);
  const gravar = async (put: Awaited<ReturnType<typeof salvar>>) => {
    put.flush(...sucesso());
    await p.recarregarCom([ofertaCompleta]);
  };

  it('alterar outro campo reenvia o identificador e os demais como estão gravados', async () => {
    p.preencher('codigoEmec', '654321');

    const put = await salvar();

    expect(put.request.body).toEqual({ ...comandoGravado, codigoEmec: '654321' });
    await gravar(put);
  });

  it('o identificador gravado aparece no campo e a alteração dele vai no envio', async () => {
    expect(p.campo(CAMPO).value).toBe('2876500');
    p.preencher(CAMPO, '1234567');

    const put = await salvar();

    expect(put.request.body).toEqual({ ...comandoGravado, [CAMPO]: '1234567' });
    await gravar(put);
  });

  it('apagar o campo envia o identificador nulo', async () => {
    p.preencher(CAMPO, '');

    const put = await salvar();

    expect(put.request.body).toEqual({ ...comandoGravado, [CAMPO]: null });
    await gravar(put);
  });

  it('durante o envio o campo é só leitura e, reaberta a oferta, mostra o valor gravado', async () => {
    p.preencher(CAMPO, '1234567');
    const put = await salvar();
    expect(p.campo(CAMPO).matches(':disabled')).toBe(true);

    put.flush(...sucesso());
    await p.recarregarCom([{ ...ofertaCompleta, [CAMPO]: '1234567' }]);
    await p.abrirEdicao();

    expect(p.campo(CAMPO).value).toBe('1234567');
    expect(p.campo(CAMPO).matches(':disabled')).toBe(false);
  });

  it('pedido ainda em processamento: reaberta a oferta, reenvia o identificador digitado', async () => {
    p.preencher(CAMPO, '1234567');
    const primeiro = await salvar();
    primeiro.flush(...problema(409, CORPO_DO_PEDIDO_EM_PROCESSAMENTO));
    await p.propagar();
    p.edicao.fechar();
    await p.propagar();
    await p.abrirEdicao();

    expect(p.campo(CAMPO).value).toBe('1234567');
    const reenvio = await salvar();
    expect(reenvio.request.body).toEqual(primeiro.request.body);
    await gravar(reenvio);
  });

  it('a recusa da API aparece no campo, com o foco nele', async () => {
    const mensagem = 'Identificador do curso no sistema acadêmico fora do padrão.';
    (await salvar()).flush(
      ...recusaDeCampos({
        field: CAMPO,
        code: 'identificador_do_curso_tamanho',
        message: mensagem,
      }),
    );
    await p.propagar();

    expect(p.campo(CAMPO).getAttribute('aria-invalid')).toBe('true');
    expect(p.elemento(`#cfg-oferta-${CAMPO}-erro`).textContent?.trim()).toBe(mensagem);
    expect(document.activeElement).toBe(p.campo(CAMPO));
  });
});
