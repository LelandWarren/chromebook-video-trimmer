# Handoff: support more file types

Written 22 December 2026. Read [SPEC.md](SPEC.md) first; it holds the product decisions.

## Goal

A non-technical person opens a common video, such as a `.mov` from an iPhone, and it
either works or plainly says why not **before** they start trimming.

## Where things stand

- The speed test is live: https://lelandwarren.github.io/chromebook-video-trimmer/prototype/
- All the code is in `prototype/app.js`. There is no build step. Pushing to `main` updates the site.
- The owner ran it on the baseline HP Chromebook (Celeron N4020, 4 GB) and said it
  worked well. **The timings were not recorded.** Ask for the "Copy results" text: it
  decides between full re-encode and smart cut (see SPEC.md).

## What the page does now

The file ending matters less than the video format (codec) inside. These are 12-second
720p samples made with ffmpeg, run through the page in headless Chromium on Linux.
**None of these have been tested on the HP.**

| Sample | On opening | Fast | Exact | Saved as |
|---|---|---|---|---|
| .mp4, .mov, .mkv: H.264 + AAC | Ready | Yes | Yes | .mp4 |
| .mov, H.264, rotated 90 or 180 | Ready | Yes | Yes, right way up | .mp4 |
| .mov, H.264 + PCM audio | Ready | Yes | Yes | .mov |
| .mkv, H.264 + Opus or Vorbis | Ready | Yes | Yes | .mp4 |
| .mkv, H.264 + AC-3 | Warns that the sound can't be played here | Yes | Yes | .mp4, silent in Chrome |
| .ts, H.264 + AAC | Says there is no preview | Yes | Yes | .mp4 |
| .mp4, VP9 + AAC | Ready | Yes | Yes | .mp4 |
| .webm, VP9 + Opus, including HDR | Ready | Yes | Yes | .webm |
| .mov, HEVC, 8-bit or 10-bit HDR | Says there is no preview and only fast works | Yes | Skipped | .mp4, still HEVC |
| .mov, ProRes; .mp4, MPEG-4 Part 2; .avi | Says it can't be trimmed here | | | |

HEVC is the one that matters: iPhones record it by default ("High Efficiency").
Whether Chrome can decode it depends on the device's hardware, so the Linux result does
not predict the HP result. If the HP can decode it, exact mode saves it as H.264 MP4.
That path has not been run, because nothing here can decode HEVC.

Output rules, in `outputType`: PCM audio saves as `.mov`; VP8, VP9 or AV1 with Opus,
Vorbis or no audio saves as `.webm`; everything else saves as `.mp4`. Audio is always copied.

## Do this, in order

1. **Get the facts from the HP.** Ask the owner to open an iPhone `.mov` on the live page,
   run the test and paste the results. With the new page the details appear on opening,
   even for a file it can't trim.
2. **Check HDR by eye on the HP.** HDR saved as H.264 drops to 8-bit but keeps its HDR
   colour labels (checked with VP9 HDR). It may show banding or look wrong in some apps.
3. **Play saved files in the Gallery app**, with sound, including a `.mov` with PCM audio.
4. **Decide on what is left** with the owner, using the options below.

### If the HP cannot decode HEVC

- Say so plainly and offer "Faster save" only. Cheapest, but there is no preview.
- Add a software decoder (WebAssembly). It needs research on speed on a Celeron, download
  size, licence and HEVC patents.

The page does the first option for now, as recommended for v1. ProRes and AVI are
unsupported, with a clear message. The owner has not confirmed either choice.

## Done when

- [ ] H.264 `.mov` files, including rotated ones, trim correctly on the HP.
- [ ] An iPhone HEVC `.mov` either trims correctly on the HP or gives a clear message on opening.
- [x] No file shows "Ready" with a blank preview (all samples above).
- [ ] Every saved file plays in the Chromebook's Gallery app with sound.
- [ ] The v1 criteria in SPEC.md list the supported file types.

## Good to know

- "Faster save" on an MP4 or MOV keeps up to a few seconds of cut video hidden in the file.
  See SPEC.md. The page reports it.
- Chrome may be unable to encode AAC on ChromeOS, so audio is copied, not re-encoded.
- To compare frames with ffmpeg, use `settb=1/30,setpts=N` on both inputs. `setpts=N/30/TB`
  rounds badly and reports false mismatches.
- The owner wants commits under their own name, set by `GIT_AUTHOR_*` and `GIT_COMMITTER_*`
  in the environment. Check with `git var GIT_AUTHOR_IDENT` before committing.
