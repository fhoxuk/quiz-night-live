// The host's script. He says little: names, results and what to do, in a few words, and leaves the show to the game.
// Every moment has a pool of short lines; Host.line() deals them out like a shuffled deck, so the same line never comes
// round twice in a row. Tokens like {name} are filled in from the values given.
const Host = (() => {
  const P = {
    join: ['Welcome, {name}!', 'Hello, {name}!', 'Hi, {name}!', '{name} is in!', 'Good to see you, {name}!'],
    // the only line before the first round
    start: ['Good luck, {names}!', 'Let\'s play!', 'Here we go, {names}!', 'Off we go!', 'Have fun, {names}!', 'It\'s quiz time!', 'May the best brain win!'],
    sample: ['Correct! Well done!', 'Here is your next question.', 'Spot on! 200 points!', 'Good luck, everyone!', 'And the winner is…'],   // heard when choosing a voice
    // ---------------------------------------------------------------- answers
    correctSolo: ['Correct, {name}!', 'Yes, {name}!', 'Spot on, {name}!', 'Well done, {name}!', 'Brilliant, {name}!', 'Nailed it, {name}!'],
    correctSome: ['Well done, {names}!', 'Points for {names}!', 'Nicely done, {names}!', '{names} knew it!'],
    fastest: ['{name} was fastest!', 'Speedy {name}!', 'Quick work, {name}!'],
    everyone: ['Everyone got it!', 'Full marks!', 'All correct!', 'Well done, everyone!'],
    nobody: ['Nobody got it!', 'Ooh, tricky!', 'That was a hard one!', 'Not this time!'],
    // ---------------------------------------------------------------- scoreboard
    leaderSolo: ['{pts} points, {name}!', '{name}, you have {pts} points!'],
    leader: ['{name} leads with {pts} points!', '{name} is in front with {pts}!'],
    newLeader: ['{name} takes the lead!', 'New leader: {name}!', '{name} overtakes {old}!'],
    tie: ['{names} are level on {pts}!', 'It\'s a tie at the top!'],
    close: ['Only {gap} points in it!', '{second} is just {gap} points behind {name}!'],
    bigLead: ['{name} is way out in front!', 'Can anyone catch {name}?'],
    // ---------------------------------------------------------------- mini-games
    simonGotcha: ['Simon didn\'t say! Gotcha, {names}!', 'Caught you, {names}!'],
    simonNobody: ['Simon didn\'t say! Well done!', 'Nobody was fooled!'],
    simonMissed: ['It was {col}!', 'Too slow! It was {col}.'],
    oddFirst: ['{name} spotted it first!', 'Sharp eyes, {name}!'],
    spotFirst: ['{name} found them all first!', 'Eagle eyes, {name}!'],
    reflexFast: ['{name} was fastest!', '{name} wins it, in {secs} seconds!'],
    mashIntro: ['Thumbs ready!', 'Get ready to tap!'],
    mashAgain: ['Once more!', 'Again, even faster!'],
    mashWin: ['{name} wins with {n} taps!', '{n} taps! Well done, {name}!'],
    potatoIntro: ['Here comes the bomb!', 'Watch out for the bomb!'],
    potatoAgain: ['Another bomb!', 'Here comes one more!'],
    boom: ['Boom! Bad luck, {name}!', 'Bang! {name} had the bomb!'],
    clockIntro: ['Stop it at {t} seconds!', 'Your target is {t} seconds!'],
    clockWin: ['{name} was closest!', '{name} wins, {off} seconds out!'],
    clockPerfect: ['Perfect timing, {name}!', 'Spot on, {name}!'],
    memoryWin: ['{name} remembered them all!', 'What a memory, {name}!'],
    streak: ['{n} in a row for {name}!'],
    tfTrue: ['True!', 'That\'s true!', 'It\'s true!'],
    tfFalse: ['False!', 'That\'s false!', 'Not true!'],
    finalWin: ['{name} wins {pts}!', '{name} bet {pts}, and wins!'],
    finalWinZero: ['{name} is right, but bet nothing!'],
    finalLose: ['{name} loses {pts}!', '{name} bet {pts}, and loses!'],
    finalLoseZero: ['{name} is wrong, but bet nothing!'],
    // ---------------------------------------------------------------- wheel + ending
    wheelSpinner: ['{name}, spin the wheel!', 'Your spin, {name}!', 'Spin it, {name}!'],
    finaleIntro: ['And the winner is…'],
    winner: ['{name}, with {pts} points! Congratulations!', '{name}! Well done!', 'It\'s {name}! Congratulations!'],
    winners: ['It\'s a tie! Congratulations, {names}!', 'Joint winners! Well done, {names}!'],
  };
  const PT = I18N.pt && typeof HOST_PT !== 'undefined' ? HOST_PT : null; // host-pt.js
  const POOLS = PT ? Object.assign({}, P, PT.P) : P;
  // values that are game words (a colour) or decimals are put into the game's language
  const val = (k, v) => (k === 'col' ? I18N.tr(v) : I18N.decimals(v));
  const decks = {};
  function deal(key, list) {
    let d = decks[key];
    if (!d || !d.length) {
      d = list.map((_, i) => i).sort(() => Math.random() - 0.5);
      // a new deck never opens with the line heard last, not even after the app was closed
      let last = decks[key + '!']; if (last == null) try { last = +(localStorage.getItem('qnl_line_' + key) || -1); } catch (e) { }
      if (d.length > 1 && d[d.length - 1] === last) d.unshift(d.pop());
      decks[key] = d;
    }
    const i = decks[key + '!'] = d.pop();
    if (key === 'start') try { localStorage.setItem('qnl_line_' + key, i); } catch (e) { }
    return list[i];
  }
  function line(key, v = {}) {
    const list = POOLS[key]; if (!list) return '';
    return deal(key, list).replace(/\{(\w+)\}/g, (m, k) => (v[k] != null ? val(k, v[k]) : ''));
  }
  return { line };
})();
