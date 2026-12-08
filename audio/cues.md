# Steven Callahan - soundtrack cue sheet

All sound is original: synthesized in numpy/scipy by `sfx_gen.py` / `instruments.py`, placed by `sfx.py` / `music.py`, mixed by `mix.py`.
Voice = `voice/voice.wav`, gain only (no EQ, no compression, no pitch).

## Files
| file | content |
|---|---|
| `mix.wav` | final mix, 48 kHz, stereo, 24-bit, 2,983,206 samples = 62.150 s |
| `stem_voice.wav` / `stem_music.wav` / `stem_sfx.wav` | stems at mix gain (they sum to the mix before the master limiter) |

## Master loudness (own BS.1770-4 meter)
- Integrated **-14.0 LUFS**, true peak **-1.2 dBTP**, LRA 2.4 LU, max momentary -8.3 LUFS, max short-term -11.9 LUFS
- Stems: voice -13.7 LUFS, music -24.8 LUFS, sfx -32.6 LUFS (voice gain +6.23 dB, same gain on every stem)
- Master limiter (4x oversampled look-ahead, ceiling -1.2 dBTP): max gain reduction 5.16 dB, active (>0.1 dB) on 17.84 % of samples, >0.5 dB on 8.23 %

ffmpeg ebur128 cross-check:
```
Summary:
  Integrated loudness:
    I:         -14.0 LUFS
    Threshold: -24.2 LUFS
  Loudness range:
    LRA:         2.4 LU
    Threshold: -34.3 LUFS
    LRA low:   -15.3 LUFS
    LRA high:  -12.9 LUFS
  True peak:
    Peak:       -1.2 dBFS
```

## Voice on top: per-section loudness (LUFS, integrated per stem, at mix gain)
bed = music + sfx. margin = voice - bed (integrated over the section). speech median / p10 = median and 10th percentile of the 400 ms momentary margin (voice - bed) over windows centred on spoken words.

| section (shots) | time s | voice | music | sfx | bed | margin LU | speech median LU | speech p10 LU |
|---|---|---|---|---|---|---|---|---|
| hook | 0.00-4.11 | -12.4 | -22.1 | -36.2 | -21.9 | 9.5 | 8.5 | 5.9 |
| setting | 4.11-10.36 | -12.6 | -23.1 | -29.9 | -22.3 | 9.7 | 8.2 | 3.8 |
| action | 10.36-12.39 | -12.4 | -22.4 | -31.7 | -22.0 | 9.6 | 7.3 | 4.7 |
| burst (dropout) | 12.39-15.28 | -14.0 | -42.2 | -28.9 | -28.9 | 14.9 | 14.1 | 7.7 |
| return | 15.28-35.01 | -13.5 | -25.5 | -36.3 | -25.2 | 11.6 | 11.1 | 5.7 |
| bowl | 35.01-48.67 | -14.4 | -26.1 | -33.6 | -25.6 | 11.2 | 10.2 | 4.9 |
| consequence | 48.67-54.72 | -14.1 | -26.0 | -32.9 | -31.1 | 17.0 | 18.3 | 14.5 |
| callback | 54.72-62.15 | -14.4 | -25.4 | -39.3 | -25.5 | 11.1 | 11.2 | 4.9 |

## Music map (original march, Bb major, 120 bpm: quarter note = footfall)
Music target per section, LU under the voice (after a -3 dB speech duck keyed from words.json): hook -9.5, setting -10.5, action -10.0, return -12.0, bowl -11.5, consequence -10.5, callback -11.0. Applied section gains (dB): hook -11.0, setting -8.5, action -11.4, return -8.6, bowl -10.2, consequence +3.9, callback -10.1, dropout -11.4.

Rides (music only, dB): 3.55-4.05 s -3.0, 41.10-41.55 s -4.0, 61.40-61.90 s -3.0 - so quiet sentence-final words stay on top and the band blooms in the gaps after them.

| time s | frame | music |
|---|---|---|
| 0.00 | 0 | hook: theme A1-A2 tutti, 7 whistlers, tuba/after-beats/snare; snare fill 3.0-3.95 under 'thirty-three men climbed out.' |
| 4.25 | 128 | setting: theme A1-A2 light (glock + fife, tuba on 1/3, horns on 2/4, light snare) |
| 8.25 | 248 | full band: theme A3-A4 (cymbal) under Napoleon Solo, built by himself |
| 10.45 | 314 | action march: night gale, then fish spearing and day forty-three (theme repeats) |
| 11.45 | 344 | action: snare roll crescendo into the dead stop on the hull smash |
| 12.39 | 372 | DEAD STOP on smashed her hull - silent through the whale line |
| 15.60 | 468 | warm return: pad Bb - Eb/Bb - Bb - F7, vibes as he salvages stills and spears fish |
| 35.20 | 1056 | analogy: music-box theme A1 over the floating garden |
| 38.60 | 1158 | day forty-three: march returns, 6 whistlers, theme A1-A4 |
| 41.57 | 1247 | DEAD STOP on tore it open - held breath, patch week |
| 42.40 | 1272 | fork patch and nine ships: warm pad returns |
| 54.85 | 1646 | callback: rescued, relaxed swung version, vibes, walking pizzicato bass, brushes |
| 61.57 | 1847 | final Bb chord on the fish he lived on, rings out |

