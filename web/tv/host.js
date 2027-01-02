// The host's script. Every moment has a pool of lines; Host.line() deals them out like a shuffled deck,
// so the same joke never comes round twice in a row. Tokens like {name} are filled in from the values given.
const Host = (() => {
  const P = {
    // ---------------------------------------------------------------- joining + intro
    join: ['Welcome, {name}!', 'Say hello to {name}!', '{name} has joined the game!', 'Great to have you, {name}!', 'Ooh, here comes {name}!',
      'Give it up for {name}!', '{name} is in the building!', 'A big studio welcome to {name}!', '{name}! The crowd goes wild!', 'Look who it is! It\'s {name}!'],
    joinPhoto: ['Looking good, {name}!', 'What a face! Welcome, {name}!', 'Hello, {name}! Lovely selfie!', '{name} is ready for their close-up!',
      'Camera loves you, {name}! Welcome!', 'Now that is a winning smile. Welcome, {name}!'],
    joinYoung: ['Welcome, {name}! Our little superstar!', 'Here comes {name}! Watch out, grown-ups!', '{name} is here. The grown-ups had better be careful!'],
    joinGrown: ['Welcome, {name}! No pressure, but the kids are watching.', '{name} is here! Time to show the youngsters how it\'s done.'],
    welcome: ['Good evening, and welcome to Quiz Night!', 'Hello, hello, and welcome to Quiz Night!', 'Welcome, everybody, to Quiz Night, the family quiz show!',
      'Lights, camera, quiz! Welcome to Quiz Night!', 'It\'s showtime! Welcome to Quiz Night!', 'Settle down, settle down! Welcome to Quiz Night!',
      'Good evening, quiz fans! Are you ready? I said, ARE YOU READY?', 'From the comfort of your very own sofa, it\'s Quiz Night!'],
    introPlayers: ['Tonight\'s players are {names}!', 'Our brave contestants tonight are {names}!', 'Battling for glory tonight: {names}!',
      'Let\'s meet tonight\'s players: {names}!', 'Who will be crowned champion? Will it be {names}?'],
    introSolo: ['Tonight, {name} takes on the quiz, solo!', 'One player, one quiz. {name}, it\'s you against me!', '{name}, it\'s just you tonight. No pressure!'],
    letsGo: ['Grab your phones, they\'re your buzzers. Let\'s play!', 'Phones at the ready. Let\'s get this show started!', 'Get those fingers ready. Let\'s play!',
      'Rules are simple: have fun, and no peeking at each other\'s phones! Let\'s go!', 'May the best brain win. Let\'s play!', 'Seat belts on. Here we go!'],
    // ---------------------------------------------------------------- rounds
    roundHype: ['Right then!', 'On to the next one!', 'Here we go!', 'Brains switched on?', 'Hold on to your hats!', 'Things are heating up!',
      'You\'re all doing brilliantly. Mostly.', 'Let\'s keep this party going!', 'Okay, quiz fans!', 'No time to waste!'],
    miniHype: ['Time for a mini-game!', 'Let\'s shake things up with a mini-game!', 'Put your thinking caps down. It\'s mini-game time!',
      'Stretch those fingers. Mini-game coming up!', 'A little break from the questions. Mini-game!', 'Everybody loves a mini-game!'],
    favQ: ['This one\'s for our {fav} fan, {name}!', '{name}, you picked {fav}. Let\'s see if you know your stuff!', 'A {fav} question! {name}, eyes on the screen!',
      '{name} loves {fav}, so here\'s one for you!', 'Calling all {fav} fans, especially {name}!'],
    // ---------------------------------------------------------------- answers
    answerIs: ['The answer is…', 'Let\'s see the answer…', 'Here\'s the answer…', 'And the right answer is…', 'Drumroll please…', 'Is it the one you picked? It\'s…',
      'Moment of truth…', 'Fingers crossed…'],
    timeUp: ['Time\'s up!', 'And that\'s time!', 'Pencils down!', 'Phones down, please!', 'Too late now!', 'Tick tock, that\'s the lot!'],
    correctSolo: ['Correct! Well done, {name}!', 'Yes! {name} gets it!', 'Spot on, {name}!', '{name}, you genius!', 'Nailed it, {name}!', 'Brilliant, {name}!',
      'Get in! Well done, {name}!', 'Big brain moment for {name}!'],
    correctSome: ['Well done {names}!', 'Points for {names}!', 'Nicely done, {names}!', 'Top marks for {names}!', '{names} knew it!', 'Hooray for {names}!'],
    fastest: ['{name} was fastest!', '{name} was quickest on the draw!', 'Speedy {name} wins the bonus!', 'Lightning fingers from {name}!', '{name} was off like a rocket!'],
    everyone: ['Everyone got it right!', 'A clean sweep! Well done, everyone!', 'Everybody knew that one!', 'Too easy! Everyone gets points!', 'Full marks all round!',
      'You\'re all geniuses! Or it was very easy.'],
    nobody: ['Nobody got that one!', 'Ooh, that one stumped everybody!', 'Tricky! Nobody got it.', 'Not a single one! I\'ll pretend I knew it too.', 'Zero! Zilch! Nada!',
      'Hmm, I think the question was too hard. Or you were all daydreaming!'],
    // ---------------------------------------------------------------- buzzer
    buzzWho: ['{name}?', '{name}, go on!', 'Yes, {name}?', '{name} buzzed first!', 'Over to you, {name}!'],
    buzzRight: ['Correct! {ans}. {pts} points to {name}!', 'Yes! It\'s {ans}! {pts} points for {name}!', '{name} nails it! {ans}! {pts} points!',
      'Right answer, {name}! {ans}. That\'s {pts} points!'],
    buzzWrong: ['Ooh, wrong, {name}!', 'Not this time, {name}!', 'Oh no, {name}! That\'s not it.', 'Uh oh! Wrong answer, {name}!', 'Bad luck, {name}!'],
    buzzSlow: ['Out of time, {name}!', '{name}, you buzzed but then froze!', 'Too slow, {name}!'],
    steal: ['Anyone else? Buzz in to steal!', 'Who wants to steal it?', 'It\'s up for grabs! Buzz in!', 'Steal it! Quick!'],
    // ---------------------------------------------------------------- scoreboard
    leaderSolo: ['{name}, you have {pts} points!', 'Looking good, {name}! {pts} points so far.', '{pts} points, {name}! Keep it up!'],
    leader: ['{name} is in the lead with {pts} points!', 'At the top of the scoreboard, it\'s {name}!', '{name} leads the way with {pts}!', 'Top of the pile: {name}!',
      '{name} is on fire with {pts} points!'],
    newLeader: ['We have a new leader! {name} takes the top spot from {old}!', 'All change! {name} overtakes {old}!', 'Watch out, {old}! {name} is the new leader!',
      'Plot twist! {name} jumps into first place!'],
    tie: ['It\'s neck and neck! {names} are tied on {pts}!', 'Wow, a tie at the top! {names} on {pts} points!', 'Can\'t separate them! {names} are level!'],
    close: ['Only {gap} points between {name} and {second}! This is close!', '{second} is just {gap} points behind {name}. Nail-biting stuff!',
      'It\'s tight at the top! {name} leads {second} by just {gap}!'],
    bigLead: ['{name} is running away with it! Can anyone catch them?', 'Somebody stop {name}! What a lead!', '{name} is miles ahead. Everyone else, time to wake up!'],
    cheerLast: ['Don\'t worry, {name}, there\'s plenty of game left!', 'Come on, {name}! The comeback starts now!', 'Keep going, {name}! The wheel might help you out!',
      '{name}, it\'s not over till it\'s over!'],
    // ---------------------------------------------------------------- mini-games
    simonGo: ['Simon says, fingers ready!', 'Listen carefully…', 'Only when Simon says!', 'Don\'t get caught out!'],
    simonGotcha: ['Simon didn\'t say! Gotcha, {names}!', 'Ha! Simon didn\'t say, {names}!', 'Caught you, {names}! Simon never said!', 'Oh dear, {names}. Simon didn\'t say!'],
    simonNobody: ['Simon didn\'t say! Nobody fell for it. Well done!', 'Nice try, Simon! Nobody was fooled.', 'You\'re all too clever for Simon!'],
    oddFirst: ['{name} spotted it first!', 'Eagle eyes {name}!', '{name} found it in a flash!', 'Sharp eyes from {name}!'],
    spotFirst: ['{name} found them all first!', 'Detective {name} cracks the case!', '{name} has eyes like a hawk!'],
    reflexFast: ['{name} was fastest, in {secs} seconds!', 'Quickest fingers in the house: {name}, {secs} seconds!', '{name} wins it! {secs} seconds!'],
    mashIntro: ['Fingers on buttons! When I say go, tap like crazy!', 'Warm up those thumbs! Tap as fast as you can when I say go!', 'This is a test of pure finger power! Ready?'],
    mashAgain: ['Again! Even faster this time!', 'Round two! Shake out those fingers!', 'One more go! Tap tap tap!'],
    mashWin: ['{name} wins it with {n} taps! Those fingers are on fire!', 'Wow! {n} taps from {name}! Is that even legal?', '{name} is the tapping champion with {n}!',
      '{n} taps! {name}, have you been practising?'],
    potatoIntro: ['Here comes the bomb! If it lands on your phone, pass it on, quick!', 'Careful now… one hot potato, about to go bang! Pass it fast!',
      'Tick tock! Don\'t be the one holding the bomb when it goes off!'],
    potatoAgain: ['Here we go again! New bomb, new fuse!', 'One more bomb! Who\'s going to get it this time?', 'Fresh bomb coming through!'],
    boom: ['BOOM! {name} was holding the bomb!', 'KABOOM! Sorry, {name}!', 'Bang! {name} gets blown to bits! Everybody else, phew!',
      'BOOM! After {n} passes, it\'s {name} who goes up in smoke!', 'Oh no, {name}! Should have passed it quicker!'],
    clockIntro: ['Stop the clock at exactly {t} seconds! The clock vanishes, so count in your head!', 'Your target is {t} seconds. The clock will disappear, so count carefully!',
      'Count to {t} in your head, then hit stop! Ready?'],
    clockWin: ['{name} was closest, only {off} seconds out!', 'Great timing, {name}! Just {off} seconds off!', '{name} has a clock in their head! {off} seconds out!'],
    clockPerfect: ['PERFECT! {name} stopped it bang on time!', 'Unbelievable! {name} is a human stopwatch!', 'Spot on, {name}! Perfect timing!'],
    memoryWin: ['{name} remembered them all, fastest! What a memory!', 'Memory master {name}!', '{name} has a brain like an elephant!', 'Total recall from {name}!'],
    streak: ['{name} is on a streak of {n}!', '{n} in a row for {name}! Can they keep it going?', '{name} is unstoppable! {n} in a row!'],
    simonMissed: ['It was {col}! Nobody got it!', '{col}! Come on, Simon was clear!', 'Too slow! The answer was {col}.', 'Hello? It was {col}! Wakey wakey!'],
    tfTrue: ['True!', 'That\'s true!', 'Believe it or not, true!', 'Yep, true!', 'It\'s true!', 'Totally true!'],
    tfFalse: ['False!', 'That\'s false!', 'Nope, false!', 'Not true!', 'Fake news! False!', 'Absolutely false!'],
    finalWin: ['{name} bet {pts} and got it right!', '{name} bet {pts}… and WINS it!', 'Brave {name}! {pts} points on the line, and it pays off!', 'Ka-ching! {name} wins {pts}!'],
    finalWinZero: ['{name} got it right, but bet nothing!', '{name} knew it, but played it safe. Zero bet!', 'Right answer, {name}! Shame about that zero bet!'],
    finalLose: ['{name} bet {pts}… and loses it!', 'Oh no! {name} loses {pts} points!', 'Ouch! {pts} points gone for {name}!', '{name} gambled {pts}… and the house wins!'],
    finalLoseZero: ['{name} got it wrong, but bet nothing. Phew!', 'Wrong, {name}, but you bet nothing. Clever!', 'Not right, {name}, but your points are safe!'],
    // ---------------------------------------------------------------- wheel + ending
    wheelSpinner: ['{name}, you\'re at the bottom of the scoreboard, so you get to spin the wheel!', 'Time to spin the wheel! {name}, it\'s your turn.',
      '{name}, let\'s see if the wheel can help you out! Spin it!', 'Round and round it goes! {name}, give it a big spin!',
      '{name}, feeling lucky? Spin that wheel!', 'Wheel time! {name}, hit that big button and let\'s see what happens!'],
    finaleIntro: ['And the winner of Quiz Night is…', 'The moment you\'ve all been waiting for. Tonight\'s champion is…', 'Let\'s find out who wins Quiz Night! It\'s…'],
    winner: ['{name}, with {pts} points! Congratulations! What a game!', '{name}! The champion, with {pts} points! Take a bow!', 'It\'s {name}! {pts} points! Absolutely brilliant!'],
    winners: ['It\'s a tie! Congratulations {names}!', 'Joint champions! Well done {names}!'],
    goodbye: ['Thanks for playing Quiz Night! Play again?', 'What a night! Same time tomorrow?', 'You\'ve been a wonderful audience. Play again?'],
  };
  // family-friendly jokes, told between rounds now and then
  const JOKES = [
    ['Why did the scarecrow win an award?', 'Because he was outstanding in his field!'],
    ['What do you call a fish with no eyes?', 'A fsh!'],
    ['Why can\'t a bicycle stand up on its own?', 'Because it\'s two tired!'],
    ['What do you call a sleeping dinosaur?', 'A dino-snore!'],
    ['Why did the teddy bear say no to pudding?', 'Because she was stuffed!'],
    ['What has ears but cannot hear?', 'A cornfield!'],
    ['Why are ghosts bad at lying?', 'Because you can see right through them!'],
    ['What do you call a bear with no teeth?', 'A gummy bear!'],
    ['Why did the maths book look so sad?', 'Because it had too many problems!'],
    ['What do you call cheese that isn\'t yours?', 'Nacho cheese!'],
    ['Why don\'t eggs tell jokes?', 'They\'d crack each other up!'],
    ['How does the moon cut its hair?', 'Eclipse it!'],
    ['What did one wall say to the other wall?', 'I\'ll meet you at the corner!'],
    ['Why do cows wear bells?', 'Because their horns don\'t work!'],
    ['What do you call a dog magician?', 'A labracadabrador!'],
    ['Why did the cookie go to the doctor?', 'Because it felt crummy!'],
    ['What\'s orange and sounds like a parrot?', 'A carrot!'],
    ['How do you make a tissue dance?', 'Put a little boogie in it!'],
    ['What did the ocean say to the beach?', 'Nothing, it just waved!'],
    ['Why was the computer cold?', 'It left its Windows open!'],
    ['What do you call a pig that does karate?', 'A pork chop!'],
    ['Why did the golfer bring two pairs of trousers?', 'In case he got a hole in one!'],
    ['What kind of tree fits in your hand?', 'A palm tree!'],
    ['Why can\'t you give Elsa a balloon?', 'Because she\'ll let it go!'],
  ];
  const PT = I18N.pt && typeof HOST_PT !== 'undefined' ? HOST_PT : null; // host-pt.js
  const POOLS = PT ? Object.assign({}, P, PT.P) : P, FUNNY = PT ? PT.JOKES : JOKES;
  // values that are game words (a topic, a colour) or decimals are put into the game's language
  const val = (k, v) => (k === 'fav' || k === 'col' ? I18N.tr(v) : I18N.decimals(v));
  const decks = {};
  function deal(key, list) {
    let d = decks[key];
    if (!d || !d.length) { d = decks[key] = list.map((_, i) => i).sort(() => Math.random() - 0.5); }
    return list[d.pop()];
  }
  function line(key, v = {}) {
    const list = POOLS[key]; if (!list) return '';
    return deal(key, list).replace(/\{(\w+)\}/g, (m, k) => (v[k] != null ? val(k, v[k]) : ''));
  }
  function joke() { return deal('__jokes', FUNNY); }
  return { line, joke };
})();
