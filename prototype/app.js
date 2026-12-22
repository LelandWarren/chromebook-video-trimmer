import {
  ALL_FORMATS, BlobSource, Conversion, Input, Mp4OutputFormat, Output,
  StreamTarget, WebMOutputFormat,
} from './vendor/mediabunny.min.mjs';

const $ = (id) => document.getElementById(id);
const mb = (bytes) => `${(bytes / 1e6).toFixed(1)} MB`;
const sec = (s) => `${s.toFixed(2)} s`;
const TEMP_PREFIX = 'trim-test-';

let file = null;
let info = null;
let conversion = null;
let cancelled = false;
let urls = [];

// Results live in the browser's private storage. Clear them so they never pile up
// on a small drive.
async function clearTemp() {
  urls.forEach((u) => URL.revokeObjectURL(u));
  urls = [];
  const dir = await navigator.storage.getDirectory();
  const names = [];
  for await (const name of dir.keys()) if (name.startsWith(TEMP_PREFIX)) names.push(name);
  for (const name of names) await dir.removeEntry(name).catch(() => {});
}

const openInput = (blob) => new Input({ source: new BlobSource(blob), formats: ALL_FORMATS });

async function inspect(blob) {
  const input = openInput(blob);
  try {
    const video = await input.getPrimaryVideoTrack();
    if (!video) throw new Error('No video was found in this file.');
    const audio = await input.getPrimaryAudioTrack();
    const stats = await video.computePacketStats(300);
    return {
      duration: await input.computeDuration(),
      videoStart: await video.getFirstTimestamp(),
      videoCodec: video.codec,
      codecString: await video.getCodecParameterString(),
      width: video.displayWidth,
      height: video.displayHeight,
      fps: stats.averagePacketRate,
      bitrate: stats.averageBitrate,
      audioCodec: audio?.codec ?? 'none',
      canDecode: await video.canDecode(),
    };
  } finally {
    input.dispose();
  }
}

async function hardwareEncode(codec) {
  try {
    const { supported } = await VideoEncoder.isConfigSupported({
      codec, width: info.width & ~1, height: info.height & ~1,
      bitrate: 5e6, framerate: 30, hardwareAcceleration: 'prefer-hardware',
    });
    return supported ? 'yes' : 'no';
  } catch {
    return 'no';
  }
}

async function trim({ name, exact, toMp4 }, start, end) {
  const isWebM = !toMp4 && ['vp8', 'vp9', 'av1'].includes(info.videoCodec);
  const ext = isWebM ? 'webm' : 'mp4';
  const dir = await navigator.storage.getDirectory();
  const tempName = `${TEMP_PREFIX}${name}.${ext}`;
  const handle = await dir.getFileHandle(tempName, { create: true });
  const input = openInput(file);
  const output = new Output({
    format: isWebM ? new WebMOutputFormat() : new Mp4OutputFormat({ fastStart: false }),
    target: new StreamTarget(await handle.createWritable(), { chunked: true }),
  });
  const began = performance.now();
  try {
    conversion = await Conversion.init({
      input, output,
      tracks: 'primary',
      trim: { start, end },
      showWarnings: false,
      ...(exact ? {
        video: {
          forceTranscode: true,
          codec: toMp4 ? 'avc' : info.videoCodec,
          // Generous, so quality loss should not be visible.
          bitrate: Math.round(Math.max(info.bitrate * 1.5, info.width * info.height * info.fps * 0.06)),
        },
        // Copy the audio, but never include packets from outside the selection.
        copy: { boundaryPolicy: 'shrink', shiftTolerance: 0.05 },
      } : {
        copy: { mode: 'forced', boundaryPolicy: 'expand', shiftTolerance: Infinity },
      }),
    });
    const dropped = conversion.discardedTracks.map((d) => `${d.track.type} (${d.reason})`);
    if (!conversion.isValid || dropped.some((d) => d.startsWith('video'))) {
      throw new Error(`Not possible on this device: ${dropped.join(', ') || 'unknown reason'}`);
    }
    if (cancelled) throw new Error('Cancelled');
    conversion.onProgress = (p) => { $('progress').value = p; };
    await conversion.execute();
    const took = (performance.now() - began) / 1000;
    const result = await handle.getFile();
    return { tempName, result, took, dropped, details: await inspect(result) };
  } catch (error) {
    await output.cancel().catch(() => {});
    await dir.removeEntry(tempName).catch(() => {});
    throw error;
  } finally {
    conversion = null;
    input.dispose();
  }
}

