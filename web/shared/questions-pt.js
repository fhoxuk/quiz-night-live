// Banco de perguntas em português de Portugal. O mesmo formato de questions.js:
//   MC     nível|tema|pergunta|CERTA|errada|errada|errada        (níveis: 1 = 5-8, 2 = 9-12, 3 = 13-17, 4 = adultos)
//   TF     nível|tema|afirmação|T ou F
//   NUM    nível|tema|pergunta|número|unidade
//   ORDER  nível|tema|instrução|primeiro;segundo;terceiro;quarto
//   EMOJI  nível|tipo|emojis|CERTA|errada|errada|errada
const BANK_PT = {};

BANK_PT.MC = `
// ---------- Cultura geral
1|gen|De que cor é o céu num dia de sol?|Azul|Verde|Vermelho|Roxo
1|gen|Que cor obténs se misturares vermelho com amarelo?|Laranja|Verde|Roxo|Castanho
1|gen|Que cor obténs se misturares azul com amarelo?|Verde|Laranja|Cor-de-rosa|Cinzento
1|gen|Que forma tem três lados?|Triângulo|Quadrado|Círculo|Retângulo
1|gen|Quantos dias tem uma semana?|7|5|10|12
1|gen|O que se calça nos pés?|Sapatos|Luvas|Chapéus|Cachecóis
1|gen|De que cor costumam ser os carros dos bombeiros em Portugal?|Vermelhos|Azuis|Verdes|Cor-de-rosa
1|gen|Quem traz as cartas a casa?|O carteiro|O piloto|O cozinheiro|O agricultor
1|gen|Com que se corta papel?|Tesoura|Colher|Pente|Pincel
12|gen|Que estação vem depois do inverno?|Primavera|Verão|Outono|Inverno outra vez
12|gen|Quantos meses tem um ano?|12|10|11|13
12|gen|Que dia vem depois de sexta-feira?|Sábado|Quinta-feira|Domingo|Segunda-feira
12|gen|De que cores é a bandeira de Portugal, além do escudo?|Verde e vermelha|Azul e branca|Amarela e vermelha|Verde e amarela
12|gen|Em que mês se festeja o Natal?|Dezembro|Novembro|Janeiro|Outubro
2|gen|Quantos lados tem um hexágono?|6|5|7|8
2|gen|Que número de telefone se marca em Portugal numa emergência?|112|118|115|911
2|gen|O que se festeja em Portugal no dia 25 de Abril?|O Dia da Liberdade|O Dia da República|O Dia de Portugal|O Dia do Trabalhador
2|gen|Que mês tem menos dias?|Fevereiro|Abril|Junho|Novembro
23|gen|Que figura costuma estar pintada nos barros de Barcelos?|Um galo|Um leão|Um golfinho|Um cavalo
23|gen|O que festeja a cidade do Porto na noite de 23 para 24 de junho?|O São João|O Santo António|O São Pedro|O Carnaval
23|gen|Que moeda se usava em Portugal antes do euro?|O escudo|A peseta|O franco|A lira
23|gen|O que se costuma dar na noite de São João, no Porto, na cabeça dos outros?|Marteladas de plástico|Beliscões|Pancadinhas com um jornal|Sopros de trombone
3|gen|Que detetive famoso vivia no número 221B de Baker Street?|Sherlock Holmes|Hercule Poirot|Miss Marple|Inspetor Clouseau
3|gen|Como se chamam as peças de cerâmica pintadas que cobrem muitas paredes em Portugal?|Azulejos|Telhas|Vitrais|Tijolos
3|gen|Quantos zeros tem um milhão?|6|5|7|9
3|gen|Que metal é líquido à temperatura ambiente?|Mercúrio|Ferro|Chumbo|Prata
34|gen|Que material é retirado do sobreiro?|Cortiça|Borracha|Resina|Algodão
34|gen|Quem é o santo padroeiro da cidade de Lisboa?|São Vicente|Santo António|São João|São Jorge
34|gen|Como se chamam os barcos típicos do Porto que levavam o vinho?|Rabelos|Moliceiros|Faluas|Caravelas
34|gen|Que cidade portuguesa é conhecida pelos barcos moliceiros?|Aveiro|Faro|Setúbal|Braga
4|gen|Que prémio recebeu José Saramago em 1998?|O Nobel da Literatura|O Nobel da Paz|O Prémio Camões|O Pulitzer
4|gen|Quem recebeu o Prémio Nobel da Medicina em 1949?|Egas Moniz|Ricardo Jorge|Sobral Cid|Miguel Bombarda
4|gen|Que arquiteto português desenhou a pala do Pavilhão de Portugal, na Expo 98?|Álvaro Siza Vieira|Eduardo Souto de Moura|Gonçalo Byrne|Tomás Taveira
4|gen|Que organização tem a sede no edifício de Nova Iorque junto ao East River?|As Nações Unidas|A NATO|A Interpol|A União Europeia

// ---------- Animais e natureza
1|ani|Que som faz a vaca?|Muu|Ão-ão|Quá-quá|Mé
1|ani|Que animal tem o pescoço muito comprido?|A girafa|O elefante|O leão|O pinguim
1|ani|O que fazem as abelhas?|Mel|Leite|Pão|Doce de morango
1|ani|Que animal diz "quá-quá"?|O pato|O gato|O porco|O cavalo
1|ani|Quantas patas tem um cão?|4|2|6|8
1|ani|Que animal é o rei da selva?|O leão|A zebra|O macaco|O hipopótamo
1|ani|Como se chama o bebé da galinha?|Pintainho|Bezerro|Cachorro|Leitão
1|ani|Que animal tem riscas pretas e brancas?|A zebra|O leão|O urso|A raposa
1|ani|Em que é que se transforma uma lagarta?|Numa borboleta|Numa abelha|Numa aranha|Numa rã
1|ani|Que animal tem uma tromba?|O elefante|A girafa|O crocodilo|O camelo
1|ani|Que animal leva o filho numa bolsa?|O canguru|O urso|O tigre|O cavalo
12|ani|O que comem quase sempre os pandas?|Bambu|Peixe|Carne|Cenouras
12|ani|Como se chama o bebé da ovelha?|Borrego|Cabrito|Leitão|Potro
12|ani|Que ave não voa e nada muito bem?|O pinguim|A águia|O papagaio|A andorinha
12|ani|Quantas patas tem uma aranha?|8|6|10|4
12|ani|Que ave faz grandes ninhos nas chaminés e postes do Alentejo?|A cegonha|O pinguim|O pavão|A avestruz
2|ani|Qual é o animal terrestre mais rápido?|A chita|O leão|O cavalo|A lebre
2|ani|Qual é o maior animal do mundo?|A baleia-azul|O elefante|O tubarão-baleia|A girafa
2|ani|Como se chama um animal que só come plantas?|Herbívoro|Carnívoro|Omnívoro|Insetívoro
2|ani|Que animal muda de cor para se camuflar?|O camaleão|O coelho|O cavalo|O pato
2|ani|Que felino selvagem raro vive no sul de Portugal?|O lince-ibérico|O tigre|O leopardo|O puma
2|ani|O morcego é…|Um mamífero|Uma ave|Um réptil|Um inseto
23|ani|Que raça de cão portuguesa é conhecida por nadar muito bem?|O cão de água|O pastor alemão|O caniche|O podengo
23|ani|Que cavalo é uma raça típica de Portugal?|O lusitano|O árabe|O frísio|O mustangue
23|ani|Quantos corações tem um polvo?|3|1|2|8
23|ani|Que animais podes observar em liberdade no estuário do Sado?|Golfinhos|Focas|Pinguins|Crocodilos
3|ani|Como se chama o processo que as plantas usam para fazer alimento com a luz do sol?|Fotossíntese|Respiração|Germinação|Evaporação
3|ani|Que ave põe o maior ovo?|A avestruz|A águia|O ganso|O condor
3|ani|Como se chama um grupo de lobos?|Alcateia|Cardume|Manada|Enxame
3|ani|Como se chama um grupo de peixes?|Cardume|Rebanho|Matilha|Bando
34|ani|Que floresta da Madeira é Património Mundial da UNESCO?|A Laurissilva|O Pinhal de Leiria|A Mata do Buçaco|A Peneda-Gerês
34|ani|Qual é o único parque nacional português?|Peneda-Gerês|Serra da Estrela|Arrábida|Ria Formosa
34|ani|Que burro é uma raça protegida do nordeste de Portugal?|O burro de Miranda|O burro de Sintra|O burro do Pico|O burro de Beja
4|ani|Qual destes animais põe ovos?|O ornitorrinco|O coala|O morcego|O golfinho
4|ani|Qual é a árvore nacional de Portugal?|O sobreiro|O pinheiro-manso|A oliveira|O castanheiro

// ---------- Ciência e corpo
1|sci|Com que parte do corpo cheiras?|O nariz|As orelhas|Os joelhos|Os cotovelos
1|sci|Quantos dedos tens numa mão?|5|4|6|10
1|sci|O que acontece ao gelo quando aquece?|Derrete|Fica maior|Fica azul|Voa
1|sci|Com que é que ouves?|As orelhas|Os olhos|A boca|Os pés
1|sci|O que cai das nuvens quando chove?|Água|Areia|Leite|Folhas
1|sci|O que é que o íman atrai?|Ferro|Madeira|Papel|Plástico
12|sci|Que parte do corpo bombeia o sangue?|O coração|O estômago|Os pulmões|O joelho
12|sci|Que gás precisamos de respirar?|Oxigénio|Hélio|Fumo|Vapor
12|sci|Quantos sentidos se costuma dizer que temos?|5|3|7|10
12|sci|Que instrumento serve para medir a temperatura?|O termómetro|A régua|A balança|O relógio
2|sci|A quantos graus ferve a água, ao nível do mar?|100|50|80|200
2|sci|A quantos graus gela a água?|0|10|−50|100
2|sci|Que órgão usas para pensar?|O cérebro|O fígado|O coração|O rim
2|sci|Como se chama a força que nos puxa para o chão?|Gravidade|Magnetismo|Eletricidade|Fricção
2|sci|Quais são os três estados mais comuns da água?|Sólido, líquido e gasoso|Quente, frio e morno|Doce, salgado e azedo|Mar, rio e lago
23|sci|Qual é o maior órgão do corpo humano?|A pele|O fígado|O coração|O cérebro
23|sci|Qual é o osso mais comprido do corpo?|O fémur|O rádio|A tíbia|O úmero
23|sci|O que estuda um botânico?|As plantas|As estrelas|Os ossos|As rochas
23|sci|Que vitamina o corpo produz com a ajuda do sol?|Vitamina D|Vitamina C|Vitamina A|Vitamina B12
3|sci|Qual é a fórmula química da água?|H2O|CO2|O2|NaCl
3|sci|Que gás as plantas absorvem do ar para a fotossíntese?|Dióxido de carbono|Oxigénio|Hélio|Hidrogénio
3|sci|Que parte da célula contém o ADN, nas plantas e animais?|O núcleo|A membrana|A parede|O citoplasma
3|sci|Quem propôs a teoria da relatividade?|Albert Einstein|Isaac Newton|Galileu|Marie Curie
3|sci|Qual é o símbolo químico do ouro?|Au|Ag|Ou|Fe
3|sci|O que mede um sismógrafo?|Os sismos|O vento|A chuva|O som
34|sci|Quantos ossos tem, em geral, um adulto?|206|150|300|412
34|sci|Que cientista descobriu a penicilina?|Alexander Fleming|Louis Pasteur|Robert Koch|Edward Jenner
34|sci|Qual é o elemento mais abundante no Universo?|Hidrogénio|Oxigénio|Carbono|Ferro
34|sci|Que aparelho Galileu usou para ver as luas de Júpiter?|Uma luneta|Um microscópio|Um radar|Um satélite
4|sci|Qual é o tipo de sangue conhecido como dador universal?|O negativo|AB positivo|A positivo|B negativo
4|sci|Que cientista foi a primeira pessoa a ganhar dois Prémios Nobel?|Marie Curie|Albert Einstein|Linus Pauling|Niels Bohr
4|sci|Qual é a unidade de resistência elétrica?|Ohm|Volt|Ampere|Watt
4|sci|Que órgão produz a insulina?|O pâncreas|O fígado|O baço|O rim

// ---------- Espaço
1|space|O que vês brilhar no céu à noite?|Estrelas|Peixes|Flores|Carros
1|space|Em que planeta vivemos?|Terra|Marte|Júpiter|Saturno
1|space|Que nome damos a quem viaja no espaço?|Astronauta|Padeiro|Mergulhador|Bombeiro
1|space|O que nos dá luz e calor durante o dia?|O Sol|A Lua|Marte|Uma nuvem
1|space|Em que é que os astronautas viajam para o espaço?|Num foguetão|Num barco|Num comboio|Numa bicicleta
1|space|Que forma tem a Terra?|Parecida com uma bola|Um quadrado|Um triângulo|Uma estrela
12|space|A que planeta chamam o planeta vermelho?|Marte|Vénus|Neptuno|Mercúrio
12|space|Que planeta é famoso pelos seus grandes anéis?|Saturno|Marte|Terra|Vénus
12|space|O que anda à volta da Terra?|A Lua|O Sol|Marte|Saturno
2|space|Quantos planetas tem o Sistema Solar?|8|7|9|12
2|space|Qual é o maior planeta do Sistema Solar?|Júpiter|Saturno|Terra|Neptuno
2|space|Qual é o planeta mais perto do Sol?|Mercúrio|Vénus|Terra|Marte
2|space|O que é o Sol?|Uma estrela|Um planeta|Uma lua|Um cometa
2|space|Quanto tempo demora a Terra a dar uma volta ao Sol?|Um ano|Um dia|Um mês|Uma semana
23|space|Quem foi a primeira pessoa a pisar a Lua?|Neil Armstrong|Buzz Aldrin|Iuri Gagarin|Michael Collins
23|space|Como se chama a nossa galáxia?|Via Láctea|Andrómeda|Orion|Sombrero
23|space|Qual é o planeta mais quente do Sistema Solar?|Vénus|Mercúrio|Marte|Júpiter
23|space|O que é um eclipse do Sol?|A Lua passa à frente do Sol|O Sol apaga-se|A Terra para|Uma nuvem tapa o Sol
3|space|Em que ano chegaram os primeiros seres humanos à Lua?|1969|1959|1975|1981
3|space|Quem foi o primeiro ser humano no espaço?|Iuri Gagarin|Neil Armstrong|John Glenn|Alan Shepard
3|space|Que planeta roda praticamente deitado de lado?|Urano|Marte|Terra|Saturno
3|space|Que planeta-anão deixou de ser considerado planeta em 2006?|Plutão|Ceres|Éris|Titã
3|space|Como se chama o telescópio espacial lançado em 1990?|Hubble|Galileu|Voyager|Apollo
34|space|Quanto tempo demora, mais ou menos, a luz do Sol a chegar à Terra?|8 minutos|8 segundos|8 horas|8 dias
34|space|Qual é a maior lua de Saturno?|Titã|Europa|Io|Fobos
34|space|Que nome se dá ao ponto sem retorno de um buraco negro?|Horizonte de eventos|Órbita baixa|Cauda|Zénite
34|space|Quem foi a primeira mulher no espaço?|Valentina Tereshkova|Sally Ride|Mae Jemison|Peggy Whitson
4|space|Como se chama a galáxia grande mais próxima da nossa?|Andrómeda|Triângulo|Sombrero|Cata-vento
4|space|Que missão levou os primeiros humanos à superfície da Lua?|Apollo 11|Apollo 8|Apollo 13|Gemini 4
4|space|Como se chama a estrela mais próxima do Sol?|Próxima Centauri|Sírio|Polar|Betelgeuse

// ---------- Geografia
1|geo|Em que país fica Lisboa?|Portugal|França|Brasil|Itália
1|geo|O que é que o mar tem, que a água da torneira não tem?|Sal|Açúcar|Leite|Tinta
1|geo|Onde é que há muita areia e quase nunca chove?|No deserto|Na selva|No Polo Norte|No fundo do mar
1|geo|O que é uma ilha?|Terra com água à volta|Uma montanha alta|Um rio grande|Uma cidade pequena
1|geo|Em que lugar faz muito frio e há muito gelo?|No Polo Sul|No deserto|No Algarve|No Brasil
1|geo|Que língua se fala no Brasil?|Português|Espanhol|Inglês|Chinês
12|geo|Qual é a capital de Portugal?|Lisboa|Porto|Coimbra|Faro
12|geo|Que país faz fronteira com Portugal?|Espanha|França|Itália|Marrocos
12|geo|Que oceano banha Portugal?|Atlântico|Pacífico|Índico|Ártico
12|geo|Em que região de Portugal ficam Faro e Albufeira?|Algarve|Minho|Alentejo|Açores
2|geo|Qual é a capital de Espanha?|Madrid|Barcelona|Sevilha|Lisboa
2|geo|Qual é a capital de França?|Paris|Lyon|Londres|Bruxelas
2|geo|Que rio passa em Lisboa?|Tejo|Douro|Mondego|Guadiana
2|geo|Que rio passa no Porto?|Douro|Tejo|Sado|Minho
2|geo|Quantas ilhas tem o arquipélago dos Açores?|9|5|7|12
2|geo|Em que continente fica o Egito?|África|Ásia|Europa|Oceânia
2|geo|Qual é a capital da Madeira?|Funchal|Ponta Delgada|Horta|Machico
23|geo|Qual é a montanha mais alta de Portugal?|O Pico|A Serra da Estrela|O Marão|O Gerês
23|geo|Qual é a capital de Itália?|Roma|Milão|Veneza|Nápoles
23|geo|Qual é o maior oceano do mundo?|Pacífico|Atlântico|Índico|Ártico
23|geo|Que cidade é famosa pela sua universidade antiga, junto ao Mondego?|Coimbra|Aveiro|Leiria|Viseu
23|geo|Em que cidade fica a Torre dos Clérigos?|Porto|Lisboa|Braga|Évora
3|geo|Qual é a capital da Austrália?|Camberra|Sydney|Melbourne|Perth
3|geo|Qual é a capital do Brasil?|Brasília|Rio de Janeiro|São Paulo|Salvador
3|geo|Que rio atravessa o Egito?|Nilo|Amazonas|Congo|Danúbio
3|geo|Qual é o maior país do mundo em área?|Rússia|Canadá|China|Brasil
3|geo|Qual é a capital de Angola?|Luanda|Maputo|Praia|Bissau
3|geo|Que cabo é o ponto mais ocidental de Portugal continental?|Cabo da Roca|Cabo de São Vicente|Cabo Espichel|Cabo Carvoeiro
3|geo|Em que cidade fica o Templo Romano conhecido como Templo de Diana?|Évora|Beja|Braga|Tomar
34|geo|Qual é a capital de Moçambique?|Maputo|Luanda|Beira|Nampula
34|geo|Em que ilha dos Açores fica a cidade de Angra do Heroísmo?|Terceira|São Miguel|Faial|Pico
34|geo|Que país tem mais habitantes de língua portuguesa?|Brasil|Portugal|Angola|Moçambique
34|geo|Que rio nasce em Portugal, na Serra da Estrela?|Mondego|Tejo|Douro|Guadiana
4|geo|Qual é a capital de Cabo Verde?|Praia|Mindelo|Espargos|Bissau
4|geo|Qual destes países NÃO tem saída para o mar?|Suíça|Croácia|Bélgica|Polónia
4|geo|Que estreito separa Espanha de Marrocos?|Gibraltar|Bósforo|Messina|Magalhães
4|geo|Qual é a capital de Timor-Leste?|Díli|Baucau|Jacarta|Darwin

// ---------- História
1|his|Que animais enormes viveram há milhões de anos?|Dinossauros|Robôs|Dragões|Unicórnios
1|his|Onde viviam os reis e as rainhas?|Em castelos e palácios|Em submarinos|Em naves espaciais|Em árvores
1|his|O que usava um cavaleiro para se proteger?|Uma armadura|Um pijama|Um fato de banho|Um avental
1|his|O que usa um rei na cabeça?|Uma coroa|Um capacete de mota|Uma touca|Uma panela
1|his|Onde guardavam os piratas o tesouro nas histórias?|Num baú|Num frigorífico|Numa mochila|Num micro-ondas
12|his|Em que país foram construídas as pirâmides de Gizé?|Egito|Portugal|China|Brasil
12|his|Que meio de transporte puxado por cavalos se usava antes dos carros?|A carruagem|O avião|O metro|A trotinete
12|his|Quem foi o primeiro rei de Portugal?|D. Afonso Henriques|D. Dinis|D. Manuel I|D. João V
12|his|Em que navegavam os portugueses na época dos Descobrimentos?|Em caravelas|Em submarinos|Em lanchas a motor|Em cruzeiros
2|his|Que navegador português chegou à Índia por mar?|Vasco da Gama|Cristóvão Colombo|Marco Polo|James Cook
2|his|Que povo construiu o Coliseu?|Os romanos|Os gregos|Os vikings|Os egípcios
2|his|Que navegador português chegou ao Brasil em 1500?|Pedro Álvares Cabral|Vasco da Gama|Bartolomeu Dias|Gil Eanes
2|his|Como se chamavam os reis do antigo Egito?|Faraós|Imperadores|Czares|Sultões
2|his|Que cidade é conhecida como o berço de Portugal?|Guimarães|Lisboa|Faro|Setúbal
23|his|Que flor se tornou símbolo da Revolução de 25 de Abril?|O cravo|A rosa|O girassol|A tulipa
23|his|Em que ano foi o 25 de Abril?|1974|1964|1984|1910
23|his|Que catástrofe destruiu Lisboa em 1755?|Um terramoto|Uma erupção|Uma guerra|Uma tempestade de neve
23|his|Quem dobrou o Cabo da Boa Esperança em 1488?|Bartolomeu Dias|Vasco da Gama|Fernão de Magalhães|Diogo Cão
3|his|Que português começou a primeira volta ao mundo por mar?|Fernão de Magalhães|Vasco da Gama|Pedro Álvares Cabral|Gil Eanes
3|his|Em que ano foi implantada a República em Portugal?|1910|1820|1926|1974
3|his|Em que batalha, em 1385, Portugal venceu Castela?|Aljubarrota|Alcácer Quibir|Ourique|São Mamede
3|his|Que muro caiu em 1989?|O Muro de Berlim|A Muralha da China|O Muro das Lamentações|A Muralha de Adriano
3|his|Que rei mandou plantar o Pinhal de Leiria, segundo a tradição popular?|D. Dinis|D. Sebastião|D. Carlos|D. Pedro IV
3|his|Que rei desapareceu na batalha de Alcácer Quibir?|D. Sebastião|D. João I|D. Manuel I|D. Afonso III
34|his|Quem dirigiu a reconstrução de Lisboa depois do terramoto de 1755?|O Marquês de Pombal|O Infante D. Henrique|O Duque de Bragança|Luís de Camões
34|his|Em que ano entrou Portugal na Comunidade Económica Europeia?|1986|1976|1992|1999
34|his|Que navio afundou depois de bater num icebergue em 1912?|O Titanic|O Lusitânia|O Vasa|O Bismarck
34|his|Quem é a rainha da história de amor com D. Pedro, "coroada depois de morta"?|Inês de Castro|Leonor Teles|Filipa de Lencastre|Catarina de Bragança
4|his|Quem foi o último rei de Portugal?|D. Manuel II|D. Carlos I|D. Luís I|D. Miguel
4|his|Em que ano recuperou Portugal a independência de Espanha?|1640|1580|1668|1755
4|his|Que tratado dividiu o mundo entre Portugal e Castela em 1494?|Tordesilhas|Methuen|Windsor|Zamora
4|his|Que rainha portuguesa é associada ao Milagre das Rosas?|Santa Isabel|D. Maria I|D. Maria II|Leonor de Avis
4|his|Que capitão comandou a coluna que saiu de Santarém no 25 de Abril?|Salgueiro Maia|Otelo Saraiva de Carvalho|Vasco Lourenço|Melo Antunes

// ---------- Cinema e TV
1|ent|De que cor é o Shrek?|Verde|Azul|Vermelho|Amarelo
1|ent|Que animal é a Porquinha Peppa?|Um porco|Um gato|Um cão|Um pato
1|ent|Em que filme a Elsa canta e faz gelo?|Frozen|Vaiana|Brave|Encanto
1|ent|Como se chama o cowboy de Toy Story?|Woody|Buzz|Rex|Andy
1|ent|Que animal é o Nemo?|Um peixe|Um tubarão|Uma tartaruga|Um caranguejo
1|ent|Onde vive o SpongeBob?|Num ananás no fundo do mar|Numa árvore|Num castelo|Na Lua
1|ent|De que cor são os Estrunfes?|Azuis|Verdes|Vermelhos|Amarelos
12|ent|O que perdeu a Cinderela no baile?|Um sapato|A coroa|O colar|Uma luva
12|ent|Que animal é o Simba?|Um leão|Um tigre|Um macaco|Um urso
12|ent|Como se chama o boneco de neve de Frozen?|Olaf|Sven|Kristoff|Hans
12|ent|O que cresce no Pinóquio quando ele mente?|O nariz|As orelhas|Os pés|O cabelo
12|ent|De que cor são os Minions?|Amarelos|Azuis|Verdes|Cor-de-laranja
2|ent|Como se chama a escola de Harry Potter?|Hogwarts|Nárnia|Beauxbatons|Hogsmeade
2|ent|Qual é a identidade secreta do Homem-Aranha?|Peter Parker|Bruce Wayne|Clark Kent|Tony Stark
2|ent|Em que cidade cozinha o rato de Ratatui?|Paris|Roma|Lisboa|Londres
2|ent|Que super-herói usa um martelo chamado Mjölnir?|Thor|Hulk|Homem de Ferro|Capitão América
2|ent|Quantos anões há na história da Branca de Neve?|7|5|6|8
23|ent|Quem é o pai de Luke Skywalker?|Darth Vader|Obi-Wan Kenobi|Yoda|Han Solo
23|ent|Em que filme um menino é esquecido em casa no Natal?|Sozinho em Casa|O Grinch|Polar Express|Elf
23|ent|Que herói protege a cidade de Gotham?|Batman|Super-Homem|Homem-Aranha|Flash
23|ent|Como se chama o melhor amigo de Astérix?|Obélix|Panoramix|Ideiafix|Tintim
3|ent|Que filme conta a história de Jack e Rose num navio?|Titanic|Avatar|Piratas das Caraíbas|Tubarão
3|ent|Quem realizou E.T. e Parque Jurássico?|Steven Spielberg|James Cameron|George Lucas|Tim Burton
3|ent|Como se chama a série em que se luta pelo Trono de Ferro?|A Guerra dos Tronos|Vikings|The Witcher|Roma
3|ent|Em que cidade vivem Os Simpsons?|Springfield|Quahog|South Park|Bedrock
3|ent|Que ator faz de Capitão Jack Sparrow?|Johnny Depp|Orlando Bloom|Brad Pitt|Tom Cruise
3|ent|De que país é originária a série Squid Game?|Coreia do Sul|Japão|China|Tailândia
34|ent|Que ator foi o protagonista de "A Canção de Lisboa", de 1933?|Vasco Santana|António Silva|Ribeirinho|Raul Solnado
34|ent|Que comédia portuguesa de 1942 mostra uma vila operária lisboeta em festa de Santo António?|O Pátio das Cantigas|A Canção de Lisboa|Aldeia da Roupa Branca|O Leão da Estrela
34|ent|Em que série um professor de química começa a fabricar droga?|Breaking Bad|Narcos|Ozark|Dexter
34|ent|Quem realizou Pulp Fiction?|Quentin Tarantino|Martin Scorsese|Ridley Scott|David Lynch
4|ent|Que realizador português filmou até depois dos 100 anos?|Manoel de Oliveira|João César Monteiro|Pedro Costa|João Botelho
4|ent|Qual foi a primeira telenovela portuguesa?|Vila Faia|Gabriela|Origens|Chuva na Areia
4|ent|Que filme ganhou 11 Óscares, em 1998?|Titanic|Gladiador|Forrest Gump|Braveheart
4|ent|Que atriz foi a protagonista de Boneca de Luxo?|Audrey Hepburn|Marilyn Monroe|Grace Kelly|Sophia Loren

// ---------- Música
1|mus|Em que instrumento se toca batendo com baquetas?|No tambor|No piano|Na flauta|No violino
1|mus|Que instrumento tem teclas pretas e brancas?|O piano|A guitarra|O tambor|A trompete
1|mus|O que cantamos quando alguém faz anos?|Parabéns a Você|O hino|Noite Feliz|O malhão
1|mus|Quantas cordas costuma ter uma guitarra?|6|3|10|1
1|mus|Que instrumento se sopra?|A flauta|O tambor|O piano|O violino
12|mus|Como se chama quem dirige uma orquestra?|Maestro|Capitão|Árbitro|Piloto
12|mus|Na canção, a quem atirei o pau?|Ao gato|Ao cão|Ao pato|Ao rato
12|mus|Que nota vem depois de dó, ré, mi?|Fá|Sol|Lá|Si
12|mus|Como se chama um grupo de duas pessoas a cantar?|Dueto|Trio|Quarteto|Coro
2|mus|Qual destes é um instrumento de cordas?|Violino|Trompete|Flauta|Tambor
2|mus|Que música tradicional se canta com xaile preto e guitarra portuguesa?|O fado|O samba|O rock|O tango
2|mus|Como se chama o hino nacional de Portugal?|A Portuguesa|A Marselhesa|Grândola, Vila Morena|Lisboa Antiga
2|mus|De que país vem o samba?|Brasil|Espanha|Cuba|Angola
23|mus|Quem ganhou o Festival da Eurovisão por Portugal em 2017?|Salvador Sobral|Conan Osiris|Sara Tavares|Simone de Oliveira
23|mus|De que cidade eram os Beatles?|Liverpool|Londres|Manchester|Dublin
23|mus|Que cantora é conhecida como a Rainha do Fado?|Amália Rodrigues|Mariza|Ana Moura|Dulce Pontes
23|mus|Que cantor é conhecido como o Rei da Pop?|Michael Jackson|Elvis Presley|Prince|Elton John
3|mus|Que canção foi uma das senhas da Revolução de 25 de Abril?|Grândola, Vila Morena|Uma Casa Portuguesa|A Portuguesa|Pedra Filosofal
3|mus|Quem cantava nos Queen?|Freddie Mercury|David Bowie|Mick Jagger|Bono
3|mus|Que banda portuguesa canta "A Minha Casinha"?|Xutos & Pontapés|GNR|Da Weasel|Madredeus
3|mus|Quantas linhas tem uma pauta de música?|5|4|6|7
3|mus|Quem compôs a Nona Sinfonia, com o Hino à Alegria?|Beethoven|Mozart|Bach|Chopin
34|mus|Quem cantou "Amar pelos Dois"?|Salvador Sobral|António Zambujo|Rui Veloso|Tiago Bettencourt
34|mus|Quem compôs As Quatro Estações?|Vivaldi|Bach|Verdi|Mozart
34|mus|Quem canta "Chico Fininho"?|Rui Veloso|Sérgio Godinho|Jorge Palma|Pedro Abrunhosa
34|mus|Quem escreveu e cantou "Grândola, Vila Morena"?|José Afonso|Sérgio Godinho|Paulo de Carvalho|Adriano Correia de Oliveira
4|mus|Que canção deu a outra senha do 25 de Abril, na voz de Paulo de Carvalho?|E Depois do Adeus|Tourada|Desfolhada|Menina
4|mus|Quem compôs a música de "A Portuguesa"?|Alfredo Keil|Carlos Paredes|Viana da Mota|Fernando Lopes-Graça
4|mus|Que instrumento tocava Carlos Paredes?|Guitarra portuguesa|Piano|Violoncelo|Acordeão
4|mus|Em que ano nasceu Mozart?|1756|1685|1810|1900

// ---------- Desporto
1|spo|Com que parte do corpo se chuta a bola no futebol?|O pé|A orelha|O cotovelo|O nariz
1|spo|O que é preciso marcar para ganhar no futebol?|Golos|Cestos|Pontos com raquete|Voltas
1|spo|Onde se pratica natação?|Na piscina|Na neve|No telhado|Na biblioteca
1|spo|O que se usa para bater na bola de ténis?|Uma raquete|Um taco de golfe|Um martelo|Uma vassoura
1|spo|De que cor é a camisola principal do Benfica?|Vermelha|Verde|Azul|Amarela
12|spo|Quantos jogadores tem uma equipa de futebol em campo?|11|9|7|15
12|spo|Em que desporto se marcam cestos?|Basquetebol|Futebol|Ténis|Natação
12|spo|Que cor de cartão expulsa um jogador?|Vermelho|Amarelo|Verde|Azul
12|spo|De que clube é a camisola às riscas verdes e brancas?|Sporting|Benfica|Porto|Boavista
12|spo|De que cor é a medalha do primeiro lugar?|Ouro|Prata|Bronze|Azul
2|spo|De quantos em quantos anos há Jogos Olímpicos de Verão?|4|2|3|5
2|spo|Quantos anéis tem o símbolo olímpico?|5|4|6|7
2|spo|Em que ilha nasceu Cristiano Ronaldo?|Madeira|Terceira|São Miguel|Porto Santo
2|spo|Em que desporto se usa um quimono e um cinto preto?|Judo|Natação|Ciclismo|Golfe
2|spo|Que clube tem um dragão no símbolo?|FC Porto|Benfica|Sporting|Braga
23|spo|Em que ano foi Portugal campeão da Europa de futebol?|2016|2004|2012|2000
23|spo|Quem marcou o golo da final do Euro 2016?|Éder|Cristiano Ronaldo|Nani|Quaresma
23|spo|Que número é mais ligado a Cristiano Ronaldo?|7|10|9|1
23|spo|Que país ganhou o Mundial de futebol de 2022?|Argentina|França|Brasil|Croácia
3|spo|Quantos quilómetros tem uma maratona, mais ou menos?|42|21|50|100
3|spo|Que português ganhou a maratona olímpica em 1984?|Carlos Lopes|Fernando Mamede|Rui Silva|Francis Obikwelu
3|spo|Em que local português estão as ondas gigantes mais famosas?|Nazaré|Ericeira|Peniche|Sagres
3|spo|Que estádio é a casa do Benfica?|Estádio da Luz|Estádio de Alvalade|Estádio do Dragão|Estádio do Bessa
3|spo|Quantos pontos vale um ensaio no râguebi de quinze?|5|3|7|2
3|spo|Que tenista ganhou mais vezes Roland Garros em singulares masculinos?|Rafael Nadal|Roger Federer|Novak Djokovic|Björn Borg
34|spo|Quem ganhou a Bola de Ouro de 1965?|Eusébio|Pelé|Luís Figo|Mário Coluna
34|spo|Que portuguesa ganhou a maratona olímpica de Seul, em 1988?|Rosa Mota|Fernanda Ribeiro|Aurora Cunha|Vanessa Fernandes
34|spo|Em que lugar ficou Portugal no Mundial de 1966?|3.º|1.º|2.º|4.º
34|spo|Que piloto português correu em MotoGP e ganhou no Algarve em 2020?|Miguel Oliveira|Tiago Monteiro|Pedro Lamy|António Félix da Costa
4|spo|Que país organizou o Mundial de futebol de 1966?|Inglaterra|Alemanha|México|Itália
4|spo|Que atleta ganhou o ouro olímpico no triplo salto em Pequim 2008?|Nelson Évora|Pedro Pichardo|Naide Gomes|Francis Obikwelu
4|spo|Quem venceu o ouro olímpico no triplo salto em Tóquio?|Pedro Pichardo|Nelson Évora|Tiago Pereira|Patrícia Mamona
4|spo|Que ciclista português ficou duas vezes no terceiro lugar da Volta a França?|Joaquim Agostinho|Rui Costa|João Almeida|José Azevedo

// ---------- Comida e bebida
1|food|De que fruta se faz o sumo de laranja?|Laranja|Maçã|Pera|Uva
1|food|De que cor é uma cenoura?|Cor de laranja|Azul|Roxa|Preta
1|food|O que põe a galinha?|Ovos|Leite|Mel|Queijo
1|food|Qual destes é um legume?|Alface|Banana|Morango|Bolacha
1|food|De que se faz o queijo?|Leite|Água|Arroz|Chocolate
1|food|Que fruta é amarela e se descasca?|Banana|Cereja|Morango|Uva
12|food|De que país vem a piza?|Itália|China|Brasil|Portugal
12|food|O que é preciso para fazer pão?|Farinha|Peixe|Alface|Chocolate
12|food|Que fruto seco se assa na rua no outono?|Castanhas|Amendoins|Pistácios|Nozes
12|food|Que bolo tem fruta cristalizada e se come nos Reis?|Bolo-rei|Pastel de nata|Bola de Berlim|Queijada
2|food|De que se faz o vinho?|Uvas|Maçãs|Laranjas|Cevada
2|food|Que doce português é feito de massa folhada e creme de ovos?|Pastel de nata|Bola de Berlim|Arroz-doce|Pão de ló
2|food|Que peixe se come assado nos Santos Populares?|Sardinha|Atum|Salmão|Bacalhau
2|food|Que sopa verde se come com chouriço?|Caldo verde|Canja|Gaspacho|Sopa da pedra
2|food|De que país vem o sushi?|Japão|China|Coreia|Tailândia
23|food|Que peixe os portugueses dizem saber cozinhar de mil maneiras?|Bacalhau|Sardinha|Dourada|Robalo
23|food|De que cidade é típica a francesinha?|Porto|Lisboa|Faro|Coimbra
23|food|De que cidade são típicos os ovos moles?|Aveiro|Braga|Évora|Sintra
23|food|Que legume é a base do guacamole?|Abacate|Pepino|Ervilha|Espinafre
3|food|De que cidade são típicos os travesseiros e as queijadas?|Sintra|Leiria|Viseu|Beja
3|food|Que bebida é feita com grãos torrados e moídos?|Café|Chá|Sumo|Limonada
3|food|Que prato alentejano leva pão, alho, coentros e ovo escalfado?|Açorda|Feijoada|Cataplana|Arroz de pato
3|food|Que especiaria é a mais cara do mundo?|Açafrão|Canela|Pimenta|Cravinho
3|food|Que queijo português de ovelha é famoso por ser amanteigado?|Serra da Estrela|São Jorge|Flamengo|Rabaçal
34|food|Em que ilha se faz o cozido enterrado no calor do vulcão?|São Miguel|Madeira|Terceira|Pico
34|food|Perto de que cidade fica Tentúgal, terra de pastéis famosos?|Coimbra|Porto|Faro|Bragança
34|food|Que sopa fria leva tomate, pepino e pimento?|Gaspacho|Canja|Caldo verde|Vichyssoise
34|food|Que licor de ginja é típico de Óbidos e Lisboa?|Ginjinha|Beirão|Amarguinha|Poncha
4|food|Que bebida tradicional da Madeira leva aguardente de cana, mel e limão?|Poncha|Ginjinha|Medronho|Jeropiga
4|food|Que prato leva carne de porco e amêijoas?|Carne de porco à alentejana|Rojões à minhota|Leitão da Bairrada|Bifana
4|food|Que enchido foi criado para parecer chouriço, mas sem porco?|Alheira|Farinheira|Morcela|Paio
4|food|De que região é o vinho verde?|Minho|Algarve|Alentejo|Ribatejo

// ---------- Palavras e língua
1|words|Qual destas palavras rima com "gato"?|Pato|Cão|Mesa|Sol
1|words|Qual é o contrário de "grande"?|Pequeno|Alto|Gordo|Rápido
1|words|Com que letra começa "bola"?|B|P|D|V
1|words|Qual é o contrário de "dia"?|Noite|Tarde|Manhã|Sol
1|words|Quantas letras tem a palavra "sol"?|3|2|4|5
1|words|Qual destas palavras rima com "balão"?|Leão|Bola|Pera|Livro
12|words|Qual é o plural de "pão"?|Pães|Pãos|Pões|Pãoes
12|words|Quantas vogais tem o alfabeto português?|5|4|6|7
12|words|Qual é o feminino de "rei"?|Rainha|Reia|Princesa|Reina
12|words|Qual é o contrário de "quente"?|Frio|Morno|Molhado|Seco
12|words|Qual é a última letra do alfabeto?|Z|X|Y|W
2|words|Quantas letras tem hoje o alfabeto português?|26|23|24|28
2|words|Qual destas palavras está bem escrita?|Exceção|Exeção|Esceção|Excessão
2|words|Qual é o plural de "cidadão"?|Cidadãos|Cidadões|Cidadães|Cidadões e cidadães
2|words|O que é um sinónimo de "feliz"?|Contente|Triste|Zangado|Cansado
2|words|Qual destas palavras é um verbo?|Correr|Mesa|Bonito|Azul
2|words|Completa: "Quem tem boca vai a…"|Roma|Paris|Londres|Braga
23|words|Completa: "Água mole em pedra dura, tanto bate até que…"|Fura|Seca|Parte|Cansa
23|words|Completa: "Mais vale um pássaro na mão do que dois a…"|Voar|Cantar|Dormir|Fugir
23|words|Completa: "Grão a grão enche a galinha o…"|Papo|Ovo|Ninho|Prato
23|words|Qual é o feminino de "ator"?|Atriz|Atora|Atoriza|Atoresa
23|words|Como se diz "obrigado" em inglês?|Thank you|Please|Sorry|Hello
3|words|O que significa "meter o pé na poça"?|Cometer um erro|Ir à praia|Chegar cedo|Ficar rico
3|words|O que significa "estar com os azeites"?|Estar mal-humorado|Estar com fome|Ter muito dinheiro|Estar a cozinhar
3|words|Como se diz "olá" em espanhol?|Hola|Ciao|Hello|Salut
3|words|Qual destas palavras está bem escrita?|Privilégio|Previlégio|Privelégio|Previlégeo
3|words|Que figura de estilo é "um mar de gente"?|Metáfora|Rima|Aliteração|Pergunta retórica
3|words|Qual é o coletivo de ovelhas?|Rebanho|Cardume|Alcateia|Enxame
34|words|Quem escreveu "Os Lusíadas"?|Luís de Camões|Fernando Pessoa|Eça de Queirós|Gil Vicente
34|words|Quem escreveu "Os Maias"?|Eça de Queirós|Camilo Castelo Branco|Almeida Garrett|Júlio Dinis
34|words|O que significa "engolir sapos"?|Aguentar algo desagradável|Comer depressa|Dizer mentiras|Falar muito
34|words|Qual destes é um heterónimo de Fernando Pessoa?|Alberto Caeiro|Cesário Verde|Mário de Sá-Carneiro|Almada Negreiros
4|words|Como começa "Os Lusíadas"?|As armas e os barões assinalados|Mudam-se os tempos, mudam-se as vontades|Amor é fogo que arde sem se ver|O poeta é um fingidor
4|words|Que escritora criou "A Menina do Mar"?|Sophia de Mello Breyner Andresen|Agustina Bessa-Luís|Florbela Espanca|Natália Correia
4|words|Que língua, além do português, é oficialmente reconhecida em Portugal?|Mirandês|Galego|Basco|Catalão
4|words|Quem escreveu "Memorial do Convento"?|José Saramago|António Lobo Antunes|Vergílio Ferreira|Miguel Torga

// ---------- Números
1|math|Quanto é 2 + 3?|5|4|6|7
1|math|Quanto é 10 − 4?|6|5|7|4
1|math|Que número vem depois do 9?|10|8|11|7
1|math|Se tens 3 maçãs e comes 1, quantas ficam?|2|1|3|4
1|math|Quantas rodas têm dois carros?|8|4|6|10
1|math|Quanto é 5 + 5?|10|9|11|55
12|math|Quanto é 7 + 8?|15|14|16|13
12|math|Quanto é metade de 20?|10|5|12|40
12|math|Quantos minutos tem uma hora?|60|100|30|24
12|math|Quanto é o dobro de 9?|18|16|19|81
2|math|Quanto é 6 × 7?|42|36|48|49
2|math|Quanto é 8 × 8?|64|56|68|72
2|math|Quanto é 100 − 37?|63|67|73|53
2|math|Quantos segundos tem um minuto?|60|100|24|30
2|math|Quantos centímetros tem um metro?|100|10|1000|50
2|math|Quanto é 45 ÷ 5?|9|8|7|10
23|math|Quanto é um quarto de 80?|20|40|25|16
23|math|Quantos graus tem um ângulo reto?|90|45|180|360
23|math|Quanto é 12 × 12?|144|124|132|148
23|math|Qual destes números é primo?|13|9|15|21
3|math|Quanto é 15% de 200?|30|15|20|35
3|math|Qual é a raiz quadrada de 81?|9|8|7|18
3|math|Quanto somam os ângulos de um triângulo?|180 graus|90 graus|360 graus|270 graus
3|math|Quanto é 2 elevado a 5?|32|10|25|64
3|math|Que número romano é XL?|40|60|90|15
3|math|Se um autocarro faz 60 km numa hora, quantos faz em 15 minutos?|15 km|10 km|20 km|30 km
34|math|Quais são os primeiros algarismos do número pi?|3,14|3,41|2,71|1,61
34|math|Quanto é 25% de 360?|90|80|75|120
34|math|Que número romano é MCMLXXIV?|1974|1964|1984|1994
34|math|Quanto é 17 × 6?|102|96|108|112
4|math|Quantas diagonais tem um pentágono?|5|3|6|10
4|math|Qual é o próximo número: 1, 1, 2, 3, 5, 8…?|13|11|12|16
4|math|Quanto é 7 ao cubo?|343|49|147|512
4|math|Um artigo de 80 euros tem 30% de desconto. Quanto custa?|56 euros|50 euros|60 euros|54 euros

// ---------- Jogos e tecnologia
1|tech|O que usas para escrever no computador?|O teclado|A colher|O sapato|A almofada
1|tech|De que cor é o chapéu do Super Mario?|Vermelho|Azul|Amarelo|Cor-de-rosa
1|tech|O que precisa um telemóvel quando fica sem bateria?|De carregar|De comer|De tomar banho|De dormir
1|tech|Como se chama o irmão do Mario?|Luigi|Wario|Toad|Yoshi
1|tech|De que cor é o Sonic?|Azul|Verde|Vermelho|Amarelo
1|tech|Com que se joga numa consola?|Com um comando|Com um garfo|Com um guarda-chuva|Com um pente
12|tech|Que Pokémon amarelo dá choques elétricos?|Pikachu|Charmander|Bulbasaur|Squirtle
12|tech|Em que jogo constróis tudo com blocos?|Minecraft|FIFA|Pac-Man|Tetris
12|tech|Como se chama o dinossauro verde do Mario?|Yoshi|Bowser|Koopa|Rex
12|tech|O que come o Pac-Man?|Bolinhas|Pizas|Moedas de ouro|Estrelas-do-mar
2|tech|Em Minecraft, que criatura verde explode?|Creeper|Zombie|Esqueleto|Enderman
2|tech|Que empresa faz a Nintendo Switch?|Nintendo|Sony|Microsoft|Sega
2|tech|Que empresa faz a PlayStation?|Sony|Nintendo|Microsoft|Apple
2|tech|O que deves manter secreto na internet?|A palavra-passe|O nome do teu jogo favorito|A cor do teu rato|O teu avatar
2|tech|Que material precisas para fazer um portal do Nether em Minecraft?|Obsidiana|Diamante|Ouro|Vidro
2|tech|O que faz uma impressora?|Passa textos e imagens para papel|Toca música|Arrefece o computador|Carrega o telemóvel
23|tech|Em Among Us, como se chamam os maus?|Impostores|Piratas|Fantasmas|Espiões
23|tech|Em Fortnite, de que veículo saltam os jogadores?|Do Autocarro de Batalha|De um submarino|De um comboio|De um balão
23|tech|Como se chama o herói de The Legend of Zelda?|Link|Zelda|Ganon|Mario
23|tech|Qual destes é um navegador de internet?|Chrome|Word|Excel|Paint
3|tech|O que significa a sigla IA?|Inteligência Artificial|Internet Avançada|Informação Aberta|Imagem Animada
3|tech|Que empresa criou o iPhone?|Apple|Samsung|Google|Nokia
3|tech|Quantos quadrados tem cada peça de Tetris?|4|3|5|6
3|tech|O que significa "www"?|World Wide Web|World Web Window|Wide Web World|Web Wide Work
3|tech|Que aplicação de vídeos curtos pertence à ByteDance?|TikTok|Instagram|Snapchat|YouTube
3|tech|Qual é a parte do computador que faz os cálculos?|O processador|O monitor|O rato|A ventoinha
34|tech|Em que ano saiu o primeiro iPhone?|2007|2004|2010|2001
34|tech|Que serviço português permite pagar portagens sem parar?|Via Verde|MB Way|Multibanco|Navegante
34|tech|Quantos bits tem um byte?|8|4|16|10
34|tech|Quem criou o Super Mario e a série Zelda?|Shigeru Miyamoto|Hideo Kojima|Satoru Iwata|Bill Gates
4|tech|Quem fundou a Microsoft com Paul Allen?|Bill Gates|Steve Jobs|Larry Page|Jeff Bezos
4|tech|Que cientista inventou a World Wide Web?|Tim Berners-Lee|Alan Turing|Vint Cerf|Steve Wozniak
4|tech|Que rede de caixas automáticas portuguesa nasceu em 1985?|Multibanco|MB Way|Via Verde|SIBS Pay
4|tech|Que jogo da Atari, de 1972, imitava o ténis de mesa?|Pong|Asteroids|Breakout|Space Invaders

// ---------- Malucas e aleatórias
1|crazy|Que barulho faz um fantasma?|Buuu|Muuu|Ão-ão|Piu-piu
1|crazy|Que animal é famoso por ser muito, muito lento?|A preguiça|A chita|O coelho|O cavalo
1|crazy|Que animal leva a casa às costas?|O caracol|O cão|O pato|O rato
1|crazy|Que animal dorme muitas vezes de pé?|O cavalo|A cobra|A minhoca|O caracol
1|crazy|Qual destes animais não consegue voar?|O pinguim|O morcego|A borboleta|O mocho
1|crazy|De que cor fica a casca da banana no congelador?|Escura|Azul|Cor-de-rosa|Verde
12|crazy|Que animal dorme de cabeça para baixo?|O morcego|O cão|A vaca|O pato
12|crazy|Que animal faz cocó em forma de cubo?|O vombate|A vaca|O coelho|O pinguim
12|crazy|De que cor é a pele do urso-polar por baixo do pelo?|Preta|Branca|Cor-de-rosa|Amarela
12|crazy|De que cor nascem as crias dos flamingos?|Cinzentas|Cor-de-rosa|Azuis|Verdes
12|crazy|Que alimento pode durar milhares de anos sem se estragar?|O mel|O pão|O leite|O queijo
2|crazy|Que animal não consegue saltar?|O elefante|O canguru|O gato|A rã
2|crazy|Que animal tem impressões digitais muito parecidas com as nossas?|O coala|O cão|O gato|O papagaio
2|crazy|De que cor é a língua da girafa?|Roxa escura|Verde|Amarela|Branca
2|crazy|De que cor é o sangue do polvo?|Azul|Vermelho|Verde|Preto
2|crazy|Que fruta tem as sementes do lado de fora?|O morango|A maçã|A laranja|A uva
23|crazy|Qual é o animal nacional da Escócia?|O unicórnio|O leão|O veado|A águia
23|crazy|Que planeta tem um dia maior do que o seu ano?|Vénus|Marte|Júpiter|Saturno
23|crazy|De que cor é a caixa negra dos aviões?|Cor de laranja|Preta|Branca|Azul
23|crazy|Quanto tempo dura a gravidez de uma elefanta?|Cerca de 22 meses|9 meses|1 ano|5 anos
23|crazy|As bananas são ligeiramente…|Radioativas|Magnéticas|Elétricas|Venenosas
3|crazy|Quantos ossos tem um tubarão?|Nenhum|206|50|1000
3|crazy|Que país tem mais pirâmides do que o Egito?|Sudão|México|Peru|China
3|crazy|O que filmava a primeira webcam do mundo?|Uma cafeteira|Um aquário|Uma porta|Um gato
3|crazy|Que bicharoco minúsculo consegue sobreviver no espaço?|O tardígrado|A formiga|A aranha|A mosca
3|crazy|Cleópatra viveu mais perto no tempo de qual destes acontecimentos?|A chegada à Lua|A construção da Grande Pirâmide|As primeiras pedras de Stonehenge|Os últimos dinossauros
3|crazy|Qual foi o primeiro animal a dar a volta à Terra em órbita?|A cadela Laika|O macaco Albert|A gata Félicette|O chimpanzé Ham
34|crazy|Que pintor cortou parte da própria orelha?|Vincent van Gogh|Pablo Picasso|Claude Monet|Salvador Dalí
34|crazy|Na Suíça é proibido ter apenas um de que animal, para não se sentir sozinho?|Porquinho-da-índia|Hámster|Peixe-dourado|Tartaruga
34|crazy|Que país fez uma "guerra" contra emas em 1932, e perdeu?|Austrália|Nova Zelândia|África do Sul|Índia
34|crazy|Em que lata foi enterrada parte das cinzas do criador da embalagem das Pringles?|Numa lata de Pringles|Numa lata de atum|Numa lata de Coca-Cola|Numa lata de tinta
4|crazy|Nos anos 1830, o ketchup foi vendido como…|Medicamento|Tinta|Perfume|Cola
4|crazy|Que guerra durou menos de uma hora, em 1896?|A Anglo-Zanzibari|A dos Bóeres|A do Futebol|A dos Porcos
4|crazy|Em 1923, um jóquei ganhou uma corrida em Nova Iorque apesar de estar…|Morto|A dormir|De olhos vendados|Virado ao contrário
4|crazy|Que artista fez uma gravura famosa do rinoceronte que chegou a Lisboa em 1515?|Albrecht Dürer|Leonardo da Vinci|Francisco de Goya|Rembrandt
`;

