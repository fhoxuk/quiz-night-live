# 📺 Quiz Night Live: family quiz show for Google TV

A TV game show for 1-6 players. The **Google TV app** is the host screen and the brain of the game, and everyone uses their **own phone or tablet as a buzzer**. iPhone, iPad and Android all work in the normal browser, with nothing to install.

## Languages

The game speaks English and Portuguese (Portugal). Change it on the TV screen in **Settings → Language**; the phones follow by themselves. Portuguese has its own questions (`web/shared/questions-pt.js`), host lines (`web/tv/host-pt.js`) and screen text (`web/shared/pt-text.js`, one `English => Português` per line). Text missing from that list stays in English. The Portuguese host uses the device's own pt-PT voice: Duarte or Raquel (natural, needs internet) in Edge, Google's HD voices on the TV (app 1.2 or newer).

## Which TVs it works on

`QuizNightLive.apk` (version 1.0, about 1 MB) works on any Android TV, Google TV or Fire TV running **Android 5.0 or newer**, on any processor, over Wi-Fi or Ethernet. It also runs on Android tablets. For the best results keep **Android System WebView** up to date (it updates through the Play Store), and for the host voice the TV needs a text-to-speech engine (Google TTS is built into Android TV and Google TV).

## Install on your Google TV

1. **On the TV:** Settings → System → About → click **Android TV OS build** 7 times. This turns on Developer options.
2. Settings → System → Developer options → turn on **USB debugging** (and **Network debugging**, if your TV shows it).
3. Copy `QuizNightLive.apk` onto the TV using **one** of these:
   - **Send Files to TV** app (free on the Play Store): install it on both your phone and the TV, copy the APK to your phone, and send it. Then open it on the TV with a file manager (for example "File Commander").
   - **Downloader** app (on the TV): put the APK somewhere your TV can download it from.
   - **adb** from this PC (the Android SDK is already installed here):
     ```
     %LOCALAPPDATA%\Android\Sdk\platform-tools\adb connect <TV-IP>:5555
     %LOCALAPPDATA%\Android\Sdk\platform-tools\adb install -r QuizNightLive.apk
     ```
4. When Android asks, allow installing from this source.
5. **Quiz Night Live** now appears in your TV's apps row.

## Playing

1. Open **Quiz Night Live** on the TV and press **OK**.
2. Each player scans the **QR code** with their phone camera, or types the address shown on screen (for example `192.168.1.50:8080`) into their browser. **Phones must be on the same Wi-Fi as the TV.**
3. Each player enters a name, takes a 📸 selfie (it appears on the TV) or picks an emoji avatar, a colour and an age group (in Mixed Family mode).
4. The first player to join is the **Captain 👑** and can start the game from their phone. You can also press **Start Game** on the TV.

**TV remote:** arrows + OK to navigate. **Back** during a game opens the pause menu (resume, skip round, music/voice on/off, end game).

## Rounds

| Round | How it works |
|---|---|
| 🔥 Warm-Up | Everyone answers on their phone; faster correct answers score more |
| 🔔 Buzzer Battle | First to buzz answers: +200 if right, −100 if wrong, and the others can steal |
| 👀 Quick Count | A grid of emojis flashes up; count them before they disappear |
| 🎯 Closest Wins | Type a number; closest wins 300, an exact answer earns a bonus |
| 💺 The Hot Seat | One player at a time climbs a points ladder. Walk away with your points or risk it all for the next rung (no lifelines; `HOTSEAT_LIFELINES` in `tv.js` brings them back) |
| 🎵 Name That Tune | The TV plays a classic melody; guess which one |
| 🤔 Emoji Riddles | Films, stories, sayings and places told in emojis |
| 📋 Order Up! | Tap 4 items into the right order |
| ⚡ Quick Draw | Reflex test: tap when your phone turns green; tap early and you lose points |
| 🌩️ Lightning Round | Rapid true/false with streak bonuses |
| 🏆 Final Showdown | Bet your points on one last question |

