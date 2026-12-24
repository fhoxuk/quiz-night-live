// Question bank. Levels: 1 = Little Ones (5-8), 2 = Kids (9-12), 3 = Teens (13-17), 4 = Adults.
// A level field like "23" means suitable for levels 2 and 3.
// Categories: gen, ani, sci, space, geo, his, ent, mus, spo, food, words, math, tech, crazy
//
// To add your own, append lines in the same format:
//   MC     level|category|question|CORRECT|wrong|wrong|wrong
//   TF     level|category|statement|T or F
//   NUM    level|category|question|number|unit
//   ORDER  level|category|instruction|first;second;third;fourth   (correct order)
//   EMOJI  level|kind|emojis|CORRECT|wrong|wrong|wrong

const CATEGORIES = {
  gen: 'General Knowledge', ani: 'Animals & Nature', sci: 'Science & Body', space: 'Space',
  geo: 'Geography', his: 'History', ent: 'Movies & TV', mus: 'Music', spo: 'Sport',
  food: 'Food & Drink', words: 'Words & Language', math: 'Numbers', tech: 'Games & Technology', crazy: 'Random & Crazy',
};

const RAW = {
MC: `
1|ani|What sound does a cow make?|Moo|Woof|Quack|Baa
1|ani|Which animal has a very long neck?|Giraffe|Elephant|Lion|Penguin
1|ani|What do bees make?|Honey|Milk|Bread|Jam
1|ani|Which animal says "quack"?|Duck|Cat|Pig|Horse
1|ani|How many legs does a dog have?|4|2|6|8
1|ani|Which animal is often called the King of the Jungle?|Lion|Zebra|Monkey|Hippo
1|ani|What is a baby cat called?|Kitten|Puppy|Calf|Foal
1|ani|What is a baby dog called?|Puppy|Kitten|Foal|Lamb
1|ani|Which animal has black and white stripes?|Zebra|Lion|Bear|Fox
1|ani|Where do fish live?|In water|In trees|In the sky|In the desert
1|ani|Which bird cannot fly and loves the cold?|Penguin|Eagle|Parrot|Owl
1|ani|What does a caterpillar turn into?|Butterfly|Bee|Spider|Frog
1|ani|Which animal hops and carries its baby in a pouch?|Kangaroo|Bear|Tiger|Horse
1|ani|What do pandas love to eat?|Bamboo|Fish|Burgers|Carrots
1|ani|Which animal has a trunk?|Elephant|Giraffe|Crocodile|Camel
1|ani|What is a baby sheep called?|Lamb|Kid|Piglet|Chick
1|gen|What colour is the sky on a sunny day?|Blue|Green|Red|Purple
1|gen|What colour do you get if you mix red and yellow?|Orange|Green|Purple|Brown
1|gen|What colour do you get if you mix blue and yellow?|Green|Orange|Pink|Grey
1|gen|What shape has three sides?|Triangle|Square|Circle|Rectangle
1|gen|What do you use to brush your teeth?|Toothbrush|Hairbrush|Spoon|Pencil
1|gen|Which season comes after winter?|Spring|Summer|Autumn|Winter again
1|gen|What do we call frozen water?|Ice|Steam|Sand|Juice
1|gen|Which of these is a fruit?|Apple|Carrot|Potato|Onion
1|gen|What do you wear on your feet?|Shoes|Gloves|Hats|Scarves
1|gen|What colour are most leaves in summer?|Green|Blue|Pink|White
1|food|What colour is a ripe banana?|Yellow|Blue|Purple|Black
1|food|Which food do we get from chickens?|Eggs|Milk|Honey|Cheese
1|food|What are chips or fries made from?|Potatoes|Apples|Rice|Bananas
1|food|What is the round food made of dough with tomato and cheese on top?|Pizza|Soup|Salad|Pancake
1|food|Which of these is a vegetable?|Broccoli|Strawberry|Cake|Chocolate
1|math|What is 2 + 2?|4|3|5|22
1|math|What is 5 + 3?|8|7|9|6
1|math|What is 10 - 4?|6|5|7|14
1|math|How many sides does a square have?|4|3|5|6
1|math|What number comes after 19?|20|18|21|10
1|math|What is 3 + 3?|6|33|5|9
1|geo|What do we call a very tall hill?|Mountain|Lake|Island|Valley
1|space|What is the big hot ball of light in the sky during the day?|The Sun|The Moon|A cloud|A rainbow
1|space|Which planet do we live on?|Earth|Mars|Jupiter|The Moon
1|space|What do astronauts fly in?|A rocket|A submarine|A bus|A balloon
1|sci|What do plants need to grow?|Sunlight and water|Sweets|Toys|Only darkness
1|sci|What do we use our ears for?|Hearing|Seeing|Smelling|Tasting
1|sci|What do we use our nose for?|Smelling|Hearing|Walking|Seeing
1|ent|Which cartoon character lives in a pineapple under the sea?|SpongeBob|Peppa Pig|Mickey Mouse|Elsa
1|ent|What kind of animal is Peppa?|Pig|Dog|Sheep|Rabbit
1|ent|In Frozen, what is the name of the snowman?|Olaf|Sven|Kristoff|Hans
1|ent|What colour is Shrek?|Green|Blue|Red|Yellow
1|ent|Which mouse is Disney's most famous character?|Mickey|Jerry|Stuart|Speedy
1|ent|What kind of animal is Bluey?|Dog|Cat|Rabbit|Bear
1|spo|In football, what do you kick?|A ball|A puck|A shuttlecock|A frisbee
1|spo|What do you ride in a cycling race?|A bicycle|A horse|A skateboard|A boat
1|mus|Which instrument has black and white keys?|Piano|Guitar|Drum|Trumpet
1|mus|Which instrument do you hit with sticks?|Drum|Violin|Flute|Harp
1|words|What letter comes after A?|B|C|Z|D
1|words|Which word rhymes with "cat"?|Hat|Dog|Cup|Sun
12|ani|How many legs does a spider have?|8|6|10|4
12|ani|Which animal is the fastest on land?|Cheetah|Lion|Horse|Gazelle
12|ani|What do tadpoles grow up to be?|Frogs|Fish|Snakes|Turtles
12|ani|Which bird is a symbol of peace?|Dove|Crow|Eagle|Parrot
12|sci|What part of a plant soaks up water from the soil?|Roots|Petals|Leaves|Flowers
12|sci|Which organ pumps blood around your body?|Heart|Lungs|Brain|Stomach
12|space|Which planet is known as the Red Planet?|Mars|Venus|Jupiter|Saturn
12|space|Which planet has the most famous rings?|Saturn|Mars|Mercury|Venus
12|space|What is the Sun?|A star|A planet|A moon|A comet
12|geo|What is the capital of France?|Paris|London|Rome|Madrid
12|geo|Which country is shaped like a boot?|Italy|Spain|Portugal|Chile
12|his|What did the Ancient Egyptians build as tombs for pharaohs?|Pyramids|Castles|Skyscrapers|Igloos
12|his|What were knights' metal suits called?|Armour|Robes|Tunics|Capes
12|ent|What is the name of the toy cowboy in Toy Story?|Woody|Buzz|Rex|Jessie
12|ent|Which film features a clownfish searching for his son?|Finding Nemo|Shark Tale|The Little Mermaid|Moana
12|tech|What is the name of the princess Mario often rescues?|Peach|Daisy|Zelda|Rosalina
12|ent|Which superhero is called the web-slinger?|Spider-Man|Batman|Superman|Iron Man
12|ent|What is the name of the lion cub hero in The Lion King?|Simba|Mufasa|Scar|Nala
12|tech|What colour is Sonic the Hedgehog?|Blue|Red|Green|Yellow
12|food|Which country is famous for inventing pizza?|Italy|France|USA|Greece
12|math|What is half of 100?|50|25|20|10
12|math|How many minutes are in an hour?|60|100|30|24
12|words|What is the plural of "mouse"?|Mice|Mouses|Meese|Mousies
2|ani|Which of these animals is a mammal?|Dolphin|Shark|Octopus|Salmon
2|ani|How many legs does an insect have?|6|8|4|10
2|ani|What do herbivores eat?|Plants|Meat|Only fish|Insects
2|sci|What gas do we need to breathe to live?|Oxygen|Carbon dioxide|Helium|Smoke
2|sci|At what temperature does water freeze, in Celsius?|0 degrees|10 degrees|100 degrees|-10 degrees
2|sci|What force pulls things down towards the Earth?|Gravity|Magnetism|Friction|Wind
2|sci|What do we call animals that are only active at night?|Nocturnal|Hibernating|Migrating|Diurnal
2|space|What is the biggest planet in our Solar System?|Jupiter|Saturn|Earth|Neptune
2|space|Which planet is closest to the Sun?|Mercury|Venus|Earth|Mars
2|geo|How many continents are there?|7|5|6|8
2|geo|What is the capital of Italy?|Rome|Milan|Venice|Naples
2|geo|In which country are the pyramids of Giza?|Egypt|Mexico|India|Greece
2|geo|Which country has a red maple leaf on its flag?|Canada|Japan|Switzerland|Australia
2|geo|What is the capital of Spain?|Madrid|Barcelona|Lisbon|Seville
2|geo|Which is the coldest continent?|Antarctica|Europe|Asia|North America
2|spo|In which sport would you do a slam dunk?|Basketball|Tennis|Golf|Rugby
2|spo|How many rings are on the Olympic flag?|5|4|6|7
2|spo|Which sport uses a shuttlecock?|Badminton|Squash|Tennis|Cricket
2|math|How many sides does a hexagon have?|6|5|7|8
2|math|What is 9 x 6?|54|56|45|63
2|words|What is the opposite of "ancient"?|Modern|Old|Antique|Historic
2|words|Which of these words is a noun?|Table|Quickly|Jump|Happy
2|gen|How many years are in a century?|100|10|1000|50
2|gen|What is a baby goat called?|Kid|Calf|Lamb|Foal
23|ani|What is the largest mammal in the world?|Blue whale|Elephant|Giraffe|Great white shark
23|ani|What is a group of lions called?|A pride|A pack|A herd|A flock
23|ani|What is the only mammal that can truly fly?|Bat|Flying squirrel|Penguin|Ostrich
23|ani|What is a baby kangaroo called?|Joey|Kit|Cub|Pup
23|sci|What is H2O better known as?|Water|Salt|Oxygen|Sugar
23|sci|What is the hardest natural substance?|Diamond|Gold|Iron|Granite
23|space|Who was the first person to walk on the Moon?|Neil Armstrong|Buzz Aldrin|Yuri Gagarin|Tim Peake
23|geo|Which is the largest ocean on Earth?|Pacific|Atlantic|Indian|Arctic
23|geo|What is the capital of Portugal?|Lisbon|Porto|Madrid|Faro
23|geo|What is the capital of Japan?|Tokyo|Kyoto|Osaka|Seoul
23|geo|Which river flows through London?|Thames|Seine|Danube|Rhine
23|his|Who was the first President of the United States?|George Washington|Abraham Lincoln|Thomas Jefferson|John Adams
23|his|Which ship sank in 1912 after hitting an iceberg?|Titanic|Mayflower|Victory|Santa Maria
23|his|Who painted the Mona Lisa?|Leonardo da Vinci|Pablo Picasso|Vincent van Gogh|Claude Monet
23|his|In which country was the Great Wall built?|China|Japan|Mongolia|India
23|ent|What is the name of Harry Potter's owl?|Hedwig|Errol|Pigwidgeon|Fawkes
23|tech|In which game do players build with blocks and avoid Creepers?|Minecraft|Fortnite|Roblox|Mario Kart
23|ent|In Star Wars, who is Luke Skywalker's father?|Darth Vader|Obi-Wan Kenobi|Yoda|Han Solo
23|ent|Which wizarding school does Harry Potter attend?|Hogwarts|Durmstrang|Beauxbatons|Ilvermorny
23|tech|Which company makes the PlayStation?|Sony|Microsoft|Nintendo|Sega
23|ent|Who wrote the Harry Potter books?|J.K. Rowling|Roald Dahl|C.S. Lewis|J.R.R. Tolkien
23|ent|Who wrote "Charlie and the Chocolate Factory"?|Roald Dahl|David Walliams|Enid Blyton|Dr. Seuss
23|spo|How many players does a football team have on the pitch?|11|9|10|12
23|spo|In tennis, what is a score of zero called?|Love|Nil|Duck|Zero
23|mus|How many strings does a standard guitar have?|6|4|5|8
23|mus|How many keys does a standard piano have?|88|76|100|64
23|food|What is guacamole mainly made from?|Avocado|Peas|Cucumber|Spinach
23|food|What is sushi often wrapped in?|Seaweed|Lettuce|Rice paper|Bread
23|math|What is 7 x 8?|56|54|48|64
23|math|What is 12 x 12?|144|124|112|132
23|math|How many degrees are in a right angle?|90|180|45|360
23|gen|What is the currency of the United Kingdom?|Pound sterling|Euro|Dollar|Franc
23|words|What does "bonjour" mean in English?|Hello|Goodbye|Thank you|Please
3|sci|What is known as the powerhouse of the cell?|Mitochondria|Nucleus|Ribosome|Cell wall
3|sci|What type of energy does a moving object have?|Kinetic|Potential|Chemical|Nuclear
3|sci|Which blood cells help fight infection?|White blood cells|Red blood cells|Platelets|Plasma
3|space|What is the name of our galaxy?|The Milky Way|Andromeda|Whirlpool|Sombrero
3|geo|What is the largest hot desert in the world?|Sahara|Gobi|Kalahari|Atacama
3|mus|How many musicians are in a quartet?|4|3|5|8
3|words|What is a word that means the opposite of another word?|Antonym|Synonym|Homonym|Acronym
3|words|What does "www" stand for in a web address?|World Wide Web|Wide World Web|Web World Wide|World Web Window
3|math|What is the square root of 81?|9|8|7|18
3|math|What is Pi to two decimal places?|3.14|3.41|3.12|3.16
34|ani|How many hearts does an octopus have?|3|1|2|8
34|sci|How many bones are in the adult human body?|206|106|306|156
34|sci|What is the chemical symbol for gold?|Au|Ag|Gd|Go
34|sci|Roughly how fast does light travel?|300,000 km per second|30,000 km per second|3,000 km per second|3 million km per second
34|sci|What is the most common gas in Earth's atmosphere?|Nitrogen|Oxygen|Carbon dioxide|Argon
34|sci|What is the pH of pure water?|7|0|14|1
34|sci|Who developed the theory of relativity?|Albert Einstein|Isaac Newton|Stephen Hawking|Nikola Tesla
34|sci|What is the largest organ of the human body?|Skin|Liver|Brain|Lungs
34|sci|Which element has atomic number 1?|Hydrogen|Helium|Oxygen|Carbon
34|sci|What does a barometer measure?|Air pressure|Temperature|Humidity|Wind speed
34|space|About how long does sunlight take to reach Earth?|8 minutes|8 seconds|8 hours|8 days
34|space|What was the first artificial satellite called?|Sputnik 1|Apollo 1|Explorer 1|Vostok 1
34|space|Which planet rotates on its side?|Uranus|Neptune|Saturn|Mars
34|space|What is the hottest planet in our Solar System?|Venus|Mercury|Mars|Jupiter
34|geo|What is the capital of Australia?|Canberra|Sydney|Melbourne|Perth
34|geo|What is the capital of Canada?|Ottawa|Toronto|Vancouver|Montreal
34|geo|What is the smallest country in the world?|Vatican City|Monaco|San Marino|Liechtenstein
34|geo|Mount Everest sits on the border of Nepal and which country?|China|India|Bhutan|Pakistan
34|geo|Which country has the largest population?|India|China|USA|Indonesia
34|his|In which year did World War II end?|1945|1939|1918|1950
34|his|Who was the first woman to win a Nobel Prize?|Marie Curie|Florence Nightingale|Rosalind Franklin|Ada Lovelace
34|his|Which civilisation built Machu Picchu?|The Inca|The Aztecs|The Maya|The Romans
34|his|Which Roman city was buried by Mount Vesuvius?|Pompeii|Athens|Troy|Carthage
34|his|Who was the first person in space?|Yuri Gagarin|Neil Armstrong|Alan Shepard|John Glenn
34|his|In which year did humans first land on the Moon?|1969|1959|1972|1981
34|ent|What is the fictional African nation in Black Panther?|Wakanda|Zamunda|Genovia|Latveria
34|mus|Which band was John, Paul, George and Ringo?|The Beatles|The Rolling Stones|Queen|The Who
34|mus|Which singer is known as the "Queen of Pop"?|Madonna|Beyonce|Lady Gaga|Taylor Swift
34|mus|Which instrument did Jimi Hendrix famously play?|Electric guitar|Drums|Saxophone|Piano
34|mus|Freddie Mercury was the lead singer of which band?|Queen|Genesis|Duran Duran|The Police
34|mus|Which country did ABBA come from?|Sweden|Norway|Denmark|Netherlands
34|spo|Roughly how long is a marathon?|42 km|26 km|50 km|35 km
34|spo|In which sport would you see a "triple axel"?|Figure skating|Gymnastics|Diving|Snowboarding
34|spo|How many points is a touchdown worth in American football?|6|7|3|5
34|spo|In golf, what is one under par called?|Birdie|Eagle|Bogey|Albatross
34|spo|Which country hosted the 2016 Summer Olympics?|Brazil|China|United Kingdom|Japan
34|food|What is hummus mainly made from?|Chickpeas|Lentils|Peas|Kidney beans
34|food|Which spice gives paella its golden colour?|Saffron|Paprika|Cumin|Cinnamon
34|food|What type of food is Brie?|Cheese|Bread|Sausage|Wine
34|food|Which nut is marzipan made from?|Almond|Peanut|Walnut|Cashew
34|food|What is the green paste often served with sushi?|Wasabi|Miso|Matcha|Ponzu
34|food|Portuguese "bacalhau" is made from which fish?|Salted cod|Sardines|Octopus|Tuna
34|words|Which language has the most native speakers?|Mandarin Chinese|English|Spanish|Hindi
34|words|What is the fear of spiders called?|Arachnophobia|Claustrophobia|Agoraphobia|Acrophobia
34|math|What is 15% of 200?|30|15|20|35
34|math|What is 2 to the power of 10?|1024|512|2048|1000
34|math|What is the next prime number after 7?|11|9|10|13
34|math|What is 3 cubed?|27|9|81|33
34|gen|How many hours are in a week?|168|144|172|160
34|gen|What is the currency of Japan?|Yen|Yuan|Won|Ringgit
4|his|In which year did the Berlin Wall fall?|1989|1991|1985|1979
4|his|Who was the British Prime Minister for most of World War II?|Winston Churchill|Neville Chamberlain|Clement Attlee|Margaret Thatcher
4|his|Which empire was ruled by Suleiman the Magnificent?|Ottoman|Roman|Mongol|Persian
4|his|In which year did Columbus first reach the Americas?|1492|1498|1512|1453
4|his|Which Portuguese explorer first sailed from Europe to India?|Vasco da Gama|Ferdinand Magellan|Bartolomeu Dias|Pedro Alvares Cabral
4|his|In which year was the Magna Carta sealed?|1215|1066|1415|1314
4|his|Who was the UK's first female Prime Minister?|Margaret Thatcher|Theresa May|Indira Gandhi|Golda Meir
4|sci|What is the chemical symbol for sodium?|Na|So|Sd|Sn
4|sci|Which scientist set out the three laws of motion?|Isaac Newton|Galileo Galilei|Albert Einstein|Johannes Kepler
4|sci|Who discovered penicillin?|Alexander Fleming|Louis Pasteur|Joseph Lister|Edward Jenner
4|sci|What is the unit of electrical resistance?|Ohm|Volt|Watt|Ampere
4|sci|What does the "N" in DNA stand for?|Nucleic|Nitrogen|Nuclear|Neutral
4|space|What is the name of the space telescope launched in 2021?|James Webb|Hubble|Kepler|Spitzer
4|space|Which moon of Saturn has a thick atmosphere?|Titan|Europa|Ganymede|Io
4|geo|What is the capital of New Zealand?|Wellington|Auckland|Christchurch|Queenstown
4|geo|Which country has the most pyramids?|Sudan|Egypt|Mexico|Peru
4|geo|What is the capital of Brazil?|Brasilia|Rio de Janeiro|Sao Paulo|Salvador
4|geo|What is the deepest ocean trench?|Mariana Trench|Puerto Rico Trench|Java Trench|Tonga Trench
4|geo|The Atacama Desert is mostly in which country?|Chile|Peru|Argentina|Bolivia
4|geo|What is the capital of Iceland?|Reykjavik|Oslo|Helsinki|Nuuk
4|ent|Which film won the very first Academy Award for Best Picture?|Wings|Sunrise|The Jazz Singer|Metropolis
4|ent|Who directed "Jaws" and "E.T."?|Steven Spielberg|George Lucas|James Cameron|Ridley Scott
4|ent|In "The Godfather", what is the family surname?|Corleone|Soprano|Gambino|Montana
4|ent|Which TV series is about the fight for the Iron Throne?|Game of Thrones|The Witcher|Vikings|The Crown
4|ent|Who played Jack in the film Titanic?|Leonardo DiCaprio|Brad Pitt|Matt Damon|Johnny Depp
4|mus|Who composed the "Moonlight Sonata"?|Beethoven|Mozart|Bach|Chopin
4|mus|What was Elvis Presley's middle name?|Aaron|Allen|Andrew|Arthur
4|spo|Where were the first modern Olympic Games held in 1896?|Athens|Paris|London|Rome
4|spo|How many players are on a rugby union team on the field?|15|13|11|12
4|spo|What is the maximum break in snooker, without free balls?|147|155|180|100
4|food|Which country does Manchego cheese come from?|Spain|Italy|France|Portugal
4|food|Prosecco comes from which country?|Italy|France|Spain|Portugal
4|words|What is a palindrome?|A word that reads the same backwards|A word with no vowels|A very long word|A word that sounds like another
4|math|How many sides does a dodecagon have?|12|10|11|20
`,
TF: `
1|ani|Fish can breathe underwater.|T
1|ani|Cows can fly.|F
1|gen|Snow is hot.|F
1|gen|A rainbow has seven colours.|T
1|ani|Spiders have six legs.|F
1|space|The Moon is made of cheese.|F
1|ani|Elephants are bigger than mice.|T
1|food|Carrots grow under the ground.|T
1|gen|There are 12 months in a year.|T
1|ani|A baby frog is called a tadpole.|T
1|math|5 is bigger than 8.|F
1|food|Milk comes from cows.|T
1|gen|Grass is usually green.|T
1|ani|Dogs can bark.|T
1|space|The Sun comes out at night.|F
12|ani|Wild penguins live at the North Pole.|F
12|space|The Sun is a planet.|F
12|ani|Bats are completely blind.|F
2|ani|A shark is a mammal.|F
2|sci|The Sun is a star.|T
2|ani|Octopuses have eight arms.|T
2|space|There are eight planets in our Solar System.|T
2|geo|The Pacific is the biggest ocean.|T
2|sci|Sound travels faster than light.|F
23|ani|Some frogs can freeze in winter and survive.|T
23|food|A tomato is a fruit.|T
23|geo|Australia is both a country and a continent.|T
23|ani|Cats sleep for more than half the day.|T
23|sci|Lightning never strikes the same place twice.|F
23|ani|Koalas are a type of bear.|F
23|geo|Mount Everest is the highest mountain above sea level.|T
23|ani|Ostriches bury their heads in the sand when scared.|F
34|his|The Romans built Hadrian's Wall.|T
34|ani|Goldfish only have a three-second memory.|F
34|space|You can easily see the Great Wall of China from the Moon.|F
34|sci|Diamonds are made of carbon.|T
34|ani|A group of crows is called a murder.|T
34|sci|Water boils at a lower temperature on a high mountain.|T
34|geo|Most of the Amazon rainforest is in Brazil.|T
34|his|Napoleon was unusually short for his time.|F
34|space|A day on Venus is longer than its year.|T
34|ani|Properly stored honey can last for thousands of years.|T
34|ani|Banana plants are trees.|F
34|geo|Portugal is the westernmost country of mainland Europe.|T
34|his|The Eiffel Tower was built for the 1889 World's Fair.|T
34|ani|An octopus has blue blood.|T
34|geo|Iceland is mostly covered in ice.|F
4|his|Cleopatra lived closer in time to the Moon landing than to the building of the Great Pyramid.|T
4|geo|Russia spans 11 time zones.|T
4|his|The Hundred Years' War lasted exactly 100 years.|F
4|mus|Mozart was born in Vienna.|F
4|his|Oxford University is older than the Aztec Empire.|T
4|ani|Sharks have existed for longer than trees.|T
4|food|Peanuts are a type of nut.|F
4|geo|The Sahara is the largest desert on Earth.|F
4|spo|The Tokyo 2020 Olympics were held in 2021.|T
4|geo|Scotland's national animal is the unicorn.|T
4|ent|The Simpsons is the longest-running American scripted primetime TV show.|T
4|sci|Venus is hotter than Mercury.|T
`,
NUM: `
1|gen|How many wheels does a tricycle have?|3|wheels
1|gen|How many fingers are on two hands, thumbs included?|10|fingers
1|ani|How many arms does an octopus have?|8|arms
1|gen|How many months are in a year?|12|months
1|ani|How many legs does a spider have?|8|legs
12|math|How many sides does a pentagon have?|5|sides
12|gen|How many colours are in a rainbow?|7|colours
12|gen|How many hours are in a day?|24|hours
12|ent|How many dalmatians are in the famous Disney film title?|101|dogs
2|spo|How many players are on a basketball team on court?|5|players
2|math|How many seconds are in 5 minutes?|300|seconds
23|gen|How many keys does a standard piano have?|88|keys
23|space|How many moons does Mars have?|2|moons
23|geo|How many countries make up the United Kingdom?|4|countries
23|gen|How many squares are on a chessboard?|64|squares
23|gen|How many cards are in a deck, without jokers?|52|cards
23|ani|How many legs does a crab have, including claws?|10|legs
23|ent|How many books are in the main Harry Potter series?|7|books
23|spo|How many minutes is a football match, without extra time?|90|minutes
234|ani|How many teeth does an adult human usually have, including wisdom teeth?|32|teeth
34|geo|How tall is Mount Everest, in metres?|8849|metres
34|his|In what year did the Titanic sink?|1912|
34|space|How many Earth days does Mars take to orbit the Sun?|687|days
34|geo|How many countries are in the European Union?|27|countries
34|sci|At what temperature does water boil, in Fahrenheit?|212|°F
34|his|In what year did the first iPhone go on sale?|2007|
34|his|In what year was the Eiffel Tower completed?|1889|
34|sci|How many elements are on the periodic table?|118|elements
34|geo|How many states are in the USA?|50|states
34|mus|How many symphonies did Beethoven complete?|9|symphonies
34|geo|How tall is the Eiffel Tower in metres, including antennas?|330|metres
4|geo|How long is the Great Wall of China, with all its branches, in km?|21196|km
4|space|What is the average distance from Earth to the Moon, in km?|384400|km
4|gen|How many bones are in the adult human body?|206|bones
4|his|In what year did the Western Roman Empire traditionally fall?|476|
4|sci|Roughly how fast does sound travel in air, in metres per second?|343|m/s
4|his|In what year was William Shakespeare born?|1564|
`,
ORDER: `
1|ani|Smallest to biggest|Ant;Mouse;Dog;Elephant
1|math|Smallest number to biggest|2;5;9;14
1|gen|Order these meals through the day|Breakfast;Lunch;Afternoon snack;Dinner
1|gen|Order the seasons, starting with spring|Spring;Summer;Autumn;Winter
12|ani|Order the life of a butterfly|Egg;Caterpillar;Chrysalis;Butterfly
12|words|Put these in alphabetical order|Apple;Banana;Cherry;Grape
12|math|Lowest to highest|Ten;Twenty-five;Fifty;One hundred
2|space|Closest to the Sun first|Mercury;Venus;Earth;Mars
2|ani|Slowest to fastest|Snail;Tortoise;Human;Cheetah
2|geo|Smallest country to largest|Portugal;France;Brazil;Russia
23|math|Smallest to largest|0.5;3/4;1.2;2
23|his|Oldest invention to newest|The wheel;Printing press;Telephone;Smartphone
23|ani|Lightest to heaviest|Hamster;Cat;Horse;Blue whale
3|his|Oldest to most recent|Great Pyramid built;Roman Colosseum built;Columbus reaches America;First Moon landing
3|space|Smallest planet to largest|Mercury;Mars;Earth;Jupiter
3|geo|From north to south|Norway;Germany;Italy;South Africa
3|sci|Smallest to largest|Atom;Human cell;Grain of sand;Football
3|ent|Oldest film to newest|The Wizard of Oz;Star Wars;Toy Story;Frozen
34|geo|Smallest population to largest|Iceland;Portugal;Spain;Brazil
34|his|Earliest to latest|Battle of Hastings;Magna Carta;Black Death;Columbus reaches America
4|space|Closest to the Sun first|Jupiter;Saturn;Uranus;Neptune
4|geo|Shortest mountain to tallest|Ben Nevis;Mont Blanc;Kilimanjaro;Everest
4|mus|Composers, earliest born first|Bach;Mozart;Beethoven;Chopin
4|sci|Lowest boiling point to highest|Nitrogen;Water;Mercury;Iron
4|his|Earliest to latest|First World War begins;Wall Street Crash;Second World War ends;Berlin Wall falls
`,
EMOJI: `
1|Story|🐷🐷🐷🐺🏠|The Three Little Pigs|Peppa Pig|Charlotte's Web|Babe
1|Story|👧🐻🐻🐻🥣|Goldilocks and the Three Bears|Little Red Riding Hood|Paddington|Winnie the Pooh
1|Story|👧🧺🐺👵|Little Red Riding Hood|Hansel and Gretel|Goldilocks|Cinderella
1|Film|❄️👸⛄|Frozen|Moana|Tangled|Brave
1|Film|🤠🚀🧸|Toy Story|Cars|Up|Inside Out
1|Story|👠🎃🕛👸|Cinderella|Snow White|Sleeping Beauty|Rapunzel
1|Film|🐠🔍|Finding Nemo|The Little Mermaid|Shark Tale|Moana
1|Thing|☀️🌧️🌈|Rainbow|Snowman|Volcano|Tornado
1|Thing|🎂🎈🎁|Birthday party|Bedtime|Bath time|School day
12|Film|🦁👑|The Lion King|Madagascar|The Jungle Book|Zootopia
12|Film|🍎👸💤|Snow White|Sleeping Beauty|Cinderella|Brave
12|Film|🏠🎈🎈👴|Up|Coco|Cars|Luca
12|Thing|⛄🥕🧣|Snowman|Scarecrow|Rabbit|Pirate
2|Film|🕷️👨|Spider-Man|Ant-Man|Batman|Iron Man
2|Film|🧙‍♂️⚡👓|Harry Potter|The Hobbit|Percy Jackson|Narnia
2|Film|🦖🏝️|Jurassic Park|King Kong|Ice Age|Godzilla
2|Film|🐭👨‍🍳🇫🇷|Ratatouille|Stuart Little|Cinderella|The Aristocats
2|Film|👻👻🚫|Ghostbusters|Casper|Coco|Monsters, Inc.
2|Film|🧞🪔🐒|Aladdin|Sinbad|The Jungle Book|Tarzan
2|Film|🐼🥋|Kung Fu Panda|Turning Red|Mulan|The Karate Kid
2|Film|👾🚪👧|Monsters, Inc.|Coraline|Inside Out|Hotel Transylvania
2|Film|🌊🛶🐔|Moana|Brave|Encanto|Luca
2|Film|💀🎸🌼🇲🇽|Coco|Encanto|Ferdinand|Rio
23|Phrase|🌧️🐱🐶|Raining cats and dogs|Cat and mouse|Dog days|Fighting like cats and dogs
23|Phrase|🧩🍰|A piece of cake|Cake walk|Have your cake and eat it|Sweet tooth
23|Phrase|⏰💸|Time is money|Money talks|Pay day|Time flies
23|Phrase|🧊🔨|Break the ice|Cold feet|Ice cold|On thin ice
23|Film|🧠😀😢😡|Inside Out|Soul|Up|WALL-E
23|Film|🐔🏃‍♀️🥧|Chicken Run|Hop|Rango|Babe
3|Film|🚢🧊💔|Titanic|Frozen|The Notebook|Pirates of the Caribbean
3|Film|👽📞🏠|E.T.|Toy Story|Home Alone|Signs
3|Film|🏴‍☠️💀🏝️⚓|Pirates of the Caribbean|Treasure Planet|Peter Pan|Hook
3|Film|👦🏠🎄🪤|Home Alone|Elf|The Grinch|The Polar Express
3|Film|🦈🏖️|Jaws|The Meg|Finding Nemo|Shark Tale
3|Film|💍🌋🧝|The Lord of the Rings|Harry Potter|Narnia|Eragon
3|Film|⭐⚔️🌌|Star Wars|Star Trek|Guardians of the Galaxy|Interstellar
3|Film|🕰️🚗⚡|Back to the Future|Cars|The Time Machine|Fast & Furious
3|Phrase|🐘🏠|The elephant in the room|White elephant|Never forgets|Home sweet home
3|Phrase|🌙💙|Once in a blue moon|Over the moon|Feeling blue|Moonwalk
3|Place|🗽🍎|New York|London|Paris|Rome
3|Place|🗼🥖|Paris|Berlin|Madrid|Brussels
3|Place|🦘🏄|Australia|New Zealand|Hawaii|South Africa
3|Place|🎡💂☕|London|Dublin|Edinburgh|Amsterdam
4|Film|🕵️🍸🇬🇧|James Bond|Mission: Impossible|Kingsman|Sherlock Holmes
4|Film|🥊🐯🏃|Rocky|Raging Bull|Million Dollar Baby|Creed
4|Film|🔔🎄😇|It's a Wonderful Life|Elf|Love Actually|Home Alone
4|Phrase|🐈👜|Let the cat out of the bag|Cat nap|Curiosity killed the cat|Copycat
4|Phrase|🍎👁️|The apple of my eye|A bad apple|The Big Apple|An apple a day
4|Phrase|💰☔📅|Save it for a rainy day|Right as rain|Under the weather|Every cloud has a silver lining
4|Place|🍕🛵🏛️|Rome|Athens|Barcelona|Lisbon
4|Place|⛩️🍣🗻|Japan|China|Korea|Thailand
4|Place|🌷🚲🧀|The Netherlands|Denmark|Switzerland|Belgium
4|Place|🐂💃🥘|Spain|Mexico|Portugal|Italy
`,
};