BANK_PT.TF = `
1|ani|Os peixes vivem na água.|T
1|ani|As vacas põem ovos.|F
1|ani|Os cães têm asas.|F
1|ani|A borboleta já foi lagarta.|T
1|gen|Um triângulo tem quatro lados.|F
1|gen|A semana tem sete dias.|T
1|food|O chocolate cresce já pronto nas árvores.|F
1|food|O sumo de laranja é feito de laranjas.|T
1|space|A Lua é feita de queijo.|F
1|space|O Sol é maior do que a Terra.|T
1|tech|O Super Mario usa um boné vermelho.|T
1|crazy|Os elefantes conseguem saltar.|F
12|ani|Os pinguins vivem no Polo Norte.|F
12|ani|Os morcegos são cegos.|F
12|ani|As aranhas têm oito patas.|T
12|geo|Lisboa é a capital de Portugal.|T
12|geo|A Madeira é uma ilha.|T
12|sci|O gelo é água sólida.|T
12|crazy|Os caracóis podem ter milhares de dentes minúsculos.|T
12|crazy|Os peixes-dourados só se lembram das coisas durante três segundos.|F
12|spo|Uma equipa de futebol tem 11 jogadores em campo.|T
2|geo|Os Açores têm nove ilhas.|T
2|geo|O rio Douro passa em Lisboa.|F
2|geo|África é um país.|F
2|his|Os dinossauros viveram ao mesmo tempo que as pessoas.|F
2|his|D. Afonso Henriques foi o primeiro rei de Portugal.|T
2|sci|O som viaja mais depressa do que a luz.|F
2|sci|O coração é um músculo.|T
2|space|Marte é conhecido como o planeta vermelho.|T
2|food|O tomate é um fruto.|T
2|food|O amendoim cresce debaixo da terra.|T
2|crazy|As lontras-marinhas dão as mãos enquanto dormem.|T
2|crazy|Algumas tartarugas conseguem respirar pelo rabo.|T
2|words|"Casa" e "caça" escrevem-se da mesma maneira.|F
2|math|Um quilómetro tem mil metros.|T
23|ani|As borboletas saboreiam com as patas.|T
23|ani|O olho da avestruz é maior do que o cérebro dela.|T
23|geo|A ponte 25 de Abril atravessa o rio Tejo.|T
23|geo|A Serra da Estrela é a montanha mais alta de todo o território português.|F
23|his|Os vikings usavam capacetes com cornos nas batalhas.|F
23|mus|O fado é Património Cultural Imaterial da Humanidade.|T
23|mus|Um piano normal tem 88 teclas.|T
23|spo|Portugal ganhou o Euro 2016.|T
23|spo|Cristiano Ronaldo nasceu em Lisboa.|F
23|tech|Internet e Wi-Fi são exatamente a mesma coisa.|F
23|ent|Em Frozen, a Anna é irmã da Elsa.|T
3|geo|A Rússia fica em dois continentes.|T
3|geo|Sydney é a capital da Austrália.|F
3|geo|Portugal e Espanha partilham a Península Ibérica.|T
3|his|A Muralha da China vê-se da Lua a olho nu.|F
3|his|A capital de Portugal já foi o Rio de Janeiro.|T
3|sci|Os diamantes são feitos de carbono.|T
3|sci|Os raios nunca caem duas vezes no mesmo sítio.|F
3|sci|O corpo humano adulto tem mais de 200 ossos.|T
3|space|Vénus é mais quente do que Mercúrio.|T
3|food|A banana é, para os botânicos, uma baga.|T
3|crazy|A Torre Eiffel fica um bocadinho mais alta no verão.|T
3|crazy|Comeu-se mel encontrado em túmulos do antigo Egito e ainda estava bom.|T
3|tech|A Nintendo começou por fazer cartas de jogar.|T
3|math|O zero é um número par.|T
34|geo|A ponte Vasco da Gama tem mais de 10 quilómetros.|T
34|his|Portugal e Inglaterra têm uma das alianças mais antigas do mundo.|T
34|his|Napoleão era muito mais baixo do que os homens do seu tempo.|F
34|sci|Partilhamos cerca de 60% dos genes com as bananas.|T
34|crazy|Há mais partidas de xadrez possíveis do que átomos no Universo observável.|T
34|spo|Eusébio nasceu em Moçambique.|T
34|food|O pastel de nata nasceu ligado ao Mosteiro dos Jerónimos.|T
4|his|Portugal participou na Primeira Guerra Mundial.|T
4|his|O Tratado de Tordesilhas foi assinado em 1640.|F
4|geo|O Mónaco é maior do que o Vaticano.|T
4|sci|A água quente pode, em certas condições, gelar mais depressa do que a fria.|T
4|crazy|Albert Einstein recebeu um convite para ser presidente de Israel.|T
4|crazy|É proibido por lei morrer no Parlamento britânico.|F
4|words|Fernando Pessoa ganhou o Prémio Nobel.|F
4|words|Eça de Queirós nasceu na Póvoa de Varzim.|T
4|mus|Amália Rodrigues está sepultada no Panteão Nacional.|T
4|ent|A série "Conta-me como foi" passa-se no Portugal dos anos 60 e 70.|T
`;

