import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import type {
  ExibicaoDoValorDoItemCodigo,
  FormaDoValorDoItemCodigo,
  ComprovanteDaInscricaoDto,
} from '@uniplus/shared-data/selecao';

import { ComprovanteDaInscricaoComponent } from './comprovante-da-inscricao.component';
import { comprovanteBase, FUSO } from './comprovante-da-inscricao.testing';

@Component({
  standalone: true,
  imports: [ComprovanteDaInscricaoComponent],
  template: `
    <insc-comprovante-da-inscricao [comprovante]="comprovante()" [rotaDoEnvio]="rotaDoEnvio">
      <a inscAcaoDaCorrecao href="#corrigir">Corrigir dados</a>
    </insc-comprovante-da-inscricao>
  `,
})
class Hospedeiro {
  readonly comprovante = signal(comprovanteBase());
  readonly rotaDoEnvio = (numero: number): readonly unknown[] => ['/envio', numero];
}

function montar(alteracoes: Partial<ComprovanteDaInscricaoDto['inscricao']> = {}) {
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  const fixture = TestBed.createComponent(Hospedeiro);
  const base = comprovanteBase();
  fixture.componentInstance.comprovante.set({
    ...base,
    inscricao: { ...base.inscricao, ...alteracoes },
  });
  fixture.detectChanges();
  return { fixture, tela: fixture.nativeElement as HTMLElement };
}

const SECAO_DE_DADOS = { codigo: 'DADOS', titulo: 'Dados', itens: [], grupos: [] };

const MODALIDADES = [
  { codigo: 'ZZ_TESTE', nome: 'Modalidade de teste Alfa', ordem: 0 },
  { codigo: 'ZZ_SEM_NOME', nome: '', ordem: 1 },
];

function comprovanteComModalidades(
  modalidades: readonly { codigo: string; nome: string; ordem: number }[],
): ComprovanteDaInscricaoDto {
  const opcao = { ordem: 1, nome: 'Direito', modalidades: [...modalidades] };
  return {
    ...comprovanteBase(),
    escolhasDeCurso: {
      numeroDeOpcoesDeCurso: 1,
      indicaCursoDaListaDeEspera: false,
      opcoesDeCurso: [opcao],
    },
  };
}

