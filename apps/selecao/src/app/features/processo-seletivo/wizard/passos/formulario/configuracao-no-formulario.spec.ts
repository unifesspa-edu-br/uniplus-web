import { conteudoInicial, conteudoParaEnvio } from '@uniplus/shared-inscricao/formulario';
import { passoPeloRotulo } from '../revisao/destino-das-pendencias';
import { formularioDoRascunho, item } from './formulario-de-inscricao.testing';
import { PROCESSO, usarPasso, type ContextoDoPasso } from './formulario-passo.testing';

describe('configuração no formulário', () => {
  let contexto: ContextoDoPasso;
  usarPasso((montado) => {
    contexto = montado;
  });

  it('usa a leitura do processo e mantém a configuração fora do envio', () => {
    const conteudo = { ...conteudoInicial(), itens: [item('EDICOES_DO_ENEM', 0, 'S1')] };
    contexto.store.patchObjectSection('formulario', {
      formularios: [formularioDoRascunho(conteudo)],
    });
    contexto.store.remoteSnapshot.set({
      ...PROCESSO,
      situacao: { codigo: 'RASCUNHO', rotulo: 'Rascunho' },
      opcoesDosDados: [
        {
          dadoCodigo: 'EDICOES_DO_ENEM',
          opcoes: [{ codigo: '2025', rotulo: 'Edição 2025' }],
          quantidadeMinimaDeEscolhas: 1,
          quantidadeMaximaDeEscolhas: 2,
        },
      ],
    } as never);
    contexto.fixture.detectChanges();
    expect(contexto.host.textContent).toContain('Edição 2025');
    expect(JSON.stringify(conteudoParaEnvio(conteudo))).not.toContain('quantidadeMaximaDeEscolhas');
    contexto.host.querySelector<HTMLButtonElement>('sel-configuracao-dos-dados button')?.click();
    expect(contexto.store.passoAtual()).toBe(passoPeloRotulo('Fórmula e precisão').indice);
  });
});