BANK_PT.NUM = `
1|gen|Quantos dedos têm duas mãos juntas?|10|dedos
1|ani|Quantas patas tem uma aranha?|8|patas
1|ani|Quantas patas têm três gatos?|12|patas
1|gen|Quantas horas tem um dia?|24|horas
1|gen|Quantos meses tem um ano?|12|meses
12|gen|Quantas cartas tem um baralho normal, sem jokers?|52|cartas
12|gen|Quantas teclas tem um piano normal?|88|teclas
12|math|Quantos minutos têm três horas?|180|minutos
12|gen|Quantos dias tem um ano normal?|365|dias
2|geo|Quantas ilhas têm os Açores?|9|ilhas
2|sci|Quantos dentes costuma ter um adulto?|32|dentes
2|crazy|Quantos olhos tem uma abelha?|5|olhos
2|spo|Quantos minutos dura um jogo de futebol, sem descontos?|90|minutos
2|gen|Quantos países tem a União Europeia?|27|países
23|geo|Quantos distritos tem Portugal continental?|18|distritos
23|his|Em que ano chegou Vasco da Gama à Índia?|1498|
23|his|Em que ano chegaram os portugueses ao Brasil?|1500|
23|spo|Quantos golos marcou Eusébio no Mundial de 1966?|9|golos
23|sci|Quantos ossos tem um adulto, em geral?|206|ossos
3|geo|Quantos metros tem a montanha do Pico?|2351|metros
3|geo|Quantos metros tem a Torre, na Serra da Estrela?|1993|metros
3|his|Em que ano foi o terramoto de Lisboa?|1755|
3|his|Em que ano caiu o Muro de Berlim?|1989|
3|space|Em que ano chegou o ser humano à Lua?|1969|
3|crazy|Até quantas horas por dia pode dormir um coala?|22|horas
3|crazy|Quantos anos durou, na verdade, a Guerra dos Cem Anos?|116|anos
34|geo|Quantos metros tem o Monte Evereste, mais ou menos?|8849|metros
34|geo|Quantos quilómetros tem a ponte Vasco da Gama, contando os acessos?|17|quilómetros
34|his|Em que ano foi assinado o Tratado de Tordesilhas?|1494|
34|his|Em que ano se tornou Portugal uma República?|1910|
34|ent|Em que ano estreou o filme Titanic?|1997|
4|his|Em que ano nasceu Luís de Camões, segundo a data mais aceite?|1524|
4|his|Em que ano abriu a Expo de Lisboa?|1998|
4|his|Em que ano começou a circular o euro em notas e moedas?|2002|
4|mus|Em que ano nasceu Amália Rodrigues?|1920|
4|geo|Quantos metros tem a Torre Eiffel, com as antenas?|330|metros
`;