describe('ComprovanteDaInscricaoComponent', () => {
  it('começa pelo cartão do candidato', () => {
    expect(montar().tela.querySelector('h2')?.textContent?.trim()).toBe('Candidato');
  });

  it('os cartões principais ocupam a largura inteira, inclusive os condicionais', () => {
    const { fixture, tela } = montar();
    const base = comprovanteBase();
    fixture.componentInstance.comprovante.set({
      ...base,
      inscricao: {
        ...base.inscricao,
        cancelamento: { canceladaEm: '2026-11-08T01:32:05Z', motivo: null, aviso: '' },
      },
      formulario: {
        secoes: [SECAO_DE_DADOS],
        derivados: [],
        termosAceitos: [
          { codigo: 'T', nome: 'Termo', versaoId: 'v', hashVersao: 'h', formularioCodigo: 'I' },
        ],
        documentos: [
          {
            nome: 'Laudo',
            integrante: null,
            obrigatorio: true,
            situacao: 'Atendido',
            consequenciaDoDescumprimento: null,
            arquivos: [],
          },
        ],
      },
    });
    fixture.detectChanges();
    const titulos = [...tela.querySelectorAll('h2')];
    expect(titulos.map((titulo) => titulo.textContent?.trim())).toEqual(
      expect.arrayContaining([
        'Candidato',
        'Medicina 2027',
        'Cancelamento',
        'Inscrição',
        'Modalidades de concorrência',
        'Respostas da inscrição',
        'Documentos enviados',
        'Termos aceitos',
        'Código de verificação',
        'Prazo para correção',
      ]),
    );
    expect(
      titulos.every((titulo) =>
        titulo.parentElement?.classList.contains('secao-de-documento--inteira'),
      ),
    ).toBe(true);
  });

  it('permite a quebra das seções de respostas e dos cálculos', () => {
    const { fixture, tela } = montar();
    const base = comprovanteBase();
    fixture.componentInstance.comprovante.set({
      ...base,
      formulario: {
        ...base.formulario,
        secoes: [SECAO_DE_DADOS],
        derivados: [
          {
            rotulo: 'Resultado',
            descricao: '',
            tipo: { codigo: 'TEXTO' as FormaDoValorDoItemCodigo, rotulo: 'Texto' },
            componente: { codigo: 'PADRAO' as ExibicaoDoValorDoItemCodigo, rotulo: 'Padrão' },
            valor: 'Sim',
          },
        ],
      },
    });
    fixture.detectChanges();
    const titulos = [...tela.querySelectorAll('h3')];
    for (const nome of ['Dados', 'Calculado pelo sistema']) {
      expect(
        titulos
          .find((titulo) => titulo.textContent?.trim() === nome)
          ?.parentElement?.classList.contains('secao-de-documento--quebra-permitida'),
      ).toBe(true);
    }
  });

  it('mostra o processo, o número da inscrição e o instante do envio no fuso da API', () => {
    const { tela } = montar();
    const texto = tela.textContent ?? '';

    expect(texto).toContain('Medicina 2027');
    expect(texto).toContain('Processo Edital 001/2026');
    expect(texto).toContain('2027-000042');
    expect(texto).toContain('horário de Belém (PA)');
  });

  it('lista as modalidades como "código — nome" e, sem nome, só o código', () => {
    const { fixture, tela } = montar();
    fixture.componentInstance.comprovante.set(comprovanteComModalidades(MODALIDADES));
    fixture.detectChanges();

    const todos = [...tela.querySelectorAll('ul.u-list li')];
    expect(todos.map((li) => li.textContent?.trim())).toEqual([
      'ZZ_TESTE — Modalidade de teste Alfa',
      'ZZ_SEM_NOME',
    ]);
    expect(todos.every((li) => li.classList.contains('comprovante__modalidade'))).toBe(true);
  });

  it('o host contribui as seções ao corpo do documento', () => {
    const { tela } = montar();

    expect(tela.querySelector('insc-comprovante-da-inscricao')?.classList).toContain(
      'documento__fragmento',
    );
  });

  it('liga o envio anterior pela rota recebida e não mostra o seguinte quando não há', () => {
    const { tela } = montar();
    const links = [...tela.querySelectorAll('nav a')].map((a) => a.getAttribute('href'));

    expect(links).toEqual(['/envio/1']);
  });

  it('sem o CPF completo da API, mostra e imprime só o mascarado, sem botão', () => {
    const { tela } = montar();

    expect(tela.textContent).toContain('***.598.363-**');
    expect(tela.querySelector('ui-dado-revelavel')).toBeNull();
  });

  it('com o CPF completo da API, abre mascarado na tela e sai completo no papel', () => {
    const { fixture, tela } = montar();
    const base = comprovanteBase();
    fixture.componentInstance.comprovante.set({
      ...base,
      candidato: { ...base.candidato, cpfCompleto: '69959836371' },
    });
    fixture.detectChanges();

    expect(tela.querySelector('.dado-revelavel__tela')?.textContent).not.toContain('699');
    expect(tela.querySelector('button[aria-label="Mostrar CPF"]')).not.toBeNull();
    expect(tela.querySelector('.dado-revelavel__papel')?.textContent).toBe('699.598.363-71');
  });

  it('com a escolha «Não», não mostra o nome social, mesmo que a API o mande', () => {
    const { fixture, tela } = montar();
    const base = comprovanteBase();
    fixture.componentInstance.comprovante.set({
      ...base,
      candidato: { ...base.candidato, usaNomeSocial: false, nomeSocial: 'Ariel Drumond' },
    });
    fixture.detectChanges();

    expect(tela.textContent).not.toContain('Ariel Drumond');
  });

  it('para o titular, o nome ausente segue «Não informado», sem a linha do nome social', () => {
    const { fixture, tela } = montar();
    const base = comprovanteBase();
    fixture.componentInstance.comprovante.set({
      ...base,
      candidato: { ...base.candidato, nomeCivil: '', nomeSocial: null, usaNomeSocial: true },
    });
    fixture.detectChanges();

    const rotulos = [...tela.querySelectorAll('dt')].map((dt) => dt.textContent?.trim());
    expect(rotulos).toContain('Nome');
    expect(rotulos).not.toContain('Nome social');
    expect(tela.textContent).toContain('Não informado');
  });

  it.each([
    [false, 'Não'],
    [true, 'Sim'],
  ])('registra a escolha do nome social (%s) como «%s»', (usaNomeSocial, escolha) => {
    const { fixture, tela } = montar();
    const base = comprovanteBase();
    fixture.componentInstance.comprovante.set({
      ...base,
      candidato: { ...base.candidato, usaNomeSocial },
    });
    fixture.detectChanges();

    const rotulo = [...tela.querySelectorAll('dt')].find(
      (dt) => dt.textContent?.trim() === 'Uso do nome social',
    );
    expect(rotulo?.nextElementSibling?.textContent?.trim()).toBe(escolha);
  });

  it('projeta a ação da correção só com o prazo aberto', () => {
    const aberto = montar();
    expect(aberto.tela.querySelector('[inscAcaoDaCorrecao]')).not.toBeNull();
    TestBed.resetTestingModule();

    const fechado = montar({
      prazoDaCorrecao: { fim: '2026-12-20T02:59:00Z', fusoHorario: FUSO, aberto: false },
    });
    expect(fechado.tela.textContent).toContain('Não é mais possível corrigir esta inscrição.');
    expect(fechado.tela.querySelector('[inscAcaoDaCorrecao]')).toBeNull();
  });

  it('fala em voz neutra, porque a unidade também lê o corpo', () => {
    const { tela } = montar();

    expect(tela.textContent).not.toMatch(/\b(você|vocês|seu|sua|seus|suas)\b/i);
    expect(tela.textContent).toContain('A inscrição pode ser corrigida até');
  });

  describe('cancelamento', () => {
    const cancelamento = (motivo: string | null) => ({
      canceladaEm: '2026-11-08T01:32:05Z',
      motivo,
      aviso: 'Documento sem validade: inscrição cancelada em 07/11/2026 às 22:32:05',
    });
    const dado = (tela: HTMLElement, rotulo: string): string | null => {
      const par = [...tela.querySelectorAll('dl > div')].find(
        (d) => d.querySelector('dt')?.textContent?.trim() === rotulo,
      );
      return par?.querySelector('dd')?.textContent?.trim().replace(/\s+/g, ' ') ?? null;
    };

    it('mostra quando foi cancelada, no fuso do envio, e o motivo quando informado', () => {
      const { tela } = montar({ cancelamento: cancelamento('Pedido do candidato') });

      expect(dado(tela, 'Cancelada em')).toBe('07/11/2026, 22:32, horário de Belém (PA)');
      expect(dado(tela, 'Motivo')).toBe('Pedido do candidato');
    });

    it('sem motivo informado, não mostra o rótulo nem valor vazio', () => {
      const { tela } = montar({ cancelamento: cancelamento(null) });

      expect(dado(tela, 'Cancelada em')).not.toBeNull();
      expect(dado(tela, 'Motivo')).toBeNull();
      expect(tela.textContent).not.toContain('null');
    });

    it('sem cancelamento, a seção não existe', () => {
      const { tela } = montar({ cancelamento: null });

      expect(tela.textContent).not.toContain('Cancelada em');
    });

    it('a situação da cancelada diz que foi cancelada, e não que vale', () => {
      const { tela } = montar({ vale: true, cancelamento: cancelamento(null) });

      expect(dado(tela, 'Situação')).toBe('Inscrição cancelada');
    });

    it('sem cancelamento, o último envio é o válido', () => {
      expect(dado(montar({ vale: true, cancelamento: null }).tela, 'Situação')).toBe('Válido');
    });

    it('sem cancelamento, o envio anterior foi substituído', () => {
      expect(dado(montar({ vale: false, cancelamento: null }).tela, 'Situação')).toBe(
        'Substituído',
      );
    });
  });
});
