import { TestBed } from '@angular/core/testing';
import type { DocumentoDaConfiguracao } from '@uniplus/shared-data/selecao';
import { expect, it } from 'vitest';
import { LeituraDaVersaoVigente } from './leitura-da-versao-vigente.service';
import { PreAnaliseDosFormulariosComponent } from './pre-analise-dos-formularios.component';
import { RetificacaoEmEdicao } from './retificacao-em-edicao';

const documento = {
  cronograma: {
    fases: [{ chave: 'fase', tipoFaseCodigo: 'INSCRICAO', noMesmoMomentoDaAnterior: false }],
  },
  formularios: [
    {
      codigo: 'formulario',
      titulo: 'Inscrição',
      faseChave: 'fase',
      itens: [{ codigoDoDado: 'origem', rotulo: 'Como soube?' }],
      grupos: [
        {
          codigo: 'grupo',
          rotulo: 'Escola',
          subitens: [{ codigoDoDado: 'escola', rotulo: 'Qual escola?' }],
        },
      ],
    },
  ],
} as unknown as DocumentoDaConfiguracao;

function configurar(concluida: boolean): void {
  TestBed.configureTestingModule({
    imports: [PreAnaliseDosFormulariosComponent],
    providers: [
      RetificacaoEmEdicao,
      {
        provide: LeituraDaVersaoVigente,
        useValue: { andamentoConhecido: () => true, faseConcluida: () => concluida },
      },
    ],
  });
}

function montar(concluida = false) {
  configurar(concluida);
  const edicao = TestBed.inject(RetificacaoEmEdicao);
  edicao.abrir({ id: 'processo', versao: 1, etag: 'versao', documento });
  const tela = TestBed.createComponent(PreAnaliseDosFormulariosComponent);
  tela.detectChanges();
  return { edicao, tela };
}

it('retira pergunta avulsa sem alterar as demais', () => {
  const { edicao, tela } = montar();
  const botao = (tela.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
    '[aria-label="Retirar pergunta Como soube? do formulário Inscrição"]',
  );
  expect(botao).not.toBeNull();
  botao?.click();
  expect(edicao.documento()?.formularios?.[0].itens).toEqual([]);
  expect(edicao.documento()?.formularios?.[0].grupos).toEqual(documento.formularios?.[0].grupos);
});

it('retira pergunta de grupo', () => {
  const { edicao, tela } = montar();
  const botao = (tela.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
    '[aria-label="Retirar pergunta Qual escola? do formulário Inscrição"]',
  );
  expect(botao).not.toBeNull();
  botao?.click();
  expect(edicao.documento()?.formularios?.[0].grupos?.[0].subitens).toEqual([]);
});

it('não oferece retirada de pergunta em fase concluída', () => {
  const { tela } = montar(true);
  expect(
    (tela.nativeElement as HTMLElement).querySelector('[aria-label^="Retirar pergunta"]'),
  ).toBeNull();
});

const recusa = {
  campo: '/formularios/0/grupos/0/subitens/0',
  codigo: 'recusa.real',
  mensagem: 'Confira a pergunta.',
  pagina: 'https://exemplo.test/erro',
  ordem: 0,
  identificadores: [],
};

it('mostra a recusa junto à pergunta enviada', () => {
  const { tela } = montar();
  tela.componentRef.setInput('documentoEnviado', documento);
  tela.componentRef.setInput('recusas', [recusa]);
  tela.detectChanges();
  const pergunta = [...(tela.nativeElement as HTMLElement).querySelectorAll('li')].find(
    (elemento) => elemento.textContent?.includes('Qual escola?'),
  );
  expect(pergunta?.textContent).toContain('Confira a pergunta.');
  expect(pergunta?.textContent).toContain('recusa.real');
  expect(pergunta?.querySelector('a')?.getAttribute('href')).toBe('https://exemplo.test/erro');
});