🏁 **Category Dash** (a question round in every game): the player in last place picks one of four topics, then everyone races through quick-fire questions; runners move along lanes on the TV, the fastest right answer gets a turbo boost and the winner gets 150 bonus points.

🎵 During question rounds a rotating set of calm tunes plays (a different one each round). The lobby always opens with **Welcome**, a warm vibraphone-and-electric-piano tune, then rotates through three more game-show tunes.

**Mini-games**: usually two after each question round (5 in a Quick game, 9 in Standard, 14 in Marathon), picked at random so every game is different (ones you didn't play last time come first). Logo Lab is in every game:

| Mini-game | How it works |
|---|---|
| 🙋 Simon Says | Tap the colour on your phone, but only if Simon says so! Fastest scores most; getting caught loses points |
| 🔍 Spot the Difference | Two pictures on the TV; tap the differences on your phone. Finding them all first wins a bonus |
| 🧐 Odd One Out | Quickest to tap the picture that doesn't belong wins |
| 👆 Tap Frenzy | Tap your phone as fast as you can; the TV shows a live race |
| 💣 Hot Potato | Pass the bomb on your phone before it explodes! Holding it at the bang costs 150 |
| ⏱️ Stop the Clock | Stop at exactly the target time; the clock vanishes, so count in your head |
| 🔎 What's That? | A picture zooms out slowly; guess it early for more points |
| 🏷️ Logo Lab | Guess the brand from its real logo (name hidden); a hint and the first letter appear as time runs out. Logos: Simple Icons (CC0), in web/img/logos |
| 🎨 Colour Clash | A colour word in a different ink: tap the INK colour, fastest wins (sometimes the rule flips!) |
| 🎈 Balloon Pump | Pump for 10 points a go, BANK before your balloon pops at its secret size |
| 🔤 Hangman | A secret word, a shared gallows. Everyone taps letters on their phone: right letters score 20 each (+100 for finishing the word), wrong ones cost 20 and build the gallows. Save him and everyone gets a bonus for each life left. Words by topic in `web/shared/hangman-words.js` (shorter for little ones, longer for adults) |
| 🟢 Simon Sequence | The classic light-and-tone memory game: four pads light up on the TV, everybody repeats the sequence on their phone. One more colour each round, and faster. Two hearts each; the last one standing is the memory champion |
| 🏁 Grand Prix | Steer your own car with two arrows on the phone: dodge traffic, barriers and oil, collect coins, hit the turbo strips. Everyone drives the same track, first across the line wins |
| 🏎️ Turbo Race | Every player's car races down its own lane. A marker sweeps across a gauge on your phone: tap BOOST while it is in the green. Perfect timing is a big burst of speed, a mistimed tap stalls the engine. Timing, not tap speed |
| 🧠 Memory Line-up | Remember the pictures in order, then rebuild the order on your phone |
| 🃏 Higher or Lower | Will the next card be higher or lower? Streaks earn bonuses |
| ⚡ Quick Draw, 👀 Quick Count | Reflexes and counting, as before |

🎡 **Spin the Wheel**: after each pair of mini-games, the player in last place hits the big SPIN button on their phone. Prizes: +100, +250, 💎 Jackpot +500, 🔥 Double points next round, 🛡️ Shield, ❄️ Freeze a rival, 🦹 Steal 150 from the leader, 🔄 Swap scores with the player above, 🎉 Party (everyone +50), 👿 Punish (pick someone to lose 200), 🤝 Donate (give 150 to someone), −100, −250 and 💀 BANKRUPT.

## Settings (⚙ on the TV)

Age group (Little Ones 5-8 / Kids 9-12 / Teens 13-17 / Adults / **Mixed Family**, where each player gets questions for their own age), max players, game length (Quick ~20 min / Standard ~35 min / Marathon ~55 min), game speed (Slow / Medium / Fast: Fast gives less time, shorter pauses and doesn't read the answers aloud), wheel on/off, host voice on/off, reading answers aloud, host voice choice, music and effects volume, question categories (including Games & Technology and Random & Crazy), and resetting the question history. When joining, each player picks 3 favourite topics and gets a random 4th "lucky dip" topic every game; questions take turns following everyone's topics. The game remembers which questions you've already seen, so repeats are avoided.

## About

Quiz Night v1.0, created by **Diogo Spinola**, [www.diogospinola.com](https://www.diogospinola.com). See ⚙ Settings → ℹ About on the TV.

## Customising

- **Add questions:** edit `web/shared/questions.js` or `web/shared/questions-more.js`. The format is explained at the top of questions.js, one question per line. The bank has about 460 multiple-choice, 105 true/false, 59 number, 40 ordering and 79 emoji questions, plus 32 tunes.
- **Use real music or sound effects:** put MP3s in `web/audio/` and list them in `web/audio/custom.json`, for example
  `{"music": {"lobby": "lobby.mp3", "think": "think.mp3"}, "sfx": {"correct": "ding.mp3"}}`.
  Music tracks: `lobby, think, tension, wheel, lightning, final, victory, menu`. Sound effects: `correct, wrong, buzz, reveal, fanfare, applause, drumroll, ...` (see `audio.js`).
  Several files for one name take turns: `"lobby": ["a.mp3", "b.mp3"]`.
- **Music credits:** the lobby plays shortened versions of "Lobby Time", "Funkorama", "C-Funk" and "The Show Must Be Go" by Kevin MacLeod (incompetech.com), licensed under [Creative Commons: By Attribution 4.0](https://creativecommons.org/licenses/by/4.0/). The credit on the About page has to stay. All other music and sound is synthesized live.
- **Host voice:** one voice at a time: the online voice when its server is on, otherwise the device's own. (The recorded clips below are switched off, `USE_CLIPS` in `web/tv/voice.js`: they needed a second voice for names.) The recorded host is "George", a natural neural voice (Kokoro, Apache 2.0) recorded ahead of time into small clips in `web/voice/` (about 5,000 of them: every host line, rule, question and answer, the numbers 0-999 and about 300 common first names). The game stitches clips together and uses the TV's own text-to-speech only for words it has no clip for (an unusual name, for example). To re-record after adding questions, lines or your family's names (`NAMES` in `dev/voice-studio/harvest.js`): run `javac -d dev/build dev/VoiceStudio.java && java -cp dev/build VoiceStudio .`, open `http://localhost:8095/?auto` in Edge or Chrome (it needs a graphics card, WebGPU), and wait: only missing clips are made. Opening `http://localhost:8095/` instead plays samples of every available voice. Commit and push `web/voice/` and the TV picks the clips up by itself.

## Rebuilding the APK

```
build-apk.cmd
```
This produces `QuizNightLive.apk` in this folder (it needs JDK 17 and the Android SDK, both already installed on this PC).

`build-pc-zip.cmd` makes `QuizNightPC.zip`, the Windows download with Java inside. Both files go on the GitHub release; www.diogospinola.com/quiznight links to the newest one.

**Counting games:** `countGame()` in `web/tv/tv.js` fetches a tiny file from the `counters` pre-release when a game starts or finishes, and GitHub counts the downloads. Nothing about the players is sent. The totals are at www.diogospinola.com/quiznight/stats. Do not delete that release or replace its files: the counts would start again from zero.

## 🎙️ The host's natural voice

The host's lines, players' names included, are read by a Microsoft neural voice (Duarte in European Portuguese, Ryan in British English). The game asks `https://quiznight.diogospinola.com/voice` (`/voice` in `server/RelayServer.java`) for each line, and keeps it on the device so that it plays at once next time, even offline. If a line doesn't arrive within 1.6 seconds, the backup takes over: George's recorded clips in English, or the device's own voice. **Settings → Natural online voice** turns it off.


A standard game is about 9,300 characters (about 16,000 as Microsoft bills it, measured in both languages), so the free 500,000 a month is about 30 games. A line that comes too late is shown but not spoken; after three in a row, or when the month is used up, the device's own voice reads everything.
The server needs these environment variables. Without a key, `/voice` answers 503 and the game uses the backup.

| Variable | Meaning |
|---|---|
| `AZURE_SPEECH_KEY` | Key of an Azure AI Speech resource. Never put it in the repo or the app |
| `AZURE_SPEECH_REGION` | Its region, `westeurope` if not set |
| `VOICE_PT`, `VOICE_EN` | Other voices, e.g. `pt-PT-RaquelNeural`, or `name\|style` for a voice with speaking styles |
| `VOICE_MONTHLY_CHARS` | Stops after this many characters a month (450000), counted since the server last started |

Each visitor can ask for 30 new lines a minute. Lines are never logged, because they can hold children's first names. `/app` leads to the newest APK on the GitHub releases page.

## Testing on a PC without the TV

```
run-dev.cmd
```
Then open `http://localhost:8080/tv/` in a browser as the "TV". Phones on the same Wi-Fi join at `http://<this-PC's-IP>:8080` (allow Java through Windows Firewall when prompted). To fake several phones in one browser, open `http://localhost:8080/?dev=1`, `?dev=2`, and so on.

## 🌐 Web version: play in any browser (Local or Online)

The same game also runs on a website, without the TV app. Any browser can be the "TV": a laptop, a smart TV's browser, or a laptop plugged into the TV. Open `https://<your-site>/tv/` and the screen gets a 4-letter **room code** plus a QR code for `https://<your-site>/?room=CODE`. The lobby has a **🏠 Local / 🌍 Online** button:

- **🏠 Local**: everyone is in the same room looking at one screen. It plays exactly like the TV app, and phones scan the QR code or type the code. Once the site is hosted online, phones don't need to be on the same Wi-Fi.
- **🌍 Online**: friends play from different homes. Every player's phone or laptop shows a **live copy of the TV screen** (questions, scores, animations) with the buzzer underneath (side by side on a laptop or a landscape phone), and the music, sound effects and host voice play there too (🔊 mutes them, ⛶ makes the TV bigger). There's an **🎤 open mic**: tap it to join the voice chat and hear everyone (the browser asks for the microphone once), then tap again to mute or unmute. The TV shows 🎧 next to everyone in voice and lights up whoever is talking. Phones connect to each other directly using free public STUN servers. On some mobile-data and work networks a direct connection isn't possible, so those players need a TURN relay server (Cloudflare or metered.ca offer them); one can be added to the ICE list in `web/play/online.js`.
  - **🎮 The host plays too**: the screen that created the room gets its own buzzer docked beside the show (at the bottom on an upright tablet), with the open mic. **Hide ✕** tucks it away and **🎮 My buzzer** brings it back. It doesn't repeat the TV picture or sound, since that screen already has them.
  - **📤 Share link** (in the lobby and the pause menu, in Local too) opens the device's share sheet (WhatsApp, Messages, email…) or copies the invite link. Players can also share it from the 📤 button on their TV picture.
  - While someone is in voice chat, their device and the host's screen play no music and quieter sound effects.

On the web the TV page has a **☰ Menu** button (top corner): in a game it pauses, with **⏹ End game** to stop and go back to the lobby; in the lobby it offers **📤 Share invite link** and **🏠 Leave room & go home**, which closes the room and tells the players.
  - **🔒 Private / 🔓 Public**: a public room appears in the **"Open public games"** list that anyone sees when they open the site without a code, so strangers can join. Rooms leave the list once the game starts or is full.

It works on phones (upright or sideways), iPads and tablets, and laptops/PCs in Chrome, Safari, Edge and Firefox. The buzzer page lays itself out for each screen (side by side with the TV picture on wide screens), and the TV page scales the show to any screen, has a ⛶ full-screen button (not on iPhone, which doesn't allow it), and asks phones held upright to turn sideways.

The site's home page shows the big logo and two choices, **🏠 Local** and **🌍 Online**. Each one then offers **📺 Host a game** (Online: **Create a room**), which turns that screen into the TV, or **📱 Join a game** (Online: **Join a room**), which asks for the code. Online also lists the open public games. Invite links and QR codes skip the home page and join straight away. The host voice uses the browser's own speech voices (in Chrome on Windows: Microsoft George/Hazel/Susan, or the Google voices).

**Try it on this PC:**
```
run-web.cmd
```
Then open `http://localhost:8090/tv/` as the TV. Phones on your Wi-Fi join at `http://<this-PC's-IP>:8090` (they'll be asked for the code). For several test players in one browser, add `&dev=1`, `&dev=2`… to the join link. Everything is in `server/RelayServer.java`, a single dependency-free Java 17 file that serves `web/` and relays messages within each room. A room stays open for 10 minutes after its TV screen disconnects, so reloading the TV page keeps the same code and players.

**Where it's hosted.** The code lives on GitHub (`fhoxuk/quiz-night-live`), and a push to `main` updates two places:

- **GitHub Pages** (free, always on): `.github/workflows/pages.yml` publishes `web/` together with `update/manifest.json`, which lists every file's SHA-256. This is where **the TV app gets its updates** (see below).
- **Render** (free plan, no card): `render.yaml` runs the relay from the `Dockerfile` for **online play** and the browser version. The free plan sleeps after about 15 minutes without visitors, so the first person to open it waits about a minute while it wakes. To set it up once: create a free account at render.com, choose **New → Blueprint**, and pick this repo. Render then redeploys on every push.

The relay reads the port from the `PORT` environment variable, has a health check at `/healthz`, lists public rooms at `/rooms.json`, and serves the update manifest at `/update/manifest.json`. Rooms only live in memory: a restart ends running games, but TV screens reconnect and get their codes back. (Fly.io also works with the same Dockerfile, but it now needs a payment card.)

The Android TV app doesn't use the relay: it never loads the online code (`web/tv/online.js` is skipped inside the app), and its own LAN server ignores room codes.

## Updates without reinstalling (TV app 1.1 and later)

The TV app checks `https://fhoxuk.github.io/quiz-night-live/update/manifest.json` when it starts and every 6 hours. It downloads only the files that differ from those inside the APK and checks each one against its SHA-256 (`WebUpdater.java`). It switches to the new files only at a quiet moment: the start screen, or a lobby with no phones connected. Otherwise the switch waits for the next launch, so a game is never interrupted. If the new version doesn't report that it started within 30 seconds, the app goes back to the previous files and never tries that version again. The files inside the APK are always the last fallback. **Settings → About** shows which game files are running.

So: change the game, push to `main`, and the TV picks it up by itself. An APK reinstall is only needed when the Android (Java) side changes. In that case, raise `versionCode` in `android/app/build.gradle` and `minApp` in `web/update-rules.json` together, so older TV apps don't take files that need the newer app.

## Look and feel

The design is **"Studio Marquee"**: a dark plum TV studio lit by marquee bulbs, in two typefaces (Bricolage Grotesque and Figtree), with A–D answer colours that match between the TV and the phones. `DESIGN.md` describes the colours, type, icons and rules; the styles live in `web/tv/marquee.css` and `web/play/marquee.css`.

## How it works

```
android/   Java app: WebView full-screen + tiny HTTP/WebSocket server on port 8080 + Android text-to-speech bridge
web/tv/    TV screen: game engine (tv.js), studio styling, synthesized music/SFX (audio.js), voice, QR code
web/play/  Phone buzzer page served to players
web/shared/questions.js   Question bank
dev/       PC test server (runs the same Java server code)
server/    Web relay with rooms for the browser version (RelayServer.java) + Dockerfile at the top level
web/tv/online.js, mirror.*   Online mode: mirrors the TV screen to players, sound/voice relay, open mic (voice chat), public rooms
web/play/online.js           Phone side of Online mode
```