## SFX events
Level convention: every EVENT has a naive level (LU vs the voice stem, as the event's max momentary loudness); applied = naive - 6 dB (standard mix rule) + distance/intensity offsets. BEDS are integrated loudness, not reduced. 'mix LUFS' = the event's max momentary loudness in the final mix (voice stem = -13.7 LUFS integrated).

| # | time s | frame | cue | what | naive LU | applied LU | mix LUFS | pan |
|---|---|---|---|---|---|---|---|---|
| 1 | 0.000 | 0.0 | amb_farm (bed, integrated) | sea air: breeze, gulls, water (hook-setting) | -29 | -29.0 | -42.7 | +0.00 |
| 2 | 2.709 | 81.3 | raft_slap | raft tube slap + fish splash on raft (hook) | -8 | -14.0 | -27.7 | +0.00 |
| 3 | 4.108 | 123.2 | family_murmur | harbour murmur + gulls in the Canaries | -10 | -16.0 | -29.8 | +0.00 |
| 4 | 7.944 | 238.3 | warning_clank | Napoleon Solo: rigging clank + rattle | -7 | -13.0 | -26.7 | +0.00 |
| 5 | 12.389 | 371.7 | amb_blast (bed, integrated) | gale rumble bed (hull smash, gentle) | -18 | -18.0 | -31.7 | +0.00 |
| 6 | 12.389 | 371.7 | doors_smash | hull smashed: sea rushes in (no voices) | -5 | -11.0 | -24.7 | +0.00 |
| 7 | 15.282 | 458.5 | amb_farm2 (bed, integrated) | warm sea air returns (raft-stills-fish-rescue) | -30 | -30.0 | -43.7 | +0.00 |
| 8 | 17.108 | 513.2 | fall_whistle | dived back into cabin: whoosh + splash | -6 | -12.0 | -25.7 | +0.00 |
| 9 | 23.979 | 719.4 | release_clank | stills worked: timber creak as one is cut open | -10 | -16.0 | -29.7 | +0.00 |
| 10 | 30.756 | 922.7 | cat_bell | pint a day: still drip bell (gentle) | -16 | -22.0 | -35.7 | +0.20 |
| 11 | 31.274 | 938.2 | exploded_hit | fish gathered: splash + speargun clink | -6 | -12.0 | -25.7 | +0.00 |
| 12 | 35.007 | 1050.2 | squeeze_creak | floating garden: raft creak | -9 | -15.0 | -28.7 | +0.00 |
| 13 | 36.352 | 1090.6 | hands_strain | garden: soft whoosh + raft creak | -10 | -16.0 | -29.7 | +0.00 |
| 14 | 41.574 | 1247.2 | house_wreck | raft torn: strain whoosh + soft thud | -5 | -11.0 | -24.7 | +0.00 |
| 15 | 41.574 | 1247.2 | impact_boom | tear moment: soft thud, then quiet | -12 | -18.0 | -31.7 | +0.00 |
| 16 | 44.310 | 1329.3 | empty_pop | fork held: pop + relief | -5 | -11.0 | -24.7 | +0.00 |
| 17 | 48.672 | 1460.2 | empty_swell | island lights: swell | -10 | -16.0 | -29.7 | +0.00 |
| 18 | 48.672 | 1460.2 | survived_clank | island lights: quiet brass clanks | -11 | -17.0 | -30.7 | +0.00 |
| 19 | 51.737 | 1552.1 | chickens_gone | birds circling: quiet murmur + gulls | -13 | -19.0 | -33.0 | +0.00 |
| 20 | 54.722 | 1641.7 | crater_steps | deck steps as fishermen rescue him | -16 | -22.0 | -35.7 | +0.00 |
| 21 | 55.522 | 1665.7 | theatre_step | quiet deck step 2/3 on fishing boat | -16 | -22.0 | -35.7 | +0.20 |
| 22 | 56.322 | 1689.7 | theatre_step | quiet deck step 3/3 on fishing boat | -16 | -22.0 | -35.7 | +0.00 |
| 23 | 61.250 | 1837.5 | final_chime | soft triangle chime on the final chord | -12 | -18.0 | -31.7 | +0.30 |