BANK_PT.ORDER = `
1|ani|Põe estes animais por ordem, do mais pequeno para o maior|Formiga;Rato;Cão;Elefante
1|gen|Põe por ordem o que fazemos de manhã até à noite|Pequeno-almoço;Almoço;Lanche;Jantar
1|math|Põe os números por ordem, do menor para o maior|3;7;12;20
12|gen|Põe os meses por ordem|Janeiro;Março;Julho;Dezembro
12|ani|Põe por ordem o crescimento da borboleta|Ovo;Lagarta;Crisálida;Borboleta
12|gen|Põe os dias por ordem|Segunda-feira;Quarta-feira;Sexta-feira;Domingo
2|space|Põe os planetas por ordem, do mais perto do Sol para o mais longe|Mercúrio;Terra;Júpiter;Neptuno
2|math|Põe por ordem de duração, do mais curto para o mais longo|Segundo;Minuto;Hora;Dia
2|geo|Põe por ordem, de norte para sul|Porto;Coimbra;Lisboa;Faro
23|his|Põe estes monumentos por ordem de construção|Pirâmides do Egito;Coliseu de Roma;Torre de Belém;Torre Eiffel
23|geo|Põe por ordem de tamanho, do mais pequeno para o maior|Portugal;França;Brasil;Rússia
23|tech|Põe por ordem de invenção, do mais antigo para o mais recente|Telefone;Televisão;Computador pessoal;Smartphone
3|his|Põe estes acontecimentos portugueses por ordem|Batalha de Aljubarrota;Chegada à Índia;Terramoto de Lisboa;25 de Abril
3|tech|Põe as consolas por ordem de lançamento|Game Boy;PlayStation;Wii;Nintendo Switch
3|space|Põe estes momentos da corrida ao espaço por ordem|Sputnik;Gagarin no espaço;Primeiro passo na Lua;Estação Espacial Internacional
3|tech|Põe por ordem de tamanho, do menor para o maior|Byte;Kilobyte;Megabyte;Gigabyte
34|his|Põe estes reis por ordem|D. Afonso Henriques;D. Dinis;D. Manuel I;D. Carlos I
34|geo|Põe os rios por ordem de comprimento total, do mais curto para o mais longo|Mondego;Douro;Tejo;Danúbio
4|his|Põe estes momentos da história de Portugal por ordem|Tratado de Tordesilhas;Restauração da Independência;Implantação da República;Entrada na CEE
4|words|Põe estes escritores por ordem de nascimento|Gil Vicente;Bocage;Eça de Queirós;Fernando Pessoa
4|mus|Põe estes compositores por ordem de nascimento|Bach;Mozart;Beethoven;Chopin
`;

