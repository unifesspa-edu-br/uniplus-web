import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import type { ItemDaApuracaoDto } from '@uniplus/shared-data/selecao';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { linhaDaDecisao } from './linha-da-decisao';
import { TabelaDasDecisoesComponent } from './tabela-das-decisoes.component';

describe('TabelaDasDecisoesComponent', () => {
  const linha = linhaDaDecisao({ inscricaoId: 'ficticio' });
  let fixture: ReturnType<typeof TestBed.createComponent<TabelaDasDecisoesComponent>>;
  let elemento: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TabelaDasDecisoesComponent],
      providers: [provideRouter([])],
    });
    fixture = TestBed.createComponent(TabelaDasDecisoesComponent);
    elemento = fixture.nativeElement as HTMLElement;
    fixture.componentRef.setInput('idDoEstado', 'estado');
    const aviso = document.createElement('p');
    aviso.id = 'estado';
    elemento.appendChild(aviso);
    fixture.componentRef.setInput('linhas', [linha]);
    fixture.componentRef.setInput('carregando', false);
    fixture.componentRef.setInput('podeAgir', true);
    fixture.componentRef.setInput('linkDasNotasDoEnem', null);
    fixture.detectChanges();
  });

  function conferirBloqueioDosBotoes(botoes: NodeListOf<HTMLButtonElement>): void {
    expect(botoes[0].getAttribute('aria-describedby')).toBe('bloqueio-decisao-0');
    expect(elemento.querySelector('#bloqueio-decisao-0')).not.toBeNull();
    expect(botoes[1].getAttribute('aria-describedby')).toBe('estado');
    botoes.forEach((botao) => {
      expect(botao.hasAttribute('disabled')).toBe(false);
      expect(botao.getAttribute('aria-disabled')).toBe('true');
      botao.click();
    });
  }
  function conferirEstadoDoBotao(botao: HTMLButtonElement): void {
    expect(botao.getAttribute('aria-disabled')).toBe('true');
    expect(botao.getAttribute('aria-describedby')).toBe('estado');
    expect(elemento.querySelector('#estado')).not.toBeNull();
  }

  function liberarBotao(botao: HTMLButtonElement): void {
    fixture.componentRef.setInput('carregando', false);
    fixture.detectChanges();
    expect(botao.hasAttribute('aria-disabled')).toBe(false);
    expect(botao.hasAttribute('aria-describedby')).toBe(false);
    botao.click();
  }

  it('impede ações durante o carregamento e mantém a explicação da linha', () => {
    fixture.componentRef.setInput('carregando', true);
    fixture.detectChanges();
    const deferir = vi.spyOn(fixture.componentInstance.deferir, 'emit');
    const indeferir = vi.spyOn(fixture.componentInstance.indeferir, 'emit');
    const botoes = elemento.querySelectorAll('button');
    conferirBloqueioDosBotoes(botoes);
    expect(deferir).not.toHaveBeenCalled();
    expect(indeferir).not.toHaveBeenCalled();
  });

  it('impede deferir linha permitida enquanto carrega e permite depois', () => {
    const permitida = { ...linha, podeDeferir: true };
    fixture.componentRef.setInput('linhas', [permitida]);
    fixture.componentRef.setInput('carregando', true);
    fixture.detectChanges();
    const emitir = vi.spyOn(fixture.componentInstance.deferir, 'emit');
    const botao = elemento.querySelector('tbody button') as HTMLButtonElement;
    conferirEstadoDoBotao(botao);
    botao.click();
    expect(emitir).not.toHaveBeenCalled();
    liberarBotao(botao);
    expect(emitir).toHaveBeenCalledWith(permitida);
  });

  it('mantém identificadores distintos para três inscrições', () => {
    fixture.componentRef.setInput('linhas', [
      linhaDaDecisao({ inscricaoId: 'um' }),
      linhaDaDecisao({ inscricaoId: 'dois' }),
      linhaDaDecisao({ inscricaoId: 'tres' }),
    ]);
    fixture.detectChanges();
    document.body.appendChild(elemento);
    const identificadores = Array.from(document.querySelectorAll('[id]'), (item) => item.id);
    expect(identificadores).toEqual(
      expect.arrayContaining(['bloqueio-decisao-0', 'bloqueio-decisao-1', 'bloqueio-decisao-2']),
    );
    expect(new Set(identificadores).size).toBe(identificadores.length);
    elemento.remove();
  });

  it('mostra colunas e número ausente sem dados pessoais', () => {
    expect(Array.from(elemento.querySelectorAll('th')).map((th) => th.textContent?.trim())).toEqual(
      ['Inscrição', 'Sugestão', 'Evidência', 'Parecer registrado', 'Ações'],
    );
    expect(elemento.textContent).toContain('Número não disponível');
    expect(elemento.textContent).not.toContain('CPF');
    expect(elemento.textContent).not.toContain('Nome fictício');
  });

  it('explica o bloqueio sem emitir deferimento e permite indeferir', () => {
    const deferir = vi.fn();
    const indeferir = vi.fn();
    fixture.componentInstance.deferir.subscribe(deferir);
    fixture.componentInstance.indeferir.subscribe(indeferir);
    const botoes = elemento.querySelectorAll('button');
    expect(botoes[0].getAttribute('aria-disabled')).toBe('true');
    expect(
      elemento.querySelector('#' + botoes[0].getAttribute('aria-describedby'))?.textContent,
    ).toContain(linha.explicacaoDoBloqueio);
    botoes[0].click();
    botoes[1].click();
    expect(deferir).not.toHaveBeenCalled();
    expect(indeferir).toHaveBeenCalledWith(linha);
  });

  it('mostra link apenas quando informado e esconde ações sem permissão', () => {
    expect(elemento.querySelector('a')).toBeNull();
    fixture.componentRef.setInput('linkDasNotasDoEnem', ['/notas']);
    fixture.detectChanges();
    expect(elemento.querySelector('a')?.textContent).toContain('Importe a parte que falta');
    fixture.componentRef.setInput('podeAgir', false);
    fixture.detectChanges();
    expect(elemento.querySelector('button')).toBeNull();
  });

  it('mostra estado vazio', () => {
    fixture.componentRef.setInput('linhas', []);
    fixture.detectChanges();
    expect(elemento.textContent).toContain('Nenhuma inscrição neste filtro');
  });
  it('mostra parecer em linha com apuração recusada', () => {
    fixture.componentRef.setInput('linhas', [
      linhaDaDecisao({
        inscricaoId: 'i',
        numeroInscricao: '123',
        apuracaoRecusada: {
          codigo: 'ENQUADRAMENTO_INDISPONIVEL' as NonNullable<
            ItemDaApuracaoDto['apuracaoRecusada']
          >['codigo'],
          rotulo: 'Falha',
        },
        parecerVigente: {
          resultado: {
            codigo: 'INDEFERIDA' as NonNullable<
              NonNullable<ItemDaApuracaoDto['parecerVigente']>['resultado']
            >['codigo'],
            rotulo: 'Indeferida',
          },
          motivoId: 'm',
          decididoEm: '2026-12-18T14:00:00Z',
        },
      }),
    ]);
    fixture.detectChanges();
    expect(elemento.textContent).toContain('Indeferida');
    expect(elemento.textContent).toContain('Apuração não concluída');
  });
});
