# Local testing guide

How to go through every feature by hand on your machine, as a teacher in one browser and a student in another. Each feature that changes what a user sees or does updates this guide in the same branch (see Documentation Rules in [`AGENTS.md`](../AGENTS.md)).

Labels in quotes are the pt-BR text on the screen.

## 1. Start the app

With Docker running:

```bash
pnpm install
pnpm dev
```

- App: <http://localhost:3000>
- Emails (Mailpit): <http://localhost:8025>

Nothing leaves your machine: Mailpit catches every email, so any address works (e.g. `teacher@example.com`). The first visit to each page is slower, since `pnpm dev` compiles the route on its first request.

Use two browsers, or a browser and its private window, because each one keeps its own session. This guide calls them **browser A** (teacher) and **browser B** (student).

The screens of a class update by themselves when XP, HP, coins, a power request, a reward order or a message on the board change, so the steps below only reload where something else changed (e.g. a new reward, a disabled power).

## 2. Create the accounts

To skip signing up by hand, the seed scripts create verified accounts and write their credentials to `seed-credentials.md` at the root of the repository (git-ignored). Every account shares the password shown in the file, and a student signs in with the username too. They only run against the local database:

- `pnpm db:seed`: two teachers and their classes, with students who already have a character, a behavior history, a student who leveled up and is in two classes, one without HP, one without a character, one removed, a pending invite (its link is in the file), an archived class and a published mission with a submission in each state (pending, approved, returned and completed by the teacher).
- `pnpm db:seed:users 1 4`: one teacher and four students, without classes (1 and 1 without arguments).
- `pnpm db:seed:class <teacher-email> 5`: a new class for that teacher with five new students, each with a character.
- `pnpm db:seed:awards <class-id> 10`: ten random behaviors awarded in the class (the class id is in the file and in the URL of the class page).
- `pnpm db:reset`: empties every table and removes the file.

To go through sign-up itself:

**Browser A, teacher:**

1. Go to `/cadastro`, choose "Sou professor", fill in the form and accept the terms. The password needs at least 8 characters.
2. Open the confirmation email in Mailpit and open its link in browser A. It signs you in and lands on `/professor`.

**Browser B, student:**

1. Go to `/cadastro`, choose "Sou aluno", fill in the form, including the username, and accept the terms.
2. Open the confirmation email in Mailpit and open its link in browser B. It signs you in and lands on `/aluno`.

