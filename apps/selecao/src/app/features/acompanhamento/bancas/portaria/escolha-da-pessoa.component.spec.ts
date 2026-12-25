import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import { afterEach, describe, expect, it } from 'vitest';

import { assentar, escolher, provedoresDosDialogos, textoDe } from '../dialogos.testing';
import { PROCESSO } from '../bancas.testing';
import { EscolhaDaPessoaComponent } from './escolha-da-pessoa.component';
import {
  PESSOA_ESCOLHIVEL,
  PORTARIA,
  ROTA_DAS_PORTARIAS,
  ROTA_DA_PORTARIA,
  pessoaDaPortaria,
} from './portaria.testing';

const OUTRA = { ...PORTARIA, id: 'outra', numero: '13/2027' };

describe('EscolhaDaPessoaComponent', () => {
  let fixture: ComponentFixture<EscolhaDaPessoaComponent>;
  let http: HttpTestingController;
  const portaria = new FormControl('', { nonNullable: true });
  const pessoa = new FormControl('', { nonNullable: true });

  /** Roda os efeitos sem esperar a estabilidade: há leitura pendente. */
  async function avancar(): Promise<void> {
    fixture.detectChanges();
    TestBed.tick();
    await new Promise((resolver) => setTimeout(resolver, 0));
  }

  async function montar(portarias: readonly unknown[], semEstas: string[] = []): Promise<void> {
    portaria.reset();
    pessoa.reset();
    TestBed.configureTestingModule({ providers: provedoresDosDialogos() });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(EscolhaDaPessoaComponent);
    const entradas = { processoId: PROCESSO, analiseId: 'a1', portaria, pessoa, semEstas };
    Object.entries(entradas).forEach(([nome, valor]) => fixture.componentRef.setInput(nome, valor));
    await avancar();
    const lista = http.expectOne((pedido) => pedido.url === ROTA_DAS_PORTARIAS);
    expect(lista.request.params.get('analiseId')).toBe('a1');
    lista.flush(portarias);
    await avancar();
  }

  async function responderPessoas(pessoas: readonly unknown[]): Promise<void> {
    TestBed.tick();
    http.expectOne(ROTA_DA_PORTARIA).flush({ ...PORTARIA, pessoas });
    await assentar(fixture);
  }

  const opcoesDePessoa = () =>
    [...(fixture.nativeElement as HTMLElement).querySelectorAll('select')][1]?.textContent ?? '';

  afterEach(() => http.verify());

  it('escolhe a única portaria e oferece só quem pode entrar na banca', async () => {
    await montar([PORTARIA]);
    await responderPessoas([
      PESSOA_ESCOLHIVEL,
      pessoaDaPortaria({ id: 'pessoa-2', nome: 'Pessoa Recusada' }),
      { ...PESSOA_ESCOLHIVEL, id: 'pessoa-3', nome: 'Pessoa Retirada', retiradaEm: '2027-01-01' },
    ]);

    expect(portaria.value).toBe(PORTARIA.id);
    expect(opcoesDePessoa()).toContain('Fernanda Teste');
    expect(opcoesDePessoa()).not.toContain('Recusada');
    expect(opcoesDePessoa()).not.toContain('Retirada');
    expect(fixture.componentInstance.nomeDa(PESSOA_ESCOLHIVEL.id)).toBe('Fernanda Teste');
  });

  it('com mais de uma portaria, só lê as pessoas depois da escolha', async () => {
    await montar([PORTARIA, OUTRA]);
    http.expectNone(ROTA_DA_PORTARIA);

    portaria.setValue(PORTARIA.id);
    await avancar();
    await responderPessoas([PESSOA_ESCOLHIVEL]);

    await escolher(fixture, 'Pessoa', PESSOA_ESCOLHIVEL.id);
    expect(pessoa.value).toBe(PESSOA_ESCOLHIVEL.id);
  });

  it('não oferece quem foi excluído e explica por que não há ninguém', async () => {
    await montar([PORTARIA], [PESSOA_ESCOLHIVEL.id]);
    await responderPessoas([PESSOA_ESCOLHIVEL]);

    expect(textoDe(fixture)).toContain('Ninguém desta portaria pode ser escolhido');
  });

  it('avisa quando nenhuma portaria cobre a análise', async () => {
    await montar([]);
    await assentar(fixture);

    expect(textoDe(fixture)).toContain('Nenhuma portaria para esta análise');
  });
});
