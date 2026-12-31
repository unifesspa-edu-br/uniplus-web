# Conferência do que foi gravado (`ui-conferencia-da-gravacao`)

Depois de gravar, algumas telas consultam o servidor e só se liberam quando a resposta chega. A consulta
não tem prazo: se a resposta não vem, a pessoa precisa poder pedi-la de novo, sem recarregar a página e
sem perder o que preencheu. Este aviso diz o que a tela está fazendo e oferece "Conferir de novo".

| Entrada ou saída       | Para que serve                                                                             |
| ---------------------- | ------------------------------------------------------------------------------------------ |
| `conferindo`           | Se a consulta ainda não terminou. Sem ela, o componente não mostra nada nem ocupa espaço.  |
| `destino`              | O elemento, em geral um título, que recebe o foco quando o botão sai da tela com o foco.   |
| `idDaMensagem`         | O `id` da mensagem, para o botão indisponível apontá-la por `aria-describedby` (ADR-0034). |
| `preenchimentoMantido` | Acrescenta à mensagem que o que a pessoa preencheu não foi perdido.                        |
| `conferirDeNovo`       | A pessoa pediu a consulta de novo. Quem usa cancela a consulta anterior e faz outra.       |

- **Só aparece quando a consulta demora** (2 segundos, `ESPERA_ATE_O_AVISO_MS`). Uma consulta que responde
  antes disso termina sem mostrar nem anunciar nada, para o aviso não piscar a cada gravação. A contagem
  recomeça em cada consulta; "Conferir de novo" não a recomeça, porque a espera de quem usa é a mesma.
- Até o aviso aparecer, a tela continua bloqueada com o texto de andamento dela. Quem aponta a mensagem por
  `aria-describedby` só o faz com o aviso na tela: o sinal `visivel` do componente diz quando.
- **A mensagem não promete o que a tela não garante.** Sem ajuste, ela diz: "A conferência está demorando.
  Aguarde ou peça a conferência de novo." Com `preenchimentoMantido`, continua: "o que você preencheu não foi
  perdido". Só ligue quando a resposta que chegar deixa na tela tudo o que a pessoa preencheu. Fica desligada
  onde ela só mudou um documento ou marcou uma opção, e onde a resposta pode trazer mudança de outra janela,
  que às vezes não deixa reaplicar tudo.
- A nova tentativa de uma consulta que falhou também pode ficar sem resposta: `conferindo` vale para ela.
- Fica sempre no modelo, sem `@if` em volta: ele decide se aparece e devolve o foco ao terminar.
- A tela continua bloqueada até a resposta mais recente chegar. Liberar antes deixaria gravar por cima de
  um dado que ela ainda não conhece.
- Se a consulta **falha**, o aviso é outro: `ui-falha-de-leitura`, com "Tentar novamente".
