# Steven Callahan picture/sound timeline. DUR is the measured voice.wav
# duration (62.150 s); every beat anchored to words.json / sentences.json.
import json
import os
import wave

FPS = 30
_HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(_HERE)
VOICE = os.path.join(ROOT, "voice", "voice.wav")


def _voice_dur():
    with wave.open(VOICE, "rb") as w:
        return w.getnframes() / w.getframerate()


DUR = _voice_dur()                       # 65.735 s (measured)
TOTAL = int(round(DUR * FPS))
fr = lambda f: f / FPS

WORDS = json.load(open(os.path.join(ROOT, "voice", "words.json"), encoding="utf-8"))


def word_start(word, occurrence=0):
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["start"])


def word_end(word, occurrence=0):
    hits = [w for w in WORDS if w["word"] == word]
    return float(hits[occurrence]["end"])


# sentence starts (exact, from sentences.json)
SENT = {0: 0.0, 1: 4.108, 2: 10.356, 3: 13.26, 4: 15.282, 5: 19.39, 6: 23.979, 7: 25.599, 8: 28.423, 9: 31.274, 10: 35.007, 11: 38.447, 12: 42.234, 13: 45.86, 14: 47.293, 15: 48.672, 16: 51.737, 17: 54.722, 18: 58.749, 19: 60.476}

# Legacy anchor names kept so music.py / sfx.py / mix.py need no structural changes.
HOOK_END = SENT[1]        # setting: sailing from the Canaries
SETTING_END = SENT[2]     # a week out, night gale
HOOP = 7.944              # Napoleon Solo named
SLIP = 7.944              # rigging clank
BURST = 23.979            # Luckily, the stills worked
BURST_SENT = 25.599       # Unluckily
BLAST = SENT[9]           # fish gathered / spearing
WALL = 41.574             # tore it open
GALLONS = 12.389          # smashed her hull, sea rushes in
WAVE = 17.108             # dived back into the cabin
TEA = 30.756              # a pint a day (drip)
WAKE = SENT[16]           # birds circling
SNAP = 41.574             # raft torn
DIED2 = SENT[17]
LUCKILY = SENT[6]
UNLUCKY = SENT[7]
VAT = SENT[10]            # floating garden analogy
HOOPS = SENT[10]
STRAIN = 36.352           # garden
BALLOON = SENT[15]        # island lights swell
POP = 44.310              # fork held
AFTER = SENT[15]          # island lights ahead
CENTURY = SENT[17]
THEATRE = SENT[17]        # rescued near Marie-Galante
STILL = SENT[17]
END = DUR

# music dropout: silent through the hull smash and whale line,
# returning as he escapes into the raft.
QUAKE = 12.389            # "smashed her hull"
DROPOUT_START = QUAKE
RETURN = SENT[4]          # escaped into an inflatable raft
CRASH = SNAP
BOWL_ANALOGY = SENT[10]
LAKE = SENT[17]

SECTIONS = [
    ("hook", 0.0, HOOK_END),
    ("setting", HOOK_END, SETTING_END),
    ("action", SETTING_END, QUAKE),
    ("dropout", QUAKE, RETURN),
    ("return", RETURN, BOWL_ANALOGY),
    ("bowl", BOWL_ANALOGY, AFTER),
    ("consequence", AFTER, LAKE),
    ("callback", LAKE, DUR),
]


def words(path):
    return json.load(open(path, encoding="utf-8"))