// Name That Tune: traditional / classical melodies (all public domain).
// level|title|bpm|notes   notes = NOTE/beats separated by spaces, R = rest
RAW.TUNES = `
12|Twinkle Twinkle Little Star|110|C4/1 C4/1 G4/1 G4/1 A4/1 A4/1 G4/2 F4/1 F4/1 E4/1 E4/1 D4/1 D4/1 C4/2
1234|Happy Birthday|100|G4/.75 G4/.25 A4/1 G4/1 C5/1 B4/2 G4/.75 G4/.25 A4/1 G4/1 D5/1 C5/2
12|Mary Had a Little Lamb|120|E4/1 D4/1 C4/1 D4/1 E4/1 E4/1 E4/2 D4/1 D4/1 D4/2 E4/1 G4/1 G4/2
12|Old MacDonald Had a Farm|130|G4/1 G4/1 G4/1 D4/1 E4/1 E4/1 D4/2 B4/1 B4/1 A4/1 A4/1 G4/2
12|Row, Row, Row Your Boat|110|C4/1.5 C4/1.5 C4/1 D4/.5 E4/1.5 E4/1 D4/.5 E4/1 F4/.5 G4/3
12|London Bridge Is Falling Down|120|G4/1.5 A4/.5 G4/1 F4/1 E4/1 F4/1 G4/2 D4/1 E4/1 F4/2 E4/1 F4/1 G4/2
123|Frère Jacques|120|C4/1 D4/1 E4/1 C4/1 C4/1 D4/1 E4/1 C4/1 E4/1 F4/1 G4/2 E4/1 F4/1 G4/2
12|The Itsy Bitsy Spider|120|G4/.5 C5/1 C5/.5 C5/1 D5/.5 E5/1.5 E5/1 E5/.5 D5/1 C5/.5 D5/1 E5/.5 C5/2
12|The Wheels on the Bus|120|C4/1 F4/1 F4/.5 F4/.5 F4/1 A4/1 C5/1 A4/1 F4/2 G4/1 E4/1 C4/2
123|Jingle Bells|140|E4/1 E4/1 E4/2 E4/1 E4/1 E4/2 E4/1 G4/1 C4/1.5 D4/.5 E4/4
123|Pop Goes the Weasel|130|C4/1 C4/.5 D4/1 D4/.5 E4/.5 G4/.5 E4/.5 C4/1.5
234|Ode to Joy (Beethoven)|120|E4/1 E4/1 F4/1 G4/1 G4/1 F4/1 E4/1 D4/1 C4/1 C4/1 D4/1 E4/1 E4/1.5 D4/.5 D4/2
34|Für Elise (Beethoven)|100|E5/.5 D#5/.5 E5/.5 D#5/.5 E5/.5 B4/.5 D5/.5 C5/.5 A4/1.5 C4/.5 E4/.5 A4/.5 B4/1.5
234|Symphony No. 5 (Beethoven)|108|R/.5 G4/.5 G4/.5 G4/.5 D#4/2.5 R/.5 F4/.5 F4/.5 F4/.5 D4/3
234|In the Hall of the Mountain King|120|A3/.5 B3/.5 C4/.5 D4/.5 E4/.5 C4/.5 E4/1 D#4/.5 B3/.5 D#4/1 D4/.5 A#3/.5 D4/1 A3/.5 B3/.5 C4/.5 D4/.5 E4/.5 C4/.5 E4/.5 A4/.5 G4/.5 E4/.5 C4/.5 E4/.5 G4/2
34|Here Comes the Bride (Wagner)|70|C4/1 F4/.75 F4/.25 F4/2 C4/1 G4/.75 E4/.25 F4/2
234|Brahms' Lullaby|90|E4/.5 E4/.5 G4/1.5 E4/.5 E4/.5 G4/1.5 E4/.5 G4/.5 C5/1 B4/1.5 A4/.5 A4/1 G4/1
34|Greensleeves|110|A4/1 C5/2 D5/1 E5/1.5 F5/.5 E5/1 D5/2 B4/1 G4/1.5 A4/.5 B4/1 C5/2 A4/1
34|Eine kleine Nachtmusik (Mozart)|120|G4/1 R/.5 D4/.5 G4/1 R/.5 D4/.5 G4/.5 D4/.5 G4/.5 B4/.5 D5/2
34|Morning Mood (Grieg)|110|G5/.5 E5/.5 D5/.5 C5/.5 D5/.5 E5/.5 G5/.5 E5/.5 D5/.5 C5/.5 D5/.5 E5/.25 D5/.25 E5/.5 G5/.5 E5/.5 G5/.5 A5/.5 E5/.5 A5/.5 G5/.5 E5/.5 D5/.5 C5/2
34|Rondo alla Turca (Mozart)|130|B4/.25 A4/.25 G#4/.25 A4/.25 C5/1 D5/.25 C5/.25 B4/.25 C5/.25 E5/1 F5/.25 E5/.25 D#5/.25 E5/.25 B5/.25 A5/.25 G#5/.25 A5/.25 B5/.25 A5/.25 G#5/.25 A5/.25 C6/1.5
234|Auld Lang Syne|100|C4/1 F4/1.5 F4/.5 F4/1 A4/1 G4/1.5 F4/.5 G4/1 A4/1 F4/1.5 F4/.5 A4/1 C5/1 D5/3
34|Amazing Grace|90|C4/1 F4/2 A4/.5 F4/.5 A4/2 G4/1 F4/2 D4/1 C4/2
234|When the Saints Go Marching In|140|C4/1 E4/1 F4/1 G4/4 C4/1 E4/1 F4/1 G4/4 C4/1 E4/1 F4/1 G4/2 E4/2 C4/2 E4/2 D4/3
234|La Cucaracha|150|C4/.5 C4/.5 C4/.5 F4/1.5 A4/1 C4/.5 C4/.5 C4/.5 F4/1.5 A4/1 F4/1 F4/.5 E4/.5 E4/.5 D4/.5 D4/.5 C4/2
34|The Entertainer (Joplin)|90|D4/.25 D#4/.25 E4/.25 C5/.5 E4/.25 C5/.5 E4/.25 C5/1.25 C5/.25 D5/.25 D#5/.25 E5/.25 C5/.25 D5/.25 E5/.5 B4/.25 D5/.5 C5/1.5
`;

