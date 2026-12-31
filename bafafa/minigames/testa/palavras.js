// minigames/testa/palavras.js — palavras do minigame Na testa. Uma por linha, separadas por tema.
PALAVRAS.testa = Object.entries({
  gente: `
Papai Noel
Cleópatra
Saci
Lobisomem
Drácula
Sereia
Pirata
Astronauta
Palhaço
Rei
Bruxa
Médico
Professora
Dentista
Bombeiro
Detetive
Ninja
Múmia
Chapeuzinho Vermelho
Robin Hood
Cinderela
Cupido
Sherlock Holmes
Dom Quixote
Curupira
Iara
Vampiro
Zumbi
Gênio da lâmpada
Juiz de futebol
Carteiro
Cozinheiro
Taxista
Sogra
Bebê
Noiva
Santos Dumont
Einstein
Napoleão
Dom Pedro I
`,
  bicho: `
Capivara
Tucano
Onça
Sapo
Elefante
Girafa
Pinguim
Tubarão
Polvo
Borboleta
Morcego
Papagaio
Tartaruga
Jacaré
Galinha
Vaca
Cavalo
Formiga
Abelha
Barata
Canguru
Camelo
Coruja
Golfinho
Baleia
Macaco
Leão
Rato
Pavão
Bicho-preguiça
`,
  coisa: `
Geladeira
Guarda-chuva
Violão
Bicicleta
Escova de dentes
Pizza
Travesseiro
Avião
Vulcão
Sorvete
Relógio
Espelho
Chinelo
Panela de pressão
Melancia
Foguete
Controle remoto
Pão de queijo
Mala
Cadeira de praia
Lua
Bola
Chuveiro
Tesoura
Brigadeiro
Micro-ondas
Semáforo
Óculos
Ventilador
Papel higiênico
`,
}).flatMap(([tema, l]) => emLista(l).map((p) => ({ p, tema })));
