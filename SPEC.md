# Video trimmer for Chromebooks: v1 spec

Status: draft, 22 December 2026. Working title only.

## The product

Open a video, drag two handles, save. No account, no upload, no watermark, no
visible quality loss.

It is for people who are not tech savvy and have one media file to shorten. The
feel to aim for is the old Windows Media Player: it opens the file and just works.

When a feature would help some users but add a decision for everyone, leave it out.

## Decisions

| Topic | Decision |
|---|---|
| Format | Installable web app (PWA). Chrome Apps are being retired. |
| Processing | On the device. No backend. |
| Cutting | Exact by default. Fast is optional. |
| Baseline device | HP Chromebook 14, Celeron N4020, 4 GB RAM, 32 GB eMMC |
| Baseline video | 1080p, 30 minutes |
| Media library | Mediabunny (MPL-2.0), pending the prototype |
| Release | Personal test tool first, then free and public |

## The main flow

1. **Open.** One large "Open a video" button. Drag and drop and "Open with" also work.
2. **Trim.** A preview, a strip with two handles, and a play button that plays only
   the kept part.
3. **Save.** One "Save" button. It creates a new file named `<original> (trimmed)`.

No project files, settings page or export options. The only choice is a small
"Faster save" switch.

## Quality and exact cuts

Most video frames are stored as changes from an earlier full frame (a keyframe).
A cut between keyframes cannot simply be copied, so there are three methods:

| Method | Exact? | Quality | Speed |
|---|---|---|---|
| Copy ("Faster save") | WebM: no, start snaps to a keyframe. MP4: plays from the right place in players that respect the file's start marker | Identical | Very fast |
| Full re-encode | Yes | Very slightly changed | Slow, depends on device |
| Smart cut: re-encode only around the cut, copy the rest | Yes | Identical apart from the edges | Fast |

Smart cut is the best fit for this product. Mediabunny 1.66.8 has the first two
methods, but no smart cut option was found in its source. We would have to build it,
and it may not work for every file.

Plan: ship v1 with a high-quality full re-encode, unless the prototype shows it is
too slow on the baseline device. In that case smart cut moves into v1.

Mediabunny copies by default and can include video from before the chosen start.
Exact mode must turn copying off. This matters for privacy as well as accuracy:
someone may be trimming a part they do not want others to see.

Found in the prototype: a copied MP4 looks exact, but the video from before the cut is
still inside the file, hidden by a start marker. Anyone with the right tool can recover
it, and some players may show it. "Faster save" must warn about this or avoid it.

A copied WebM can also start with a few seconds of extra video that has no sound.

Exact mode copies the audio instead of re-encoding it, because Chrome may not be able to
create AAC audio on ChromeOS. Audio edges can be off by about 0.02 seconds.

## v1 acceptance criteria

Numbers are targets to check in the prototype, not measurements.

### Simple
- [ ] A first-time user can open, trim and save without instructions. Test with
      five non-technical people; at least four succeed unaided.
- [ ] No sign-in, ads, watermark or pop-up tour.
- [ ] No technical words (codec, bitrate, keyframe, container) in the interface.

### Open
- [ ] Opens MP4 and WebM by button, drag and drop, and "Open with" in Files.
- [ ] A 30-minute 1080p file is ready to preview within 3 seconds.
- [ ] Unsupported files get a plain message saying so.

### Trim
- [ ] Start and end can be set by mouse, touch and keyboard.
- [ ] Start and end can be adjusted one frame at a time.
- [ ] The length of the result is always visible.
- [ ] The kept part can be played before saving.

### Save
- [ ] Exact cuts land within one frame, with no video from outside the selection.
- [ ] Resolution and frame rate match the original.
- [ ] Quality scores at least 95 VMAF against the original on the test clips.
- [ ] Audio stays within 50 ms of the video for the full length.
- [ ] An exact save takes no longer than the length of the kept video.
- [ ] "Faster save" of a 1 GB file finishes within 15 seconds, and shows where the
      cut will really start before saving.
- [ ] Progress is shown and saving can be cancelled.
- [ ] The original is never changed.
- [ ] A failed or cancelled save leaves no broken file.

### Private and reliable
- [ ] Works offline after the first load.
- [ ] No video, file name or usage data leaves the device.
- [ ] A 30-minute 1080p file can be saved on a 4 GB device without a crash.
- [ ] Free space is checked before saving, and temporary files are always cleaned up.
      The baseline device has only a 32 GB drive.

## Not in v1

Joining clips, removing middle sections, cropping, effects, captions, multiple
tracks, accounts, cloud storage. 4K files may open, but are not guaranteed to work.

## Roadmap

| Phase | What | Done when |
|---|---|---|
| 0. Prototype | A bare page that opens a file and saves by copy and by full re-encode, with timings | Tested on a real Chromebook, and the cutting method is chosen |
| 1. Trimmer | The main flow | It passes the Open, Trim and Save criteria and you use it yourself |
| 2. Public release | Install, offline, "Open with", accessibility, user test, hosting | All v1 criteria pass on ChromeOS; Googlebook OS is checked |
| 3. Boomerang | Play forward then backward, with a repeat count | Works on short clips within the memory limit |
| 4. Later | Remove middle sections, mute, rotate, 4K | Chosen from what users ask for |

Boomerang needs a length limit (start with 10 seconds). Playing backward means
holding many decoded frames, which use far more memory than the video file does.

## Risks

1. **Exact saves may be slow on cheap Chromebooks.** No reliable data was found.
   Phase 0 exists to answer this.
2. **Some files will not re-encode on some devices.** Check support before the user
   starts trimming, not at save time.
3. **Google Photos and Clipchamp already trim for free.** This app only wins if it is
   clearly quicker and simpler.

## Open questions

- What should the app be called?
