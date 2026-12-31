// minigames/tabu/palavras.js — palavras do minigame Língua presa. Uma por linha: Palavra|cinco,proibidas,separadas,por,vírgula
PALAVRAS.tabu = emLista(`
Praia|areia,mar,sol,onda,biquíni
Café|xícara,preto,manhã,cafeína,açúcar
Futebol|bola,gol,time,campo,chute
Avião|voar,asa,piloto,aeroporto,céu
Aniversário|bolo,parabéns,vela,idade,festa
Cachorro|latir,animal,osso,gato,pet
Chuva|água,molhar,nuvem,guarda-chuva,tempo
Dentista|dente,boca,cárie,doutor,motorzinho
Escola|aluno,professor,aula,estudar,prova
Pizza|queijo,fatia,massa,italiana,redonda
Celular|telefone,ligar,tela,aplicativo,mensagem
Natal|dezembro,presente,árvore,Noel,ceia
Carnaval|fantasia,samba,bloco,fevereiro,desfile
Geladeira|frio,cozinha,comida,porta,gelo
Casamento|noiva,igreja,aliança,festa,véu
Elevador|subir,andar,prédio,botão,escada
Dinheiro|pagar,nota,banco,moeda,rico
Churrasco|carne,brasa,espeto,domingo,grelha
Biblioteca|livro,ler,silêncio,estante,emprestar
Vulcão|lava,erupção,montanha,fogo,cratera
Espelho|reflexo,ver,vidro,banheiro,imagem
Sorvete|gelado,casquinha,sabor,palito,verão
Travesseiro|cama,dormir,cabeça,fronha,macio
Fantasma|assustar,lençol,morto,espírito,assombração
Futuro|amanhã,passado,tempo,depois,presente
Mochila|costas,escola,carregar,bolsa,alça
Abelha|mel,picar,inseto,ferrão,colmeia
Internet|rede,site,wi-fi,computador,navegar
Pirata|navio,tesouro,papagaio,gancho,mar
Sono|dormir,cansado,cama,noite,bocejo
Girafa|pescoço,animal,alta,África,manchas
Feijoada|feijão,preto,porco,sábado,arroz
Óculos|enxergar,lente,olho,rosto,grau
Semáforo|verde,vermelho,trânsito,parar,carro
Banana|fruta,amarela,macaco,casca,cacho
Novela|televisão,capítulo,ator,noite,vilã
Segredo|contar,guardar,ninguém,esconder,saber
Camelo|deserto,corcova,animal,água,areia
Barbeiro|cabelo,cortar,barba,tesoura,salão
Lua|céu,noite,cheia,astronauta,sol
Preguiça|descansar,animal,lento,sofá,vontade
Mala|viagem,roupa,rodinha,aeroporto,levar
Pipoca|milho,cinema,estourar,panela,sal
Vizinho|lado,casa,porta,morar,barulho
Bicicleta|pedal,roda,andar,capacete,guidão
Karaokê|cantar,microfone,música,palco,letra
Fila|esperar,pessoas,atrás,banco,furar
Mosquito|picar,inseto,zumbido,sangue,repelente
`).map((l) => {
  const [p, x] = l.split('|');
  return { p, x: x.split(',') };
});