BANK_PT.EMOJI = `
1|Story|🐷🐷🐷🐺🏠|Os Três Porquinhos|A Porquinha Peppa|O Lobo e os Sete Cabritinhos|O Patinho Feio
1|Story|👧🐻🐻🐻🥣|Caracóis de Ouro e os Três Ursos|Capuchinho Vermelho|Branca de Neve|Rapunzel
1|Story|👧🧺🐺👵|Capuchinho Vermelho|Hansel e Gretel|Cinderela|A Bela Adormecida
1|Film|❄️👸⛄|Frozen|Vaiana|Encanto|Brave
1|Film|🤠🚀🧸|Toy Story|Carros|Up|Divertida-Mente
1|Story|👠🎃🕛👸|Cinderela|Branca de Neve|A Bela Adormecida|Rapunzel
1|Film|🐠🔍|À Procura de Nemo|A Pequena Sereia|Vaiana|Luca
1|Thing|☀️🌧️🌈|Arco-íris|Boneco de neve|Vulcão|Tornado
1|Thing|🎂🎈🎁|Festa de anos|Hora de dormir|Hora do banho|Dia de escola
12|Story|🧜‍♀️🌊👑|A Pequena Sereia|Vaiana|Peter Pan|O Gato das Botas
12|Story|🐱👢|O Gato das Botas|A Gata Borralheira|O Soldadinho de Chumbo|Aladdin
12|Film|🦁👑|O Rei Leão|Madagáscar|O Livro da Selva|Zootrópolis
12|Film|🍎👸💤|Branca de Neve|A Bela Adormecida|Cinderela|Brave
12|Film|🏠🎈🎈👴|Up|Coco|Carros|Luca
12|Thing|⛄🥕🧣|Boneco de neve|Espantalho|Coelho|Pirata
2|Film|🕷️👨|Homem-Aranha|Homem-Formiga|Batman|Homem de Ferro
2|Film|🧙‍♂️⚡👓|Harry Potter|O Hobbit|Percy Jackson|As Crónicas de Nárnia
2|Film|🦖🏝️|Parque Jurássico|King Kong|A Idade do Gelo|Godzilla
2|Film|🐭👨‍🍳🥘|Ratatui|Stuart Little|Cinderela|Os Aristogatos
2|Film|🧞🪔🐒|Aladdin|Sinbad|O Livro da Selva|Tarzan
2|Film|🐼🥋|O Panda do Kung Fu|Mulan|Karate Kid|Madagáscar
2|Film|🌊🛶🐔|Vaiana|Brave|Encanto|Luca
2|Film|💀🎸🌼|Coco|Encanto|Ferdinando|Rio
2|Film|🍌👓💛|Minions|Shrek|Carros|Os Croods
23|Phrase|🐶🗣️🚫🦷|Cão que ladra não morde|De noite todos os gatos são pardos|Gato escaldado de água fria tem medo|Quem não tem cão caça com gato
23|Phrase|🌙🐱🐱🐱|De noite todos os gatos são pardos|Gato escondido com o rabo de fora|Quem não tem cão caça com gato|Fazer figas
23|Phrase|🐦✋🐦🐦☁️|Mais vale um pássaro na mão do que dois a voar|Grão a grão enche a galinha o papo|Uma andorinha não faz a primavera|Ver passarinhos
23|Phrase|🌾🌾🐔|Grão a grão enche a galinha o papo|Deitar-se com as galinhas|Contar com o ovo da galinha|Quem semeia ventos colhe tempestades
23|Phrase|💧🪨🕳️|Água mole em pedra dura, tanto bate até que fura|Águas passadas não movem moinhos|Quem anda à chuva molha-se|Pedra no sapato
23|Phrase|🌧️🚶💦|Quem anda à chuva molha-se|Chover no molhado|Depois da tempestade vem a bonança|Meter água
3|Phrase|🐸🍽️|Engolir sapos|Fazer olhinhos|Comer gato por lebre|Ficar a ver navios
3|Phrase|👀🚢🚢|Ficar a ver navios|Meter água|Ir de vento em popa|Remar contra a maré
3|Phrase|🐱➡️🐰🍽️|Comer gato por lebre|Engolir sapos|Fazer figas|Quem não tem cão caça com gato
3|Film|🚢🧊💔|Titanic|Frozen|Poseidon|Piratas das Caraíbas
3|Film|👽📞🏠|E.T.|Toy Story|Sozinho em Casa|Sinais
3|Film|👦🏠🎄🪤|Sozinho em Casa|Elf|O Grinch|Polar Express
3|Film|🦈🏖️|Tubarão|À Procura de Nemo|Titanic|Aquaman
3|Film|💍🌋🧝|O Senhor dos Anéis|Harry Potter|As Crónicas de Nárnia|Eragon
3|Film|⭐⚔️🌌|A Guerra das Estrelas|Star Trek|Guardiões da Galáxia|Interstellar
3|Film|🕰️🚗⚡|Regresso ao Futuro|Carros|A Máquina do Tempo|Velocidade Furiosa
3|Place|🗽🍎|Nova Iorque|Londres|Paris|Roma
3|Place|🗼🥐|Paris|Berlim|Madrid|Bruxelas
3|Place|🦘🏄|Austrália|Nova Zelândia|Havai|África do Sul
3|Place|🍷🌉🐉|Porto|Lisboa|Faro|Braga
3|Place|🌊🏄‍♂️😱|Nazaré|Sintra|Évora|Viseu
3|Place|🏰🌲🌫️|Sintra|Faro|Aveiro|Beja
34|Place|🎓📚🎸|Coimbra|Portimão|Setúbal|Guarda
34|Place|🚋🐟🎶|Lisboa|Porto|Madrid|Barcelona
34|Place|🍍🌋🐄|Açores|Algarve|Alentejo|Minho
34|Film|🦇🃏|O Cavaleiro das Trevas|Venom|O Fantasma da Ópera|Drácula
34|Film|🍫🏭🎩|Charlie e a Fábrica de Chocolate|Matilda|Chocolate|Mary Poppins
4|Film|🕵️🍸🇬🇧|James Bond|Missão: Impossível|Kingsman|Sherlock Holmes
4|Film|🥊🏃🥇|Rocky|Touro Enraivecido|Million Dollar Baby|Forrest Gump
4|Film|🔴💊🔵|Matrix|A Origem|Tron|Blade Runner
4|Place|🍕🛵🏛️|Roma|Atenas|Barcelona|Lisboa
4|Place|⛩️🍣🗻|Japão|China|Coreia|Tailândia
4|Place|🌷🚲🧀|Países Baixos|Dinamarca|Suíça|Bélgica
4|Place|🐂💃🥘|Espanha|México|Portugal|Itália
`;