const QBANK = (() => {
  const parseLv = s => s.split('').map(Number).filter(n => n >= 1 && n <= 4);
  const lines = t => t.split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('//'));
  // merge in the extra questions from questions-more.js (if loaded)
  if (typeof I18N !== 'undefined' && I18N.pt && typeof BANK_PT !== 'undefined') {
    // Portuguese: its own questions (questions-pt.js); the tunes are shared, with their Portuguese names
    const tunes = lines(RAW.TUNES + '\n' + EXTRA.TUNES).map(l => { const p = l.split('|'); p[1] = BANK_PT.TUNE_NAMES[p[1]]; return p[1] ? p.join('|') : ''; });
    ['MC', 'TF', 'NUM', 'ORDER', 'EMOJI'].forEach(k => { RAW[k] = BANK_PT[k]; });
    RAW.TUNES = tunes.join('\n') + BANK_PT.TUNES;
  } else if (typeof EXTRA !== 'undefined') ['MC', 'TF', 'NUM', 'ORDER', 'EMOJI', 'TUNES'].forEach(k => { if (EXTRA[k]) RAW[k] += '\n' + EXTRA[k]; });
  const out = { mc: [], tf: [], num: [], order: [], emoji: [] };
  lines(RAW.MC).forEach(l => { const p = l.split('|'); if (p.length >= 7) out.mc.push({ type: 'mc', lv: parseLv(p[0]), cat: p[1], q: p[2], answers: p.slice(3, 7) }); });
  lines(RAW.TF).forEach(l => { const p = l.split('|'); if (p.length >= 4) out.tf.push({ type: 'tf', lv: parseLv(p[0]), cat: p[1], q: p[2], a: p[3].trim().toUpperCase() === 'T' }); });
  lines(RAW.NUM).forEach(l => { const p = l.split('|'); if (p.length >= 4) out.num.push({ type: 'num', lv: parseLv(p[0]), cat: p[1], q: p[2], a: Number(p[3]), unit: (p[4] || '').trim() }); });
  lines(RAW.ORDER).forEach(l => { const p = l.split('|'); if (p.length >= 4) out.order.push({ type: 'order', lv: parseLv(p[0]), cat: p[1], q: p[2], items: p[3].split(';').map(s => s.trim()) }); });
  lines(RAW.EMOJI).forEach(l => { const p = l.split('|'); if (p.length >= 7) out.emoji.push({ type: 'emoji', lv: parseLv(p[0]), cat: 'emoji', kind: p[1], e: p[2], answers: p.slice(3, 7) }); });
  out.tune = [];
  lines(RAW.TUNES).forEach(l => { const p = l.split('|'); if (p.length >= 4) out.tune.push({ type: 'tune', lv: parseLv(p[0]), cat: 'mus', name: p[1], bpm: +p[2], notes: p[3].trim() }); });
  Object.values(out).forEach(arr => arr.forEach(q => { q.id = q.type + ':' + (q.q || q.e || q.name); }));
  // drop exact duplicates (same question text)
  Object.keys(out).forEach(k => { const seen = new Set(); out[k] = out[k].filter(q => !seen.has(q.id) && seen.add(q.id)); });
  return out;
})();