"Continuar com o Google" only shows up when `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` are set (see [Google sign-in](../README.md#google-sign-in)).

## 3. Classes and join codes

1. **A:** click "Nova turma", create a class and copy the code under "Código da turma".
2. **B:** type the code under "Entrar em uma turma" and click "Entrar na turma". You land on the class page, at "Escolha seu personagem". Click "Voltar ao painel": the class shows up on `/aluno`, and its card opens the class page again.
3. **A:** reload the class page. The student is listed under "Alunos" with their username, a dashed frame instead of the avatar and "Sem personagem".
4. **A:** click "Editar", change the name and save. **B:** reload `/aluno` and check the new name.

## 4. Character

1. **B:** on the class page, pick a class, a body, a skin tone, a hair style and colors. The big preview changes with each choice, and picking another class moves "Cor da roupa" to the colors of that class.
2. **B:** click "Confirmar personagem". It shows "Personagem escolhido.", and "Classe" is gone from the form.
3. **B:** pick "Sem cabelo" ("Cor do cabelo" disappears), change other options and click "Salvar aparência". It shows "Aparência salva.", and a reload keeps the choices.
4. **A:** reload the class page. The student shows the avatar standing still, with the class below the name.
5. **A:** click "Trocar classe" and pick another class. The roster shows "Classe trocada para ..." and the new class. **B:** reload. The new class shows in the preview, with the first outfit color of that class and the rest of the appearance as it was.

## 5. Change or turn off the code

1. **A:** click "Gerar novo código" and confirm. **B:** the old code is now rejected, but the student stays in the class.
2. **A:** click "Desativar". **B:** the code gets the same error as an invalid one.
3. **A:** click "Ativar" to turn it back on.

## 6. Limit of wrong codes

1. **B:** under "Entrar em uma turma", try a code with 6 characters that doesn't exist (e.g. `222222`) 10 times. Each one shows the invalid code error on the field. A code of another length doesn't count.
2. **B:** try again, even with the right code. It shows "Muitas tentativas com códigos inválidos." and how many minutes are left, for up to 15 minutes.
3. In a private window, create another student account and join with the right code. The limit of one student doesn't affect another.

## 7. Remove a student

1. **A:** click "Remover" next to the student and confirm.
2. **B:** reload `/aluno`. The class is gone, and the account still works.
3. **B:** enter the current code again. The student comes back to the class.

## 8. Archive and restore a class

1. **A:** on the class page, click "Arquivar" and confirm. You land on the dashboard, without the class.
2. **B:** reload `/aluno`. The class is gone.
3. **A:** open the old address of the class. It shows a 404 page.
4. **A:** on the dashboard, click "Turmas arquivadas", then "Restaurar". You land on the dashboard, with the class back.
5. **A:** check that the students and the code are the same.
6. **B:** reload `/aluno`. The class is back.

To see the error of a failed restore, open `/professor/turmas/arquivadas` in two tabs of browser A and restore the class in the first one. In the second, click "Restaurar" too: it shows "Não encontramos essa turma."

## 9. Behaviors, consequences, teams, events, powers, rewards, items, missions and battles

1. **A:** on the class page, click "Comportamentos". The default behaviors are listed under "Positivos" and "Negativos", each with what it gives or takes (e.g. "+10 XP, +5 moedas").
2. **A:** click "Novo comportamento", fill in "Nome", type `10` in "XP" and `-5` in "HP", and submit. "HP" shows that the values must be all positive or all negative. Clear "HP" and submit: the behavior shows up under "Positivos".
3. **A:** click "Editar" next to it, change the values and save. The list shows the new values.
4. **A:** click "Remover" next to it and confirm. It shows "Comportamento removido." and the behavior is gone.
5. **A:** create another class. It starts with the default behaviors, without the ones you changed in the first class.
6. **A:** on the page of a class with students, check "Selecionar todos" (or some of the students), click "Aplicar comportamento" and pick one. A toast confirms it, the selection clears and each student shows the new XP, HP and coins, with the values floating over the avatar ("+10 XP", the coins, "Nv. 2!" across a level), which plays its `cast` animation once. A behavior that takes HP floats "-5 HP" and plays `hurt`.
7. **A:** click "Desfazer" in the toast, within 15 seconds (from the keyboard: F6, then Tab twice). It shows "Aplicação desfeita." and the values go back to what they were.
8. **A:** apply a behavior that takes a student across a level (100 XP for level 2) and undo it: the level and the coins of the level bonus go back too.
9. **A:** on the class page, click "Histórico". Each student of an award has a row with the behavior, the values, the date and who applied it, and an undone award shows "Revertido".
10. **A:** apply a behavior again, let the toast go, and click "Histórico" on that student's row. Only that student is listed. Click "Reverter" and confirm: it shows "Lançamento revertido.", the row shows "Revertido" and the values on the class page go back, level bonus included.
11. **A:** remove that student from the class and open "Histórico" on the class page: their rows are still listed, without "Reverter".
12. **A:** on the class page, click "Consequências". The default consequences are listed. Create one, edit it and remove it.
13. **A:** create a behavior with `-50` in "HP" and apply it to a student. The row shows "Sem HP" and a "Sortear consequência" button.
14. **A:** click it, then "Sortear". The names of the consequences go by, slowing down, and stop on the one drawn, which the page then shows. The class page shows that student with `HP 50/50`.
15. **A:** open the draw page of a student with HP in a second tab: it says there's nothing to draw. In the first tab, apply the `-50` HP behavior to that student. Without reloading, the second tab shows "Sortear".
16. **A:** on the "Histórico" of that student, the draw is listed as "Consequência: ...", with `+50 HP` and without "Reverter".
17. **A:** remove every consequence and take a student to zero HP again. The draw page says that there's nothing to draw and links to the list.
18. **A:** on the class page, click "Eventos". The default events are listed, each with its description and what it gives or takes ("Sem pontos" for one that only changes the rules). Click "Novo evento", type `-5` in "XP" and submit: "XP" asks for a value from 0. Fill in "Nome", `-5` in "HP" and `3` in "Moedas" and submit: values of both signs are accepted. Edit it and remove it.
19. **A:** on the class page, click "Sortear evento do dia", then "Sortear evento". The names of the events go by in large type, slowing down, and stop on the one drawn, which the page shows with its description, its values and how many students got them. For an event with values, a toast offers "Desfazer" for 15 seconds; an event without values has no toast.
20. **A:** with an event with values drawn, click "Desfazer" in the toast. The result reads "Desfeito: os pontos voltaram." and the class page shows the values as they were. Click "Sortear de novo" to draw another one.
21. **A:** on "Histórico", a drawn event is listed per student as "Evento do dia: ...", with "Reverter".
22. **A:** remove every event. The draw page says the class has no events and links to "Cadastrar evento".
23. **A:** on the class page, click "Poderes". The default powers are listed under "Guerreiro", "Mago" and "Curandeiro", each with its cost and "A partir do nível ...".
24. **A:** click "Novo poder", pick the character class of student B, fill in "Nome", "Custo em moedas" and "Nível mínimo", and submit. Edit it and save: the list shows the new values.
25. **B:** reload the class page. "Poderes" lists the powers of the character's class only, with "Moedas disponíveis" above them. A power below the minimum level shows "Disponível a partir do nível ...", one the coins don't cover shows "Moedas insuficientes" and the others have a "Usar poder" button.
26. **A:** click "Desativar" next to a power. It shows "Desativado" and the button turns into "Reativar". **B:** reload: the power is gone. **A:** click "Reativar", and it's back for B.
27. **A:** click "Remover" next to a power and confirm. It shows "Poder removido." and the power is gone for both.
28. **A:** apply a behavior that gives coins to student B (e.g. "Ajudou um colega"). **B:** without reloading, click "Usar poder" on a power the coins cover. It shows "Pedido enviado. Aguarde a resposta do professor.", the power shows "Pedido pendente", "Pedidos pendentes" lists it and "Moedas disponíveis" goes down by its cost, while the class page of A still shows the same coins.
29. **B:** click "Cancelar pedido". The coins are available again. Request the power once more.
30. **A:** without reloading the class page, the "Pedidos" button shows the count of pending requests. Click it: the request is listed with the student, the power, the cost and the date. Click "Aprovar" and confirm: it shows "Pedido aprovado. As moedas foram descontadas.", the class page shows the coins of B down by the cost and "Histórico" lists "Poder: ..." without "Reverter".
31. **B:** request a power again. **A:** click "Recusar" on "Pedidos": it shows "Pedido recusado. As moedas reservadas foram liberadas." and the coins of B don't change.
32. **B:** request a power. **A:** remove B from the class: the request leaves "Pedidos", and if B comes back through the join code the coins aren't reserved anymore.
33. **A:** on the class page, click "Recompensas". Under "Lista da turma", the default rewards are listed with their price and stock ("Sem limite de estoque" when blank).
34. **A:** click "Nova recompensa", fill in "Nome", type `5` in "Preço em moedas" and `1` in "Estoque (opcional)", and submit. Edit it and save: the list shows the new values.
35. **B:** reload the class page. "Loja" lists the rewards, with "Moedas disponíveis" above them, which already leave out the coins reserved by pending power requests (a note says how many when there are any). A reward the coins don't cover shows "Moedas insuficientes" and the others have a "Comprar" button; the new one shows "Última unidade". **A:** the list shows "1 unidade em estoque".
36. **B:** with enough coins (apply "Ajudou um colega" from A), click "Comprar" on the new reward and confirm. It shows "Recompensa comprada. Aguarde o professor entregar.", the coins go down by the price right away, the reward shows "Esgotada" and "Meus pedidos" lists it as "Aguardando entrega".
37. **A:** without reloading the class page, the "Entregas" button shows the count of pending orders. Click it, then "Cancelar" next to the order and confirm "Cancelar pedido": it shows "Pedido cancelado. As moedas voltaram para o aluno.". **B:** without reloading, the coins are back, the order shows "Cancelado, moedas devolvidas" and the reward has its unit back.
38. **B:** buy the reward again. **A:** click "Entregar" on "Entregas": it shows "Recompensa entregue." and B's order shows "Entregue". "Histórico" lists "Compra de recompensa: ..." and "Reembolso de recompensa: ...", without "Reverter".
39. **B:** buy a reward. **A:** remove B from the class: the order stays on "Entregas" with "Saiu da turma", and can still be delivered or canceled.
40. **B:** with the character chosen, reload the class page. "Itens" lists every item with a still preview of the character wearing it, its price and "Moedas disponíveis" above them. "Chapéu de mago" shows "Só para Mago" for a character of another class, and "Coroa" shows "Disponível a partir do nível 3" below that level.
41. **B:** with enough coins, click "Comprar" on "Bandana" and confirm. It shows "Item comprado. Ele é seu em todas as turmas.", the coins go down by the price right away, with a spinning coin and the price floating over the avatar of "Seu progresso" and the row shows "Comprado" with an "Equipar" button. "Ver histórico" lists "Compra de item: Bandana". **A:** "Histórico" lists it too, without "Reverter".
42. **B:** click "Equipar". The row shows "Equipado", the button turns into "Desequipar" and the avatar of "Seu progresso" and of the character form wears the bandana. Buy and equip another head item ("Chapéu de mago" as a mage at level 2, or "Coroa" at level 3): it takes the place of the bandana, while "Óculos redondos" stays next to either.
43. **B:** join a second class of A and choose a character there. "Itens" shows the bandana as "Comprado", without a price, ready to equip.
44. **A:** with B a mage wearing "Chapéu de mago", click "Trocar classe" on the roster and pick another class. **B:** reload: the hat left the character and shows "Só para Mago", and the other equipped items stay.
45. **A:** on "Recompensas", click "Fechar loja de itens": it reads "Fechada" and the button turns into "Abrir loja de itens". **B:** reload: "Itens" says the shop is closed, lists only the items B owns and still puts them on and takes them off. The second class keeps its shop open.
46. **A:** on the class page, click "Missões". "Rascunhos" and "Publicadas" are empty. Click "Nova missão": "Mapa" shows a preview of "Floresta", "Deserto" and "Neve", with "Floresta" chosen. Fill in "Nome", pick another map and submit: the mission page opens, saying it's a draft. Editing the mission keeps the map chosen.
47. **A:** click "Publicar missão": it shows "A missão ainda não tem objetivos.".
48. **A:** click "Novo objetivo", fill in "Nome", "História" and `20` in "XP da recompensa", type `5` in "HP tirado no atraso" and submit. "HP tirado no atraso" says to set the due date. Pick a date in "Prazo (opcional)" and submit: the objective is listed with the date, "Recompensa: +20 XP" and "Atraso: -5 HP".
49. **A:** create a second objective. Click "Subir" on it: it becomes the first one, and the focus stays on its "Descer". Edit an objective and save: the list shows the new values, in the same place.
50. **A:** click "Publicar missão": it shows "Missão publicada. Os alunos já podem vê-la." and the button is gone. Remove one objective; removing the last one shows that a published mission needs an objective.
51. **A:** click "Voltar às missões": the mission is under "Publicadas" with its count of objectives. Edit its name, then remove it and confirm: it shows "Missão removida." and the mission is gone.
52. **A:** create and publish a mission with an objective. On the mission page, "Concluir" appears next to each objective (a draft has none). Click it: the page lists the students of the class. Click "Concluir" without selecting anyone: it says to select a student. Select B and submit: it shows "...: concluído para 1 aluno." and B leaves the list. "Histórico" lists "Objetivo: ..." with the reward. Click "Reverter" on it and confirm: the "Concluir" page lists B again.
53. **A:** add a second objective to that mission. **B:** the class page shows "Missões" with the mission, "0/2 objetivos concluídos" and "Objetivo atual: ...". Click "Continuar": the mission page opens with "Seu progresso" and the objectives in order. The first one reads "Devolvido", with its story, due date, reward and "O professor devolveu este objetivo. Envie de novo.", since the reversal of step 52 returned it; the second one reads "Bloqueado" and shows only its name. Click "Enviar" without text (it asks for it), type a link without `http` (it rejects it), then fill in "O que você fez" and submit: it shows "Objetivo enviado. Aguarde a avaliação do professor.", the objective reads "Em avaliação" with what was sent, and the second one reads "Disponível" with its story. "Ver todas as missões" on the class page lists every published mission with its progress.
54. **A:** on the class page, "Entregas de missões" shows the count of pending submissions (the class of `pnpm db:seed` has one in each state). Click it: each submission shows the objective, the mission, the student, the text, the link (which opens in a new tab), the date and the reward.
55. **A:** click "Devolver" on one, submit without a comment (it asks for one), write a comment and submit: it shows "Entrega devolvida ao aluno com o seu comentário." and the row leaves. **B:** without reloading, the objective reads "Devolvido" with the comment and the form holds what B sent before; send it again. **A:** click "Aprovar" on it: it shows "Entrega aprovada. A recompensa foi lançada.", the row leaves and the class page shows the new XP of the student. **B:** without reloading, the objective reads "Concluído", the progress goes up and the avatar of "Seu progresso" floats the reward. A submission sent after the due date shows "Atrasada" with the penalty, and its approval also lists "Multa por atraso: ..." under the entry in "Histórico". Reversing that entry gives the penalty back, and the objective goes back to "Devolvido" for B.
56. **B:** the mission page shows the map above the objectives, with one numbered point per objective along the trail, colored by its state, B's character standing on the current one and the rest of the trail under fog. Once every objective is done the fog is gone and the character stands on the last point. On a phone the map scrolls sideways inside its frame, and on a screen at least 1536 px wide it shows at twice the size.
57. **A:** on the page of a published mission, click "Copiar missão". With no other active class, the page says so and links to "Nova turma". Create a second class and come back: the page lists it under "Turma" (neither the class of the mission nor an archived one). Click "Copiar" without picking one: it asks for the class. Pick the second class and submit: the copy opens in that class as a draft, with the same objectives in the same order, and "Entregas de missões" of the second class has none of them. Editing or removing an objective of the copy leaves the original as it was.

58. **A:** on the class page, click "Equipes", then "Nova equipe". Fill in "Nome da equipe" and submit: the team is listed with "Sem alunos". Edit its name and save.
59. **A:** on the class page, click "Trocar equipe" on the rows of B and of another student and pick the team: a toast confirms it and each row shows "Equipe: ...". The button only appears while the class has a team. "Equipes" now lists "2 alunos".
60. **B:** reload the class page. "Sua equipe" lists the teammate with the avatar, the level and the HP, but not B.
61. **A:** apply the `-50` HP behavior to B only. B's row shows "Sem HP" and the teammate's row shows `HP 40/50`. **B:** without reloading, "Sua equipe" shows the teammate's new HP. "Histórico" of the teammate lists "Dano de equipe: ... ficou sem HP", with `-10 HP` and without "Reverter".
62. **A:** apply the behavior to B again: B already has no HP, so the teammate keeps `HP 40/50`. Reverse the first entry from B's "Histórico": both get their HP back.
63. **A:** click "Trocar equipe" on B and pick "Sem equipe", then take B to zero HP: no one else loses HP. Remove the team and confirm: its students stay in the class without a team.

64. **A:** on the class page, click "Batalhas". The class starts without battles. Click "Nova batalha", fill in "Nome", type `0` in "HP do chefe" and submit: it asks for a value from 1. Type `10`, leave "XP da vitória" and "Moedas da vitória" blank and submit: "XP da vitória" asks for the XP or the coins. Type `30` in "XP da vitória" and submit: the battle opens with "Nenhuma pergunta".
65. **A:** click "Nova pergunta" and submit without filling anything: "Pergunta", "Opção 1" and "Resposta certa" show their errors. Fill in the question, `3` in "Opção 1", `4` in "Opção 3 (opcional)" and `3` in "Opção 4 (opcional)", pick "Opção 2" under "Resposta certa" and submit: "Opção 4" says it repeats another and "Resposta certa" asks for a filled option. Change "Opção 4" to `5`, pick "Opção 3" and submit: the question is listed with `3`, `4 (certa)` and `5`, without the blank one.
66. **A:** create two more questions, move the last one up with "Subir" (the focus stays on the moved row) and edit one: the form opens with the options in their fields and the right one picked. Remove a question and confirm: the others keep their order. "Voltar às batalhas" lists the battle with its HP, the reward and the count of questions. Edit the battle and remove it.
67. **A:** create a battle with `1` in "HP do chefe", `30` in "XP da vitória" and two questions, and click "Batalha ao vivo": it explains how the battle works and shows "Iniciar batalha". **B:** the class page has no "Entrar na batalha" yet.
68. **A:** click "Iniciar batalha". The projected screen shows the minotaur with `1/1 HP`, "Pergunta 1 de 2", the question with its options as `A)`, `B)`, ... and "0 de N alunos responderam" (pending students don't count). **B:** without reloading, "Entrar na batalha" appears on the class page. Click it, submit without picking an option (it asks for one), then pick a wrong option and click "Responder": the options show B's answer and the page says to wait. **A:** without reloading, the count goes up.
69. **A:** click "Revelar resposta": the right option is highlighted with the count of answers of each option, the screen says how many got it right, and the button turns into "Próxima pergunta". **B:** without reloading, the page shows the right option and "Você errou e perdeu 5 HP.", and "Seu progresso" loses 5 HP. "Histórico" lists "Erro na batalha: ..." without "Reverter" on A's side.
70. **A:** click "Próxima pergunta". **B:** pick the right option and answer. **A:** reveal it: the boss takes the hit, its HP reaches 0 and both screens show "Vitória! O chefe foi derrotado.", with the boss down. Every student who answered any question gets the XP of the battle ("Vitória na batalha: ...", reversible from A's history), and a student who never answered gets nothing.
71. **A:** click "Iniciar de novo", then "Encerrar batalha" and confirm: the screen shows "O chefe venceu desta vez." and nobody loses HP for the open question. Start a battle and, on another battle's "Batalha ao vivo", the page says another battle is running and links to it.

## 10. Progress, history and ranking

1. **B:** open the class page. "Seu progresso" shows the character moving in place, the class, the level, the coins and the XP and HP bars. Before choosing a character it shows the same values without the avatar.
2. **A:** apply a behavior to B that crosses a level (e.g. 100 XP). **B:** without reloading, the level goes up and the coins include the level bonus. A "Subiu de nível!" banner shows the new level over the page for a moment, without taking the focus, and the avatar of "Seu progresso" floats the XP and the coins.
3. **B:** click "Ver histórico". "Seu histórico" lists the behavior with its values, the level bonus and the date, without who applied it. **A:** reverse it from "Histórico". **B:** without reloading, the entry shows "Revertido em ..." and the values go back on the class page.
4. **A:** on the class page, click "Ranking". The students are listed by XP, with the position, the avatar, the level and the username (or the email, for a pending student). Students with the same XP share the position.
5. **B:** the class page has no "Ranking". **A:** click "Mostrar aos alunos": it reads "Visível" and the button turns into "Ocultar dos alunos". **B:** reload: "Ranking" lists the classmates with name, level and XP only, and B's own row shows "Você".
6. **A:** with a team in the class, "Ranking" also lists "Equipes por XP", with the sum of the XP of each team and its count of students. **B:** while the ranking is visible, "Ranking das equipes" lists the teams with their XP, and B's own team shows "Sua equipe".
7. **A:** click "Ocultar dos alunos". **B:** reload: both rankings are gone.
8. **A:** the ranking page reads "Temporada 1" with its start date. Click "Iniciar nova temporada" and confirm with "Iniciar temporada": "Temporada 2 iniciada." shows, the heading reads "Temporada 2" and every student has 0 XP in "Alunos por XP" (and every team in "Equipes por XP"), while the level stays. "Temporadas anteriores" lists "Temporada 1" with its dates and its final ranking. **B:** with the ranking visible, it reads "Ranking da temporada 2"; the level, XP bar and coins in "Seu progresso" didn't change.
9. **A:** award a behavior to B: only B's XP of the season goes up. Reverse in the history an entry from before the new season: neither ranking changes.
10. **B:** the class page shows "Conquistas" with "N de 7 desbloqueadas": each achievement has its name and condition, an unlocked one reads "Desbloqueada" and a locked one with a count shows its progress (e.g. "1/10"). **A:** reverse every positive behavior of B from "Histórico", or use a student without any, and apply one to B. **B:** without reloading, "Bom começo" reads "Desbloqueada" and "Exemplo da turma" goes up by one. **A:** reverse it from "Histórico": both go back. Approving every objective of a mission unlocks "Missão cumprida", a won battle "Caçador de chefes" and level 5 and 10 their own; "Inabalável" needs 30 days in a row without the HP reaching 0, counted from the enrollment or from when the HP came back.
11. **A:** with the sound on, click anywhere on the class page and apply a behavior to every student: a single power-up sound plays, however many students there are. A behavior that takes HP plays a hit, one that crosses a level plays a fanfare, and the draw result plays a chime. **B:** after a click on the class page, an award from A plays the same sounds over "Seu progresso", a refund of a reward order ("Cancelar" on "Entregas") plays a coin sound and a purchase plays nothing.
12. **A:** click the speaker button next to "Sair": the icon shows it muted, and no sound plays. Reload: it stays muted. Click it again to turn the sound back on. **B:** the student's header has the same button, with its own choice per browser.
13. Turn on "Reduce motion" in the system (or emulate `prefers-reduced-motion: reduce` in the browser's DevTools) and repeat the award and a draw: the numbers and the banner fade in and out without moving, the avatar stands still and the draw shows the result straight away.

## 11. Student picker and timer

1. **A:** on the class page, click "Sortear aluno", then "Sortear aluno" again. The names of the students go by in large type, slowing down, and stop on the one picked, which the page shows and announces. "Já sorteados" lists the student, with how many of the class were picked.
2. **A:** with "Não repetir alunos já sorteados" checked, click "Sortear de novo" until every student was picked: no student comes up twice. The next pick says that everyone had been picked and starts a new round, and the list holds only that student.
3. **A:** go back to the class page and return: the list is still there. Uncheck the option and reload: it stays unchecked, and a pick may repeat a student. Click "Recomeçar": the list is gone and the focus moves to "Sortear aluno". Close the tab, open the page in a new one: the list is empty.
4. **A:** on a class without students, the page says so and links to "Convidar alunos".
5. **A:** on the class page, click "Cronômetro". It shows `05:00`, with "5 min" selected under "Duração". Click "1 min", then "Iniciar": the time counts down and the button reads "Pausar". Click it: the time stops and the button reads "Continuar". Click "Reiniciar": it goes back to `01:00`.
6. **A:** type `0` in "Outro tempo, em minutos" and click "Definir": it asks for a whole number from 1 to 99. Type `2` and click "Definir": it shows `02:00`.
7. **A:** with the sound on, start a 1-minute countdown and switch to another tab. Come back after a minute: the time reads `00:00` in red, "Tempo esgotado!" shows and a sound played at the end.
8. **A:** click "Tela cheia": the time takes the whole screen, with the buttons below it. "Sair da tela cheia" (or Esc) brings the page back. On a browser without the Fullscreen API (Safari on the iPhone) the button isn't shown.

## 12. Class message board

1. **A:** on the class page, click "Mural". It reads "Fechado: só você vê o mural." **B:** the class page has no "Mural", and `/aluno/turmas/<id>/mural` shows "Página não encontrada".
2. **A:** click "Abrir mural": the text turns into "Aberto: ..." and the button into "Fechar mural". Click "Enviar" without text (it asks for the message), then post one: the field clears and the message shows on top with "Professor" and the date. A text with line breaks keeps them, and HTML or a link shows as plain text.
3. **B:** reload the class page and click "Mural": A's message is there. Post one: it shows on the right with "Você". **A:** without reloading, B's message shows up with B's avatar and name.
4. **B:** post several messages in a row: the sixth within a minute shows "Você enviou muitas mensagens seguidas." Wait a minute and it goes through again.
5. **A:** click "Silenciar" on one of B's messages: it turns into "Reativar". **B:** without reloading, the composer gives way to "O professor silenciou você nas mensagens da turma. Você ainda pode ler o mural.", and the messages stay listed. **A:** "Silenciar no mural" on B's row of the class page reads "Reativar no mural" too; click it. **B:** the composer comes back.
6. **B:** click "Remover" on one of B's own messages and confirm: it leaves the board, and A's messages have no "Remover". **A:** without reloading, the message stays, faded, with "Removida por ... em .... Os alunos não a veem mais." Remove another of B's messages: **B:** without reloading, it leaves B's board.
7. With more than 30 messages (`pnpm db:seed:awards` doesn't post any, so post them or insert them in the database), "Carregar anteriores" shows under the list and adds the older ones below without jumping to the top. Once there's nothing older, the link gives way to "Não há mensagens anteriores.".
8. **A:** click "Fechar mural". **B:** reload: the class page has no "Mural" again. **A:** the board and its messages are still there.

The discussion of an objective works with the board closed:

9. **A:** in a mission with at least two objectives, edit the first one, tick "Abrir a discussão aos alunos que chegarem a este objetivo" and save. The mission page shows "Discussão" under it; post a message there. It doesn't show on the class board.
10. **B:** open the mission (published): the first objective shows the discussion with A's message, and B posts one. **A:** without reloading, B's message shows up, with "Silenciar" and "Remover" as on the board. The second objective has no discussion for B while it's locked, even if A opened its discussion.
11. **A:** mute B from the board or the roster. **B:** without reloading, the discussion's composer gives way to "O professor silenciou você nas mensagens da turma. Você ainda pode ler a discussão." **A:** lift the mute.
12. **A:** edit the objective and clear the discussion checkbox: the mission page reads "A discussão está fechada. ..." instead of the composer, with the messages still listed. **B:** reload: "O professor fechou a discussão. Você ainda pode ler as mensagens." An objective whose discussion was never opened shows none.
13. With more than 30 messages in two discussions of the same mission, "Carregar anteriores" in one adds its older messages and takes the other back to its latest 30: only one discussion is expanded at a time.

## 13. Invite a student by email

Use a new private window for the invited student, since the invite signs them in.

1. **A:** on the class page, click "Convidar alunos", paste a line such as `Ana Souza, ana@example.com` and click "Enviar convites".
2. **A:** reload the class page. Ana is listed with "Convite pendente" and the email.
3. Open the invite email in Mailpit and open its link in the private window.
4. **Private window:** the page shows the generated username. Set a password, accept the terms and click "Criar senha".
5. **A:** reload the class page. Ana is now listed with the username.

## 14. Sign-in and password

- **Sign-in:** sign out and go to `/entrar`. A student signs in with either the email or the username, and a teacher with the email. A wrong password shows the same message as an unknown account.
- **Unverified email:** sign up without opening the link and try to sign in. It's rejected, Mailpit gets a new link and "Reenviar e-mail" appears below the form.
- **Resend the link:** after signing up (or the rejected sign-in above), "Reenviar e-mail" counts down 60 seconds before it can be clicked. Click it once it's enabled: Mailpit gets a new link and the countdown starts again. A pending student gets a new invite instead.
- **Password reset:** go to `/esqueci-a-senha`, click "Enviar link", open the link in Mailpit and set a new password.
- **Pending student:** request a password reset for a student who hasn't accepted their invite. Mailpit gets a new invite instead of a reset link.

## 15. Role areas

- **B:** open `/professor`. You're sent back to `/aluno`.
- **A:** open `/aluno`. You're sent back to `/professor`.
- **A:** open the address of a class created by another teacher. It shows "Página não encontrada" with a fallen warrior and a "Voltar ao início" link, which takes you back to `/professor`.
- Open an address that doesn't exist (e.g. `/rota-inexistente`). It shows the same page.
- To see the error page, stop the database (`docker compose -f src/infra/compose.yml stop database`) and reload `/professor`. It shows "Algo deu errado" with "Tentar de novo"; start the database again (`pnpm services:up`) and click "Tentar de novo" to get the dashboard back.
- Signed out, open `/professor` or `/aluno`. You're sent to `/entrar`.
- Signed out, open `/`. The landing page shows how XP, HP and coins work and the three character classes, each with its color under the name; "Sou professor" and "Sou aluno" lead to their sign-up pages, "Entrar" to `/entrar`, and the footer links to the terms, the privacy policy and the credits. Signed in, `/` sends you to your dashboard.

## 16. Sign-in methods

- **A:** click "Minha conta". "Formas de entrar" lists "Senha" as "Conectada", without "Desconectar", since it's the only one. Without the Google credentials that's the only row.
- With Google sign-in on, "Google" shows "Não conectado" and "Conectar". Click it and pick a Google account, under the same email or another: you come back with "Google conectado. Agora você também pode entrar com ele.", and signing out and in with "Continuar com o Google" opens the same account. Cancelling on Google's page comes back with "A conexão com o Google foi cancelada.", and a Google account already connected to another account with "Esta conta do Google já está conectada a outra conta.".
- With both connected, each row has "Desconectar". Disconnect the password and confirm: "Senha desconectada." shows, the other "Desconectar" is gone, and "Excluir conta" now opens a confirmation instead of asking for the password. "Esqueci minha senha" gives the account a password again; an account created with Google gets its first one the same way. More than 24 hours after signing in, disconnecting asks to sign in again.

## 17. Delete an account

Do this last, or with accounts created only for it (`pnpm db:seed:users 1 1`), since nothing comes back.

- **A:** on a class page, invite a new email. "Excluir conta" shows up next to that student only, not next to a student who joined by code. Click it and confirm: the student leaves the list, and the invite link from Mailpit no longer works.
- **B:** buy a reward with a limited stock, then click "Minha conta" in the header. The text says how many classes lose the progress and, if B posted on a board, how many messages go too. Type a wrong password and click "Excluir conta": "Senha incorreta." shows under the field. Type the right one: you land on `/entrar` with "Sua conta foi excluída.", and the email and username no longer sign in. **A:** the reward got its unit back, and the order is gone from "Entregas".
- **A:** click "Minha conta". The text counts the classes (archived ones too) and the students in them. Confirming with the password deletes the classes, and every student who joined them keeps the account, without those classes. A student A invited who never accepted the invite, and who isn't in another teacher's class, is deleted too.
- With Google sign-in on, an account created with Google has no password: "Excluir conta" opens a confirmation instead. More than 24 hours after signing in, it asks to sign in again.

## 18. Credits

- Open `/creditos` (also linked from the "Arte" section of `/termos`). Under "Personagens", three characters, a warrior, a mage and a healer, stand still in their first idle frame, and every LPC asset is listed below them with its authors, licenses and links. "Efeitos sonoros" credits jsfxr and the CC0 license of the sounds.
- Turn on reduced motion in the system (or emulate `prefers-reduced-motion` in the browser's dev tools) and reload. The three characters stand still.

## 19. Stop

Press `Ctrl+C` in the terminal to stop the app. The containers keep running; `pnpm services:stop` stops them and keeps the data, so the same accounts work next time.