// As músicas são as mesmas do banco inglês (as notas estão em questions.js), com o nome em português.
// As que quase ninguém conhece em Portugal ficam de fora.
BANK_PT.TUNE_NAMES = {
  'Twinkle Twinkle Little Star': 'Brilha, Brilha, Estrelinha', 'Happy Birthday': 'Parabéns a Você', 'Old MacDonald Had a Farm': 'Na Quinta do Tio Manel',
  'Frère Jacques': 'Frère Jacques', 'The Wheels on the Bus': 'As Rodas do Autocarro', 'Jingle Bells': 'Jingle Bells',
  'Ode to Joy (Beethoven)': 'Hino à Alegria (Beethoven)', 'Für Elise (Beethoven)': 'Für Elise (Beethoven)', 'Symphony No. 5 (Beethoven)': 'Quinta Sinfonia (Beethoven)',
  'In the Hall of the Mountain King': 'Na Gruta do Rei da Montanha', 'Here Comes the Bride (Wagner)': 'Marcha Nupcial (Wagner)', "Brahms' Lullaby": 'Canção de Embalar (Brahms)',
  'Eine kleine Nachtmusik (Mozart)': 'Pequena Serenata Noturna (Mozart)', 'Morning Mood (Grieg)': 'Manhã (Grieg)', 'Rondo alla Turca (Mozart)': 'Marcha Turca (Mozart)',
  'Auld Lang Syne': 'Valsa da Despedida', 'Amazing Grace': 'Amazing Grace', 'When the Saints Go Marching In': 'When the Saints Go Marching In',
  'La Cucaracha': 'La Cucaracha', 'The Entertainer (Joplin)': 'The Entertainer (Joplin)', 'Silent Night': 'Noite Feliz',
  'We Wish You a Merry Christmas': 'We Wish You a Merry Christmas', "If You're Happy and You Know It": 'Se Tu Estás Feliz', 'The Can-Can (Offenbach)': 'Can-Can (Offenbach)',
};
BANK_PT.TUNES = `
12|Atirei o Pau ao Gato|120|G4/.5 F4/.5 E4/.5 D4/.5 E4/.5 F4/.5 G4/.5 G4/.5 G4/1 A4/.5 G4/.5 F4/.5 F4/.5 F4/1 G4/.5 F4/.5 E4/.5 E4/.5 E4/1
`;

