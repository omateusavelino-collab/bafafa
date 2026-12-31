// minigames/sintonia/palavras.js — escalas do minigame Sintonia. Uma por linha, em qualquer ordem: um lado|outro lado
PALAVRAS.sintonia = emLista(`
Frio|Quente
Barato|Caro
Feio|Bonito
Leve|Pesado
Inútil|Útil
Lento|Rápido
Silencioso|Barulhento
Chato|Divertido
Seguro|Perigoso
Ruim de comer|Delicioso
Antigo|Moderno
Pequeno|Gigante
Comum|Raro
Fácil|Difícil
Triste|Alegre
Mole|Duro
Seco|Molhado
Coisa de criança|Coisa de adulto
Coisa de pobre|Coisa de rico
Cheira mal|Cheira bem
Doce|Salgado
Saudável|Faz mal
Brega|Chique
Subestimado|Superestimado
Verão|Inverno
Dia|Noite
Realidade|Ficção
Fofo|Assustador
Vilão|Herói
Azar|Sorte
Tranquilo|Estressante
Básico|Luxo
Fraco|Forte
Redondo|Pontudo
Coisa de casa|Coisa de rua
Presente ruim|Presente ótimo
Ninguém conhece|Todo mundo conhece
Dura pouco|Dura para sempre
Desnecessário|Essencial
Falta de educação|Muito educado
Filme ruim|Filme ótimo
Música para dormir|Música para dançar
Sabor sem graça|Sabor forte
Trabalho leve|Trabalho pesado
Dá para fazer sozinho|Precisa de muita gente
Animal manso|Animal feroz
Lugar vazio|Lugar lotado
Lugar ruim para um encontro|Lugar perfeito para um encontro
Mentira boba|Mentira grave
Desculpa ruim|Desculpa perfeita
Café da manhã|Jantar
Come com a mão|Come com talher
Fácil de esconder|Difícil de esconder
Fácil de limpar|Difícil de limpar
Fácil de perder|Difícil de perder
Fácil de soletrar|Difícil de soletrar
Cabe no bolso|Não cabe em casa
Quebra fácil|Não quebra nunca
Medo bobo|Medo justo
Esporte parado|Esporte radical
Profissão tranquila|Profissão perigosa
Superpoder inútil|Superpoder incrível
Ruim no calor|Ótimo no calor
Ruim na chuva|Ótimo na chuva
Pouca gente gosta|Todo mundo gosta
Dá preguiça|Dá vontade
Se aprende em um dia|Leva a vida inteira
Vergonha leve|Vergonha eterna
Tecnologia velha|Tecnologia do futuro
Vai com tudo|Não combina com nada
Conversa leve|Conversa séria
Gasto bobo|Investimento
Discreto|Escandaloso
Normal na praia|Estranho na praia
Normal no trabalho|Estranho no trabalho
Se diz para a avó|Não se diz para a avó
Pior dia da semana|Melhor dia da semana
Viagem dos pesadelos|Viagem dos sonhos
`).map((p) => {
  const [a, b] = p.split('|');
  return { p, a, b };
});