$('file').onchange = async () => {
  file = $('file').files[0];
  if (!file) return;
  $('editor').hidden = $('results').hidden = true;
  $('status').textContent = 'Opening…';
  try {
    await clearTemp();
    const began = performance.now();
    info = await inspect(file);
    URL.revokeObjectURL($('player').src);
    $('player').src = URL.createObjectURL(file);
    info.openTime = (performance.now() - began) / 1000;
    const start = info.duration > 20 ? 10.5 : info.duration / 4;
    $('start').value = start.toFixed(2);
    $('end').value = Math.min(start + 60, info.duration).toFixed(2);
    $('editor').hidden = false;
    $('status').textContent = 'Ready. One minute is selected; you can change it.';
    if (info.duration <= start + 60) $('status').textContent = 'Ready.';
  } catch (error) {
    $('status').textContent = `This file could not be opened. ${error.message}`;
  }
};
$('setStart').onclick = () => { $('start').value = $('player').currentTime.toFixed(2); };
$('setEnd').onclick = () => { $('end').value = $('player').currentTime.toFixed(2); };
$('cancel').onclick = async () => { cancelled = true; await conversion?.cancel(); };
$('copy').onclick = async () => {
  await navigator.clipboard.writeText($('report').textContent);
  $('copy').textContent = 'Copied';
};

$('run').onclick = async () => {
  const start = Number($('start').value);
  const end = Math.min(Number($('end').value), info.duration);
  if (!(start >= 0 && end > start)) {
    $('status').textContent = 'The end must be after the start.';
    return;
  }
  cancelled = false;
  $('player').pause();
  $('run').disabled = $('file').disabled = true;
  $('cancel').hidden = $('progress').hidden = false;
  $('downloads').replaceChildren();
  $('copy').textContent = 'Copy results';
  const lock = await navigator.wakeLock?.request('screen').catch(() => null);
  try {
    await clearTemp();
    const { quota, usage } = await navigator.storage.estimate();
    const lines = [
      `Browser: ${navigator.userAgent}`,
      `Processor threads: ${navigator.hardwareConcurrency}, memory: ${navigator.deviceMemory ?? '?'} GB`,
      `Storage available to page: ${mb(quota - usage)}`,
      `Video: ${info.width}x${info.height}, ${info.fps.toFixed(1)} fps, ${info.codecString}, audio ${info.audioCodec}`,
      `File: ${mb(file.size)}, ${sec(info.duration)}, opened in ${sec(info.openTime)}`,
      `Can decode: ${info.canDecode ? 'yes' : 'no'}`,
      `Hardware encoding: H.264 ${await hardwareEncode('avc1.640028')}, VP9 ${await hardwareEncode('vp09.00.40.08')}`,
      `Selection: ${sec(start)} to ${sec(end)} (${sec(end - start)})`,
    ];
    const show = () => { $('report').textContent = lines.join('\n'); $('results').hidden = false; };
    const tests = [
      { name: 'fast', label: 'Fast (copy)' },
      { name: 'exact', label: 'Exact (re-encode)', exact: true },
    ];
    if (info.videoCodec !== 'avc') tests.push({ name: 'exact-mp4', label: 'Exact, saved as H.264 MP4', exact: true, toMp4: true });

    for (const test of tests) {
      if (cancelled) break;
      $('status').textContent = `Testing: ${test.label}. Keep this page open.`;
      $('progress').value = 0;
      try {
        const r = await trim(test, start, end);
        lines.push('', `${test.label}: ${sec(r.took)} (${((end - start) / r.took).toFixed(1)}x real time)`,
          `  Result: ${mb(r.result.size)}, ${sec(r.details.duration)}, ${r.details.codecString}, audio ${r.details.audioCodec}`,
          `  Length difference from selection: ${sec(r.details.duration - (end - start))}`);
        if (r.details.videoStart < -0.001) lines.push(`  Hidden video before the start, still in the file: ${sec(-r.details.videoStart)}`);
        if (r.dropped.length) lines.push(`  Left out: ${r.dropped.join(', ')}`);
        const url = URL.createObjectURL(r.result);
        urls.push(url);
        const link = Object.assign(document.createElement('a'), {
          href: url, download: r.tempName, textContent: `Download: ${test.label}`,
        });
        const p = document.createElement('p');
        p.append(link);
        $('downloads').append(p);
      } catch (error) {
        lines.push('', `${test.label}: ${cancelled ? 'cancelled' : `failed. ${error.message}`}`);
      }
      show();
    }
    $('status').textContent = cancelled ? 'Cancelled.' : 'Finished.';
  } catch (error) {
    $('status').textContent = `The test could not run. ${error.message}`;
  } finally {
    await lock?.release();
    $('run').disabled = $('file').disabled = false;
    $('cancel').hidden = $('progress').hidden = true;
  }
};

if (!window.VideoEncoder || !navigator.storage?.getDirectory) {
  $('file').disabled = true;
  $('status').textContent = 'This browser is too old, or the page was not opened over https.';
}
