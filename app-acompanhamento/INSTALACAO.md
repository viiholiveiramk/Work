# Acompanhamentos Tintomax — como instalar (uma vez só, uns 10 minutos)

O que é: um site simples. O líder escolhe seu nome, coloca o PIN, cadastra as pessoas da equipe e, a cada acompanhamento,
preenche poucos campos (e cola o resumo da gravação, se gravou). O site gera o PDF da pessoa e manda tudo para o painel do gestor.
Tudo fica numa planilha Google que só você (RH) abre. As pessoas vêm do fechamento mensal, sem nada para cadastrar.

## Passo a passo
1. Abra [script.google.com](https://script.google.com) com a mesma conta do painel de RH (a que enxerga a planilha "Factorial (colunas do painel)") e clique em **Novo projeto**.
2. Apague o código que aparece e cole **todo** o conteúdo do arquivo `app-acompanhamento/dist/Acompanhamentos.gs`. Salve (disquete).
3. Na lista de funções (ao lado de Executar), escolha **prepararPlanilha** e clique em **Executar**. Aceite as permissões (Avançado → Acessar → Permitir).
   Ela cria a planilha **Acompanhamentos Tintomax**, traz as pessoas do **fechamento** e liga a atualização automática diária. O link da planilha e as contagens aparecem em **Registro de execução**.
   O Google vai pedir acesso ao Drive (para abrir o fechamento, que é um arquivo Excel). A conta que roda precisa conseguir **abrir** os arquivos FECHAMENTO TINTOMAX 2026 e Fechamento Cooperativa 2026.
   Depois rode **diagnosticarFechamento**: ela mostra, sem nomes nem valores, qual aba e quais colunas o app entendeu e quantas pessoas há por cargo e por setor. Se algo estiver estranho, me mande esse texto.
4. Abra a planilha. Na aba **Lideres** estão os responsáveis, já com **PIN**, setor, lojas e gestor. Confira e corrija:
   - `papel`: **lider**, **gestor** ou **rh**
   - `gestor`: o nome do gestor da pessoa
   - Para incluir um **apoio responsável** (ou qualquer pessoa que não seja supervisor, multiplicador ou gestor pelo cargo), escreva uma linha nova com o **nome completo igual ao da aba Colaboradores** e `papel` = lider. Setor, lojas e PIN são preenchidos quando você rodar **atualizarColaboradores**.
5. Volte ao Apps Script: **Implantar → Nova implantação → App da Web** (engrenagem), **Executar como: Eu**, **Quem tem acesso: Qualquer pessoa**. Copie o link: esse é o site.
6. Entregue a cada responsável o link e o PIN dele.

## Como o site sabe quem é quem
- **Colaboradores** vem do **fechamento** (FECHAMENTO TINTOMAX 2026 e Fechamento Cooperativa 2026): vale a **última aba** que tiver uma tabela com as colunas **Nome** e **Cargo** (e **Loja**). Só nome, cargo e loja são lidos; **salários e descontos nunca são copiados**.
- Quando você criar a aba de um mês novo, o app passa a usá-la sozinho. A leitura roda **todo dia por volta das 5h** e também quando você rodar **atualizarColaboradores**.
- **Setor** de cada pessoa:
  - **Comerciais:** Norte, Nordeste, Sul, Sudeste e Litoral. Vem do nome do setor escrito no fechamento ou, se não houver, da loja (Joinville e Praias contam como Sul).
  - **Apoio:** **Logística** (CDT, expedição), **Frota** (motoristas), **Suprimentos** (compras), **TI**, **Finanças** (financeiro, controladoria), **RH**, e também Marketing, Expansão, Zeladoria e Diretoria. Vem do nome do time ou, se não houver, do cargo.
  - Não existe mais "Gestão e RH" nem "Base": gestores e RH ficam no setor onde trabalham. Quem não se encaixa em nenhum fica em **Outros**.
- **Responsável** pelo cargo escrito no fechamento: **multiplicador(a)**, **supervisor comercial** e **apoio responsável** = lider; **gestor** = gestor; **RH** = rh. O gestor de cada líder é o gestor que tem a loja dele.
- **Equipe de cada responsável** (os nomes que ele vê): primeiro quem tem o nome dele na coluna `responsavel` da aba Colaboradores; se ninguém, quem trabalha na mesma loja; se ainda não houver, o mesmo setor. Gestores e RH nunca aparecem como equipe de ninguém.
- Se o fechamento não abrir, o app usa como plano B a planilha do Factorial do painel (de 06/10/2026) e avisa na mensagem.
- Para usar outros arquivos ou uma aba específica, crie as propriedades de script `FECHAMENTO_IDS` (códigos separados por vírgula) e `FECHAMENTO_ABA`.

## Atualizar a lista
Rode **atualizarColaboradores** quando quiser (sai na hora, sem esperar as 5h). PIN, papel e gestor que você editou na aba Lideres, e o `responsavel` que você digitou na aba Colaboradores, **não se perdem**.

## Documentos dos acompanhamentos (painel do gestor)
- Cada acompanhamento salvo gera um **documento em PDF**, guardado numa pasta privada do Drive ("Acompanhamentos Tintomax - documentos", com uma subpasta por responsável). O nome do arquivo é `data - pessoa - acompanhamento n.pdf`.
- No **painel do gestor** aparece **"Últimos documentos"** (os 8 mais recentes, com pessoa e responsável) e, ao abrir um líder, as **datas de cada acompanhamento** de cada pessoa. É só tocar para abrir o documento. **Tudo** baixa o relatório com o histórico completo da pessoa.
- Quando o líder registra o resultado da missão no acompanhamento seguinte, o documento anterior é **refeito** com o resultado.
- O líder também abre os próprios documentos, no histórico da aba "Minha equipe".
- Se o PDF falhar na hora de salvar, o acompanhamento é salvo mesmo assim, e o documento é gerado na primeira vez que alguém abrir.

## Se só aparecem poucos setores
Os setores vêm da **loja** de cada responsável. Se quase todo mundo aparecer em "Outros", o app não achou a loja nem o setor no fechamento. Confira na aba **Lideres** se a coluna `lojas` está preenchida e rode **diagnosticarFechamento**: ela diz a aba e as colunas lidas e quantas pessoas ficaram "sem loja identificada". O app procura a loja na coluna Loja/Setor/Equipe, em qualquer célula da linha com "Loja nn" e em linhas de título de seção ("LOJA 07" acima das pessoas).

## Fotos das anotações
- No formulário, **"Anotou à mão? Anexe a foto"**: o líder tira foto da folha (até 4). Com foto, **o texto digitado deixa de ser obrigatório**.
- A foto é reduzida no celular (cabe bem em poucos segundos) e vai para uma **pasta privada do Drive** da conta que publicou o app ("Acompanhamentos Tintomax - fotos"). Só o app e essa conta enxergam.
- A foto aparece **dentro do PDF** da pessoa. O gestor que gerar o PDF vê a foto também. Em "Minha equipe", o histórico mostra 📷 com o número de fotos.
- Cuidado: foto de anotações pode ter assunto sensível. Oriente os líderes a anotar só o que ajuda no acompanhamento.
- A planilha criada antes dessa versão ganha a coluna `fotos` sozinha no primeiro acompanhamento salvo.

## Quem vê o quê
- **lider**: só a equipe dele. Escolhe o colaborador, preenche e gera PDF.
- **gestor**: o painel (acompanhamentos no mês, atrasados há mais de 15 dias, nunca acompanhados) dos líderes dele, e o PDF de cada pessoa.
- **rh**: o painel de todos.

## Cuidados
- O site pede nome + PIN, mas o link é aberto. **Não coloque** no resumo da gravação dados de saúde, família ou outros assuntos sensíveis da pessoa: escreva só o que ajuda no acompanhamento.
- A planilha tem nomes de colaboradores e os PINs: **não compartilhe** com ninguém além do RH, e não coloque esses dados no GitHub.
- Dá para trocar o PIN de alguém direto na aba Lideres.

## Como usar (para os líderes)
1. Abra o link.
2. Escolha o **setor**, depois o seu **nome**, e digite o **PIN**.
3. **Novo acompanhamento**: escolha o **colaborador** que você está acompanhando. O site mostra a missão combinada da última vez e pergunta o resultado dela.
   Preencha o que foi conversado e a nova missão. Se gravou a conversa, marque "Gravei" e cole o resumo.
4. Em **Minha equipe**, toque em **Gerar PDF** para baixar o relatório do colaborador, com todos os acompanhamentos.

## Limites conhecidos
- A foto no PDF foi conferida aqui com o navegador; no Google, o PDF é feito por outro conversor, então vale testar uma vez com uma foto de verdade.
- Esta versão foi testada aqui com um Google simulado, mas ainda **não foi testada no Google de verdade**.
  O ponto mais provável de ajuste é o visual do PDF (o Google converte o HTML para PDF do jeito dele).
- O resumo da gravação é colado pelo líder. Resumir a gravação automaticamente exigiria uma chave de IA e custa por uso: fica para uma segunda etapa, se você quiser.
