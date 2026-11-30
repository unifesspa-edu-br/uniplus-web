import { OrigemCandidatosCodigo } from '@uniplus/shared-data/selecao';
import { ConducaoDoWizard } from './editor/conducao-do-wizard.service';
import { configurarPagina, montarPagina } from './processo-seletivo.page.testing';

describe('publicação com edições do ENEM', () => {
  beforeEach(configurarPagina);

  it.each(['opções', 'máximo'])('aguarda a gravação separada de %s', async (alteracao) => {
    const { fixture, page, store } = montarPagina();
    const persistir = vi.fn().mockResolvedValue({ valid: true });
    const passo = { validar: () => ({ valid: true }), persistir };
    vi.spyOn(fixture.debugElement.injector.get(ConducaoDoWizard), 'passoNo').mockReturnValue(passo);
    store.patchObjectSection('identificacao', {
      origemCandidatos: OrigemCandidatosCodigo.INSCRICAO_PROPRIA,
    });
    store.patchObjectSection('classificacao', {
      baseadoEmEnem: true,
      edicoesEnem: alteracao === 'opções' ? ['2024', '2025'] : ['2024'],
      quantidadeMaximaDeEdicoesEnem: alteracao === 'máximo' ? 2 : 1,
    });
    store.classificacao.edicoesGravadas.set(['2024']);
    store.classificacao.quantidadeMaximaDeEdicoesGravada.set(1);
    store.goTo(store.totalDePassos - 1);
    await page.nextOrPublish();
    expect(persistir).not.toHaveBeenCalled();
    expect(store.erroDoPasso()?.mensagens.join(' ')).toContain('Gravar edições do ENEM');
    expect(page.confirmacaoPendente()).toBeNull();

    store.classificacao.edicoesGravadas.set(store.draft().classificacao.edicoesEnem);
    store.classificacao.quantidadeMaximaDeEdicoesGravada.set(
      store.draft().classificacao.quantidadeMaximaDeEdicoesEnem,
    );
    await page.nextOrPublish();
    expect(persistir).toHaveBeenCalled();
    expect(store.erroDoPasso()).toBeNull();
  });
});