// Palavras para o Jogo da Forca: só letras A-Z, por isso só entram palavras sem acentos nem cedilhas.
const HANGMAN_PT = {
  animals: 'ZEBRA PANDA TIGRE MACACO COELHO TARTARUGA CAVALO OVELHA COBRA BALEIA RATO PAPAGAIO ESQUILO PINGUIM GOLFINHO GIRAFA CHITA POLVO ELEFANTE CANGURU BORBOLETA CROCODILO RINOCERONTE CARANGUEJO FORMIGA',
  food: 'PIZA BANANA BOLACHA CENOURA MASSA PIPOCAS PANQUECA SARDINHA LIMONADA LARANJA MORANGO CHOCOLATE MELANCIA BACALHAU GELADO QUEIJO FRANCESINHA CASTANHA TOMATE AZEITONA BATATA',
  places: 'PRAIA CASTELO SELVA DESERTO ILHA BIBLIOTECA AEROPORTO MUSEU ESCOLA FLORESTA HOSPITAL PARQUE CASCATA MONTANHA FAROL SUPERMERCADO COIMBRA LISBOA ALENTEJO ALGARVE CINEMA',
  space: 'LUA PLANETA COMETA SATURNO METEORO ECLIPSE GRAVIDADE ASTRONAUTA UNIVERSO NAVE ESTRELA MARTE COSMOS SOL TERRA FOGUETE',
  sport: 'GOLFE FUTEBOL BOXE SURF CICLISMO MARATONA BADMINTON BASQUETEBOL VOLEIBOL ANDEBOL ESGRIMA REMO CORRIDA PATINAGEM HIPISMO CANOAGEM JUDO TRAMPOLIM',
  things: 'ESPELHO ALMOFADA CANDEEIRO TORRADEIRA COBERTOR TESOURA BICICLETA MOCHILA TECLADO TELEFONE ELEVADOR GARRAFA CADEIRA PANELA VASSOURA JANELA GAVETA TAPETE FRIGIDEIRA',
  magic: 'GIGANTE FANTASMA FADA NINJA CAVALEIRO FEITICEIRO PIRATA TESOURO SEREIA DINOSSAURO AVENTURA DETETIVE DUENDE MONSTRO PRINCESA VARINHA ESPADA MAGIA',
};
if (typeof HANGMAN_WORDS !== 'undefined' && I18N.pt) Object.keys(HANGMAN_PT).forEach(k => { HANGMAN_WORDS[k].words = HANGMAN_PT[k].split(' '); });
