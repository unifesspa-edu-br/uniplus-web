import { of } from 'rxjs';
import { okResult } from '@uniplus/shared-testing';
import { CEP_DE_MARABA } from './formularios-de-exemplo.testing';
import { CenarioDoFormularioDoCandidato } from './formulario-do-candidato.testing';
import { FORMULARIO_DE_ENDERECO_RESIDENCIAL } from './formularios-de-exemplo.testing';

function conferirPendencia(tela: HTMLElement, input: HTMLInputElement, mensagem: string): void {
  expect(input.getAttribute('aria-required')).toBe('true');
  expect(input.getAttribute('aria-invalid')).toBe('true');
  const texto = tela.querySelector(`#${input.getAttribute('aria-describedby')}`)?.textContent;
  expect(texto).toContain(mensagem);
  expect(texto).not.toContain('Referência fictícia');
}

describe('partes do endereço do candidato', () => {
  let cenario: CenarioDoFormularioDoCandidato;
  let tela: HTMLElement;
  const campo = (parte: string) =>
    tela.querySelector<HTMLInputElement>(`[data-parte="${parte}"]`) as HTMLInputElement;

  beforeEach(() => {
    cenario = CenarioDoFormularioDoCandidato.preparar();
    cenario.resultadoDoCep = () =>
      of(
        okResult({
          ...CEP_DE_MARABA,
          cep: '99999000',
          bairro: 'Bairro Modelo',
          logradouro: 'Rua Exemplo',
        }),
      );
    tela = cenario.montar(FORMULARIO_DE_ENDERECO_RESIDENCIAL, { exigirSecaoValida: true });
    document.body.appendChild(tela);
    cenario.digitar(tela.querySelector('input[id$="-cep"]') as HTMLInputElement, '99999000');
    cenario.clicar(cenario.botao('Buscar CEP'));
  });

  it('recusa a conclusão com espaços, mostra ambas as mensagens e foca bairro', async () => {
    cenario.digitar(campo('bairro'), '   ');
    cenario.digitar(campo('logradouro'), '');
    cenario.digitar(
      tela.querySelector('textarea') as unknown as HTMLInputElement,
      'Referência fictícia',
    );
    cenario.clicar(cenario.botao('Concluir a seção'));
    await cenario.fixture.whenStable();
    conferirPendencia(tela, campo('bairro'), 'Informe o bairro.');
    conferirPendencia(tela, campo('logradouro'), 'Informe o logradouro (rua, avenida ou similar).');
    expect(document.activeElement).toBe(campo('bairro'));
    expect(cenario.respostasDaUltimaSimulacao()['ENDERECO_RESIDENCIAL']).toMatchObject({
      bairro: null,
      logradouro: null,
    });
  });

  it('aceita número vazio e mantém as partes editáveis', () => {
    expect(campo('bairro').readOnly).toBe(false);
    expect(campo('logradouro').readOnly).toBe(false);
    expect(cenario.fixture.componentInstance.pendenciasPorSecao()).toEqual([]);
    expect(cenario.respostasDaUltimaSimulacao()['ENDERECO_RESIDENCIAL']).toMatchObject({
      numero: null,
    });
  });

  it.each(['bairro', 'logradouro'])(
    'mostra a recusa da API junto de %s e a remove ao editar',
    (parte) => {
      const mensagem = `Recusa de ${parte}.`;
      cenario.fixture.componentRef.setInput('errosDoServidor', [
        {
          campo: `ENDERECO_RESIDENCIAL.${parte}`,
          mensagem,
          destino: { tipo: 'campo' },
        },
      ]);
      cenario.fixture.detectChanges();
      const input = campo(parte);
      expect(input.getAttribute('aria-invalid')).toBe('true');
      expect(
        tela.querySelector(`#${input.getAttribute('aria-describedby')}`)?.textContent,
      ).toContain(mensagem);
      expect(tela.textContent?.split(mensagem)).toHaveLength(2);
      cenario.digitar(input, 'Texto fictício');
      expect(tela.textContent).not.toContain(mensagem);
    },
  );
});
