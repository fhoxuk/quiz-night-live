// The host's script. Every moment has a pool of lines; Host.line() deals them out like a shuffled deck,
// so the same joke never comes round twice in a row. Tokens like {name} are filled in from the values given.
// Every line is read from recordings, one whole sentence at a time. So a name ({name}, {names}) or an answer ({ans}) must
// always be a sentence of its own, "{name}! Well done!", and never sit inside another sentence. Scores are only shown.
const Host = (() => {
  const P = {
    // ---------------------------------------------------------------- joining + intro
    join: ['{name}! Welcome!', '{name}! Say hello, everybody!', '{name}! Another player joins the game!', '{name}! Great to have you!',
      '{name}! Ooh, look who\'s here!', '{name}! Give them a big cheer!', '{name}! Now it\'s a party!', '{name}! A big studio welcome!',
      '{name}! The crowd goes wild!', 'Look who it is! {name}!'],
    joinPhoto: ['{name}! Looking good!', '{name}! What a face! Welcome!', '{name}! Hello! Lovely selfie!', '{name}! Ready for your close-up!',
      '{name}! The camera loves you! Welcome!', '{name}! Now that is a winning smile. Welcome!'],
    joinYoung: ['{name}! Welcome! Our little superstar!', '{name}! Watch out, grown-ups!', '{name}! The grown-ups had better be careful!'],
    joinGrown: ['{name}! Welcome! No pressure, but the kids are watching.', '{name}! Time to show the youngsters how it\'s done.'],
    welcome: ['Good evening, and welcome to Quiz Night!', 'Hello, hello, and welcome to Quiz Night!', 'Welcome, everybody, to Quiz Night, the family quiz show!',
      'Lights, camera, quiz! Welcome to Quiz Night!', 'It\'s showtime! Welcome to Quiz Night!', 'Settle down, settle down! Welcome to Quiz Night!',
      'Good evening, quiz fans! Are you ready? I said, ARE YOU READY?', 'From the comfort of your very own sofa, it\'s Quiz Night!'],
    introPlayers: ['Let\'s meet tonight\'s players! {names}!', 'Here are our brave contestants! {names}!', 'Who is battling for glory tonight? {names}!',
      'Say hello to tonight\'s players! {names}!', 'Who will be crowned champion? {names}?'],
    introSolo: ['{name}! Tonight you take on the quiz, solo!', 'One player, one quiz. {name}! It\'s you against me!', '{name}! It\'s just you tonight. No pressure!'],
    letsGo: ['Grab your phones, they\'re your buzzers. Let\'s play!', 'Phones at the ready. Let\'s get this show started!', 'Get those fingers ready. Let\'s play!',
      'Rules are simple: have fun, and no peeking at each other\'s phones! Let\'s go!', 'May the best brain win. Let\'s play!', 'Seat belts on. Here we go!'],
    // ---------------------------------------------------------------- rounds
    roundHype: ['Right then!', 'On to the next one!', 'Here we go!', 'Brains switched on?', 'Hold on to your hats!', 'Things are heating up!',
      'You\'re all doing brilliantly. Mostly.', 'Let\'s keep this party going!', 'Okay, quiz fans!', 'No time to waste!'],
    miniHype: ['Time for a mini-game!', 'Let\'s shake things up with a mini-game!', 'Put your thinking caps down. It\'s mini-game time!',
      'Stretch those fingers. Mini-game coming up!', 'A little break from the questions. Mini-game!', 'Everybody loves a mini-game!'],
    favQ: ['{name}! This one\'s for you!', '{name}! It\'s one of your topics. Let\'s see if you know your stuff!',
      '{name}! Eyes on the screen! You picked this topic!', '{name}! You love this topic, so here\'s one for you!', '{name}! Here\'s one you should know!'],
    // ---------------------------------------------------------------- answers
    answerIs: ['The answer is…', 'Let\'s see the answer…', 'Here\'s the answer…', 'And the right answer is…', 'Drumroll please…', 'Is it the one you picked? It\'s…',
      'Moment of truth…', 'Fingers crossed…'],
    timeUp: ['Time\'s up!', 'And that\'s time!', 'Pencils down!', 'Phones down, please!', 'Too late now!', 'Tick tock, that\'s the lot!'],
    correctSolo: ['{name}! Correct! Well done!', '{name}! Yes! You got it!', '{name}! Spot on!', '{name}! You genius!', '{name}! Nailed it!', '{name}! Brilliant!',
      '{name}! Get in! Well done!', '{name}! Big brain moment!'],
    correctSome: ['{names}! Well done!', '{names}! Points for you!', '{names}! Nicely done!', '{names}! Top marks!', '{names}! You knew it!', '{names}! Hooray!'],
    fastest: ['{name}! You were the fastest!', '{name}! Quickest on the draw!', '{name}! Speedy! You win the bonus!', '{name}! Lightning fingers!',
      '{name}! Off like a rocket!'],
    everyone: ['Everyone got it right!', 'A clean sweep! Well done, everyone!', 'Everybody knew that one!', 'Too easy! Everyone gets points!', 'Full marks all round!',
      'You\'re all geniuses! Or it was very easy.'],
    nobody: ['Nobody got that one!', 'Ooh, that one stumped everybody!', 'Tricky! Nobody got it.', 'Not a single one! I\'ll pretend I knew it too.', 'Zero! Zilch! Nada!',
      'Hmm, I think the question was too hard. Or you were all daydreaming!'],
    // ---------------------------------------------------------------- buzzer
    buzzWho: ['{name}?', '{name}! Go on!', '{name}? Yes?', '{name}! You buzzed first!', '{name}! Over to you!'],
    buzzRight: ['{name}! Correct! {ans}.', '{name}! Yes! {ans}.', '{name}! You nailed it! {ans}.', '{name}! Right answer! {ans}.'],
    buzzWrong: ['{name}! Ooh, wrong!', '{name}! Not this time!', '{name}! Oh no! That\'s not it.', 'Uh oh! {name}! Wrong answer!', '{name}! Bad luck!'],
    buzzSlow: ['{name}! Out of time!', '{name}! You buzzed but then froze!', '{name}! Too slow!'],
    steal: ['Anyone else? Buzz in to steal!', 'Who wants to steal it?', 'It\'s up for grabs! Buzz in!', 'Steal it! Quick!'],
    // ---------------------------------------------------------------- scoreboard
    leaderSolo: ['{name}! You\'re doing great!', '{name}! Looking good! Your score is going up!', '{name}! Keep it up!'],
    leader: ['{name}! You\'re in the lead!', '{name}! You\'re at the top of the scoreboard!', '{name}! You lead the way!', '{name}! Top of the pile!',
      '{name}! You\'re on fire!'],
    newLeader: ['We have a new leader! {name}!', 'All change at the top! {name}!', 'Watch out, everybody! We have a new leader! {name}!',
      'Plot twist! There\'s a new name in first place! {name}!'],
    tie: ['It\'s neck and neck! {names}!', 'Wow, a tie at the top! {names}!', 'We can\'t separate them! {names}!'],
    close: ['{name}! You\'re in front, but only just! This is close!', '{second}! You\'re just behind the leader. Nail-biting stuff!',
      'It\'s tight at the top! {name}! Don\'t look back now!'],
    bigLead: ['{name}! You\'re running away with it! Can anyone catch up?', '{name}! What a lead! Somebody stop this player!',
      '{name}! You\'re miles ahead. Everyone else, time to wake up!'],
    cheerLast: ['{name}! Don\'t worry, there\'s plenty of game left!', '{name}! Come on! The comeback starts now!', '{name}! Keep going! The wheel might help you out!',
      '{name}! It\'s not over till it\'s over!'],
    // ---------------------------------------------------------------- mini-games
    simonGo: ['Simon says, fingers ready!', 'Listen carefully…', 'Only when Simon says!', 'Don\'t get caught out!'],
    simonGotcha: ['Simon didn\'t say! {names}! Gotcha!', 'Ha! {names}! Simon didn\'t say!', '{names}! Caught you! Simon never said!', '{names}! Oh dear. Simon didn\'t say!'],
    simonNobody: ['Simon didn\'t say! Nobody fell for it. Well done!', 'Nice try, Simon! Nobody was fooled.', 'You\'re all too clever for Simon!'],
    oddFirst: ['{name}! You spotted it first!', '{name}! Eagle eyes!', '{name}! You found it in a flash!', '{name}! Sharp eyes!'],
    spotFirst: ['{name}! You found them all first!', '{name}! Detective of the night! Case closed!', '{name}! Eyes like a hawk!'],
    reflexFast: ['{name}! You were the fastest!', '{name}! Quickest fingers in the house!', '{name}! You win it! What a reaction!'],
    mashIntro: ['Fingers on buttons! When I say go, tap like crazy!', 'Warm up those thumbs! Tap as fast as you can when I say go!', 'This is a test of pure finger power! Ready?'],
    mashAgain: ['Again! Even faster this time!', 'Round two! Shake out those fingers!', 'One more go! Tap tap tap!'],
    mashWin: ['{name}! You win it! Those fingers are on fire!', '{name}! Wow! Is that even legal?', '{name}! You are the tapping champion!',
      '{name}! Have you been practising?'],
    potatoIntro: ['Here comes the bomb! If it lands on your phone, pass it on, quick!', 'Careful now… one hot potato, about to go bang! Pass it fast!',
      'Tick tock! Don\'t be the one holding the bomb when it goes off!'],
    potatoAgain: ['Here we go again! New bomb, new fuse!', 'One more bomb! Who\'s going to get it this time?', 'Fresh bomb coming through!'],
    boom: ['BOOM! Who was holding the bomb? {name}!', '{name}! KABOOM! Sorry!', 'BANG! {name}! Blown to bits! Everybody else, phew!', 'BOOM! {name}! Up in smoke!',
      '{name}! Oh no! You should have passed it quicker!'],
    clockIntro: ['Stop the clock at exactly {t} seconds! The clock vanishes, so count in your head!', 'Your target is {t} seconds. The clock will disappear, so count carefully!',
      'Count to {t} in your head, then hit stop! Ready?'],
    clockWin: ['{name}! You were the closest!', '{name}! Great timing!', '{name}! You have a clock in your head!'],
    clockPerfect: ['PERFECT! {name}! Bang on time!', 'Unbelievable! {name}! You\'re a human stopwatch!', '{name}! Spot on! Perfect timing!'],
    memoryWin: ['{name}! You remembered them all, fastest! What a memory!', '{name}! Memory master!', '{name}! You have a brain like an elephant!',
      '{name}! Total recall!'],
    streak: ['{name}! You\'re on a streak!', '{name}! Another one in a row! Can you keep it going?', '{name}! You\'re unstoppable!'],
    simonMissed: ['It was {col}! Nobody got it!', '{col}! Come on, Simon was clear!', 'Too slow! The answer was {col}.', 'Hello? It was {col}! Wakey wakey!'],
    tfTrue: ['True!', 'That\'s true!', 'Believe it or not, true!', 'Yep, true!', 'It\'s true!', 'Totally true!'],
    tfFalse: ['False!', 'That\'s false!', 'Nope, false!', 'Not true!', 'Fake news! False!', 'Absolutely false!'],
    finalWin: ['{name}! You bet big and got it right!', '{name}! You WIN the bet!', '{name}! So brave, and it pays off!', '{name}! Ka-ching! You win your bet!'],
    finalWinZero: ['{name}! You got it right, but bet nothing!', '{name}! You knew it, but played it safe. Zero bet!',
      '{name}! Right answer! Shame about that zero bet!'],
    finalLose: ['{name}! You lose your bet!', '{name}! Oh no! There go your points!', '{name}! Ouch! That one hurt!', '{name}! You gambled, and the house wins!'],
    finalLoseZero: ['{name}! You got it wrong, but bet nothing. Phew!', '{name}! Wrong, but you bet nothing. Clever!',
      '{name}! Not right, but your points are safe!'],
    // ---------------------------------------------------------------- wheel + ending
    wheelSpinner: ['{name}! You\'re at the bottom of the scoreboard, so you get to spin the wheel!', 'Time to spin the wheel! {name}! It\'s your turn.',
      '{name}! Let\'s see if the wheel can help you out! Spin it!', 'Round and round it goes! {name}! Give it a big spin!',
      '{name}! Feeling lucky? Spin that wheel!', 'Wheel time! {name}! Hit that big button and let\'s see what happens!'],
    finaleIntro: ['And the winner of Quiz Night is…', 'The moment you\'ve all been waiting for. Tonight\'s champion is…', 'Let\'s find out who wins Quiz Night! It\'s…'],
    winner: ['{name}! Congratulations! What a game!', '{name}! The champion! Take a bow!', '{name}! Absolutely brilliant!'],
    winners: ['It\'s a tie! {names}! Congratulations!', 'Joint champions! {names}! Well done!'],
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
  const all = () => [...Object.values(POOLS).flat(), ...FUNNY.flat()];   // for the recorder (dev/voice-maker)
  return { line, joke, all };
})();
