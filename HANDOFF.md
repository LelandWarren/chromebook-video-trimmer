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

## What was found

The file ending matters less than the video format (codec) inside. These are 12-second
720p samples made with ffmpeg, run through the page in headless Chromium on Linux.
**None of these have been tested on the HP.**

| Sample | Opens | Preview | Fast | Exact |
|---|---|---|---|---|
| .mov, H.264 + AAC | Yes | Yes | Yes | Yes |
| .mov, H.264 + PCM audio | Yes | Yes | Yes | Yes |
| .mov, H.264, rotated | Yes | Yes | Yes | Yes, orientation of the result not checked |
| .mkv, H.264 + AAC | Yes | Yes | Yes | Yes |
| .ts, H.264 + AAC | Yes | **No** | Yes | Yes |
| .mov, HEVC 8-bit | Yes | **Blank** | Yes | **No**, cannot decode |
| .mov, HEVC 10-bit HDR | Yes | **Blank** | Yes | **No**, cannot decode |
| .mov, ProRes | Yes | **Blank** | Yes | **No**, cannot decode |
| .avi | **No** | | | |

HEVC is the one that matters: iPhones record it by default ("High Efficiency").
Whether Chrome can decode it depends on the device's hardware, so the Linux result does
not predict the HP result.

Problems in the page today:

1. It says "Ready" for files it cannot decode, with a blank preview.
2. Every non-WebM file is saved as `.mp4`, whatever it started as. PCM audio or ProRes
   inside an MP4 may not play in some apps.

## Do this, in order

1. **Get the facts from the HP.** Ask the owner to open an iPhone `.mov` on the live page
   and paste the results. The lines that matter are "Video", "Can decode", "Hardware
   encoding" and "Exact".
2. **Check support on opening.** Use `canDecode` and the `<video>` element's `error` and
   `videoWidth`. Show a plain message instead of a blank preview.
3. **Settle the output format.** Suggested: H.264 sources save as MP4 with the original
   audio copied where MP4 players support it. HEVC sources save as H.264 MP4 in exact mode.
4. **Check rotated and HDR video.** The result must be the right way up. HDR saved as
   H.264 may look washed out; compare it by eye on the HP.
5. **Decide on what is left** with the owner, using the options below.

### If the HP cannot decode HEVC

- Say so plainly and offer "Faster save" only. Cheapest, but there is no preview.
- Add a software decoder (WebAssembly). It needs research on speed on a Celeron, download
  size, licence and HEVC patents.

Recommended: the first option for v1. Leave ProRes and AVI unsupported, with a clear message.

## Done when

- [ ] H.264 `.mov` files, including rotated ones, trim correctly on the HP.
- [ ] An iPhone HEVC `.mov` either trims correctly on the HP or gives a clear message on opening.
- [ ] No file shows "Ready" with a blank preview.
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
