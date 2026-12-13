import { TestBed } from '@angular/core/testing';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { expect, it } from 'vitest';
import { LeituraDaVersaoVigente } from './leitura-da-versao-vigente.service';
import { PreAnaliseDosFormulariosComponent } from './pre-analise-dos-formularios.component';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';

const documento = {
  cronograma: { fases: [{ chave: 'fase', tipoFaseCodigo: 'HABILITACAO' }] },
  formularios: [
    {
      codigo: 'formulario',
      titulo: 'Habilitação',
      faseChave: 'fase',
      itens: [{ codigoDoDado: 'origem', rotulo: 'Como soube?' }],
      grupos: [{ codigo: 'grupo', subitens: [{ codigoDoDado: 'escola', rotulo: 'Qual escola?' }] }],
    },
  ],
} as unknown as DocumentoDaConfiguracao;

function configurar() {
  TestBed.configureTestingModule({
    providers: [
      RetificacaoEmEdicao,
      {
        provide: LeituraDaVersaoVigente,
        useValue: { andamentoConhecido: () => true, faseConcluida: () => false },
      },
    ],
  });
}

function montar() {
  configurar();
  TestBed.inject(RetificacaoEmEdicao).abrir({
    id: 'processo',
    versao: 1,
    etag: 'versao',
    documento,
  });
  return TestBed.createComponent(PreAnaliseDosFormulariosComponent);
}

function recusa(caminho: string, codigo: string) {
  return {
    campo: `/formularios/0/${caminho}`,
    codigo,
    mensagem: 'Confira esta pergunta.',
    pagina: 'https://exemplo.test/erro',
    ordem: 0,
    identificadores: [],
  };
}

it.each([
  ['itens/0', 'Como soube?', 'dado_ja_coletado_removido'],
  ['grupos/0/subitens/0', 'Qual escola?', 'dado_ja_coletado_removido'],
  ['itens/0', 'Como soube?', 'eixo_do_dado_ja_coletado_alterado'],
])('mostra a recusa da API junto à pergunta %s', (caminho, nome, finalDoCodigo) => {
  const tela = montar();
  const codigo = `uniplus.selecao.retificacao.${finalDoCodigo}`;
  tela.componentRef.setInput('documentoEnviado', documento);
  tela.componentRef.setInput('recusas', [recusa(caminho, codigo)]);
  tela.detectChanges();
  const pergunta = [...(tela.nativeElement as HTMLElement).querySelectorAll('li')].find(
    (elemento) => elemento.textContent?.includes(nome),
  );
  expect(pergunta?.textContent).toContain('Confira esta pergunta.');
  expect(pergunta?.textContent).toContain(codigo);
  expect(pergunta?.querySelector('a')?.getAttribute('href')).toBe('https://exemplo.test/erro');
});

it('retira pergunta de outra fase sem bloquear pelo uso', () => {
  const tela = montar();
  tela.detectChanges();
  const botao = (tela.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
    '[aria-label="Retirar pergunta Como soube? do formulário Habilitação"]',
  );
  expect(botao).not.toBeNull();
  botao?.click();
  expect(TestBed.inject(RetificacaoEmEdicao).documento()?.formularios?.[0].itens).toEqual([]);
});
