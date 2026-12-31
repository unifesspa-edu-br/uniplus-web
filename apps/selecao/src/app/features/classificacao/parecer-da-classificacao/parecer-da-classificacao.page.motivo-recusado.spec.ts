import { beforeEach, describe, expect, it } from 'vitest';
import {
  atualizar,
  carregar,
  chaveDe,
  clicar,
  configurarTela,
  confirmar,
  dialogo,
  escolherMotivo,
  inscricaoDesfavoravel,
  pedidoDeParecer,
  preencherComplemento,
  recusar,
  situacaoDe,
  type TelaDeTeste,
} from './parecer-da-classificacao.testing';

const RECIBO = { quantidadeDePareceres: 2, decididoEm: '2026-12-23T12:00:00Z' };
const MOTIVO_NAO_ACEITO = 'uniplus.selecao.parecer_da_inscricao.motivo_nao_aceito';
const COMPLEMENTO = { itensDescumpridos: ['3.8'], textoComplementar: 'Não compareceu.' };

/** O diálogo do desfavorável em conjunto, com dois motivos do edital no mesmo sentido. */
async function abrirComDoisMotivos(): Promise<TelaDeTeste> {
  const [favoravel, desfavoravel] = situacaoDe().motivos;
  const outro = { ...desfavoravel, motivoId: 'outro', descricao: 'Não atende aos critérios' };
  const tela = await carregar(
    [inscricaoDesfavoravel('001'), inscricaoDesfavoravel('002')],
    situacaoDe({ motivos: [favoravel, desfavoravel, outro] }),
  );
  await clicar(tela, 'Parecer desfavorável nesta página (2)');
  await escolherMotivo(tela, 'desfavoravel');
  return tela;
}

async function recusarOMotivo(tela: TelaDeTeste) {
  await confirmar(tela);
  const pedido = pedidoDeParecer(tela);
  const causa = { code: MOTIVO_NAO_ACEITO, field: 'motivoId', message: 'Recusado pela API' };
  recusar(pedido, 422, MOTIVO_NAO_ACEITO, [causa]);
  await atualizar(tela);
  return pedido.request;
}

describe('parecer da classificação: motivo recusado e falta de resposta', () => {
  beforeEach(() => configurarTela());

  it('envia o desfavorável só com o motivo quando não há itens nem texto', async () => {
    const tela = await abrirComDoisMotivos();
    await confirmar(tela);

    const pedido = pedidoDeParecer(tela);
    expect(pedido.request.body).toEqual({
      calculoId: 'calculo-1',
      motivoId: 'desfavoravel',
      inscricaoIds: ['001', '002'],
    });
    pedido.flush(RECIBO);
    await atualizar(tela);
    expect(dialogo(tela).querySelector('dialog')?.open).toBe(false);
  });

  it('troca o motivo recusado sem fechar o diálogo nem perder os itens e o texto', async () => {
    const tela = await abrirComDoisMotivos();
    await preencherComplemento(tela, '3.8', 'Não compareceu.');
    const recusado = await recusarOMotivo(tela);

    expect(dialogo(tela).querySelector('select')?.getAttribute('aria-invalid')).toBe('true');
    expect(dialogo(tela).querySelector('fieldset')?.disabled).toBe(false);
    await escolherMotivo(tela, 'outro');
    await confirmar(tela);

    const corrigido = pedidoDeParecer(tela);
    expect(recusado.body).toMatchObject({ motivoId: 'desfavoravel', ...COMPLEMENTO });
    expect(corrigido.request.body).toEqual({
      calculoId: 'calculo-1',
      motivoId: 'outro',
      inscricaoIds: ['001', '002'],
      ...COMPLEMENTO,
    });
    expect(chaveDe(corrigido.request)).not.toBe(chaveDe(recusado));
    corrigido.flush(RECIBO);
  });

  it('sem resposta do servidor, não afirma que falhou e permite repetir', async () => {
    const tela = await abrirComDoisMotivos();
    await confirmar(tela);
    pedidoDeParecer(tela).error(new ProgressEvent('error'));
    await atualizar(tela);

    const aviso = dialogo(tela).textContent;
    expect(aviso).toContain('Sem resposta do servidor');
    expect(aviso).toContain('Não sabemos se o parecer foi registrado');
    expect(aviso).not.toContain('Não foi possível concluir');
    expect(dialogo(tela).querySelector('button.btn--primary')?.textContent).toContain('Repetir');
  });
});
