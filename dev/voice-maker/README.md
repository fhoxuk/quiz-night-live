# Recording the host

1. `javac -d dev/build dev/DevServer.java`, start the game (`java -cp dev/build DevServer web 8111`), then
   `node dev/voice-maker/collect.mjs http://localhost:8111 dev/voice-maker`. This lists every line the host can say in
   `lines-en.json` and `lines-pt.json`. Lines under "must be listed by hand" need an entry in `collect.js`, unless they end in an optional sentence.
   First names are in `names.txt`.
2. Push this folder to the branch `record-voice`. GitHub's free machines record (`record.py`), listen back with speech
   recognition and repeat bad takes. `job.json` says how many machines per language and the options:
   `--sample 9` makes a small trial, `--only redo-LANG.txt` records only the keys in `redo-en.txt` and `redo-pt.txt` (one per line); add
   `--ear large-v3-turbo --tries 14 --seed 900007` for difficult short words.
3. Download the results (`gh run download <run> -D takes/<name>`), pack them with
   `node dev/voice-maker/pack.mjs <folder with all clips-* folders> <output folder> <earlier voice.zip, unpacked>`, zip the output as `voice.zip`
   (with `en/` and `pt/` at the top) and upload it: `gh release upload voice voice.zip --clobber`.
4. Run the "Publish game files" workflow. Screens notice the change by the packs' names and fetch only what changed.

`saytext.py` writes numbers, years and abbreviations out as words. `leave-out.txt` holds ids of recordings not to use.
