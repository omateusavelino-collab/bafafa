// js/palavras.js — cartas dos minigames. Palavras novas entram no fim das listas.
// As de desenho e mímica somam-se ao baralho comum, em js/baralho.js.
const PALAVRAS = {
  desenho:
    `guarda-chuva,vulcão,churrasco,montanha-russa,girafa,pipoca,sereia,elevador,cacto,fogueira,helicóptero,polvo,bicicleta,farol,abacaxi,dentista,castelo,espantalho,skate,pirâmide,sorvete,aquário,mochila,dragão,violão,semáforo,ponte,caracol,foguete,rede de descanso,cachoeira,óculos escuros,liquidificador,trem,morcego,coroa,balão,pinguim,barraca,pizza,relógio de parede,tartaruga,chuveiro,arco-íris,robô,carrinho de mão,jacaré,banda de rock,lua de mel,engarrafamento,ventilador,papagaio,ilha deserta,xícara,teia de aranha,mapa do tesouro,karaokê,festa junina,geladeira,escada rolante`.split(
      ',',
    ),
  mimica:
    `escovar os dentes,pescar,andar de moto,trocar uma lâmpada,passar roupa,galinha,goleiro,tirar selfie,matar mosquito,dançar forró,fazer pão de queijo,canguru,astronauta,maquiagem,trocar pneu,surfar,nadar,caranguejo,maestro,tocar bateria,caminhar no vento forte,montar barraca,bebê aprendendo a andar,comer macarrão,abrir pote emperrado,elefante,garçom,cortar cebola,mágico,varrer a casa,levantar peso,dirigir ônibus,macaco,tirar leite da vaca,jogar vôlei,colocar lente de contato,gato tomando banho,piloto de avião,carregar sofá,acordar atrasado,pisar descalço em pecinha,procurar sinal de celular,estátua,jogar boliche,espirrar,soltar pipa,pinguim,passear com cachorro bravo,pintar parede,andar na corda bamba,comer pimenta,cabeleireiro,zumbi,lavar o carro,jogar sinuca,estourar pipoca,entrar na piscina gelada,perder a chave,fazer flexão,tocar sanfona`.split(
      ',',
    ),
  tabu: `Praia|areia,mar,sol,onda,biquíni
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
Mosquito|picar,inseto,zumbido,sangue,repelente`
    .split('\n')
    .map((l) => {
      const [p, x] = l.split('|');
      return { p, x: x.split(',') };
    }),
  // Na testa: listas por tema
  testa: Object.entries({
    gente: `Papai Noel,Cleópatra,Saci,Lobisomem,Drácula,Sereia,Pirata,Astronauta,Palhaço,Rei,Bruxa,Médico,Professora,Dentista,Bombeiro,Detetive,Ninja,Múmia,Chapeuzinho Vermelho,Robin Hood,Cinderela,Cupido,Sherlock Holmes,Dom Quixote,Curupira,Iara,Vampiro,Zumbi,Gênio da lâmpada,Juiz de futebol,Carteiro,Cozinheiro,Taxista,Sogra,Bebê,Noiva,Santos Dumont,Einstein,Napoleão,Dom Pedro I`,
    bicho: `Capivara,Tucano,Onça,Sapo,Elefante,Girafa,Pinguim,Tubarão,Polvo,Borboleta,Morcego,Papagaio,Tartaruga,Jacaré,Galinha,Vaca,Cavalo,Formiga,Abelha,Barata,Canguru,Camelo,Coruja,Golfinho,Baleia,Macaco,Leão,Rato,Pavão,Bicho-preguiça`,
    coisa: `Geladeira,Guarda-chuva,Violão,Bicicleta,Escova de dentes,Pizza,Travesseiro,Avião,Vulcão,Sorvete,Relógio,Espelho,Chinelo,Panela de pressão,Melancia,Foguete,Controle remoto,Pão de queijo,Mala,Cadeira de praia,Lua,Bola,Chuveiro,Tesoura,Brigadeiro,Micro-ondas,Semáforo,Óculos,Ventilador,Papel higiênico`,
  }).flatMap(([tema, l]) => l.split(',').map((p) => ({ p, tema }))),
  reversa:
    `praia,sogra,feriado,despertador,churrasco,ressaca,elevador,vizinho barulhento,segunda-feira,boleto,fila do banco,Carnaval,dentista,primeiro beijo,trânsito,formatura,piscina,fofoca,dieta,academia,festa surpresa,mosquito,wi-fi,aeroporto,lua de mel,promoção,condomínio,karaokê,chulé,guarda-roupa,feijoada,cinema,pastel de feira,mala perdida,sonâmbulo,cosquinha,rodízio de pizza,amigo secreto,tempestade,novela,sala de espera,espirro,café,padaria,pesadelo,acampamento,banho gelado,selfie,cachorro-quente,casamento,brigadeiro,rede,multa,carona,tatuagem,mudança,pão de queijo,videogame,museu,parque de diversões,farmácia,chave perdida,controle remoto,aniversário,montanha-russa,cartomante,rodoviária,palpite,saudade,gambiarra`.split(
      ',',
    ),
  // Agente secreto: palavras de até 10 letras
  agente:
    `praia,banco,chave,manga,folha,rede,gato,estrela,vela,coroa,ponte,rei,dama,torre,cavalo,nota,pena,planta,corrente,raiz,bateria,pilha,tela,linha,ponto,faca,garfo,prato,copo,leite,queijo,pão,bolo,sal,mel,limão,uva,coco,milho,arroz,sol,lua,nuvem,chuva,vento,neve,fogo,gelo,areia,pedra,ouro,prata,ferro,vidro,papel,livro,carta,selo,caneta,mapa,trem,barco,avião,carro,roda,moto,rua,praça,escola,igreja,castelo,hotel,circo,palco,filme,música,violão,tambor,dança,bola,gol,juiz,relógio,óculos,chapéu,bota,luva,anel,espelho,porta,janela,cama,mesa,sofá,escada,parede,telhado,jardim,flor,árvore,floresta,rio,lago,ilha,deserto,montanha,vulcão,leão,cobra,aranha,peixe,tubarão,baleia,sapo,coruja,rato,lobo,urso,abelha,pirata,bruxa,fantasma,robô,médico,polícia,ladrão,soldado,rainha,noiva,bebê,dente,olho,mão,coração,sangue,osso,cérebro,sonho,festa,natal,presente,segredo,tesouro,espada,foguete,planeta`.split(
      ',',
    ),
};
