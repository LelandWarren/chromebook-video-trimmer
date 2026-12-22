# Video trimmer for Chromebooks

A simple video trimmer that runs in the browser. No account, no upload, no watermark.

- [SPEC.md](SPEC.md): what v1 must do, and the roadmap
- [HANDOFF.md](HANDOFF.md): next task, supporting more file types
- [prototype/](prototype/): a speed test for real Chromebooks

## Run the speed test

There is no build step. Serve the folder and open http://localhost:8000:

```bash
python3 -m http.server 8000 --directory prototype
```

On another device the page must be served over https. With GitHub Pages turned on for
the `main` branch, it is at https://lelandwarren.github.io/chromebook-video-trimmer/prototype/

## Third-party code

`prototype/vendor/mediabunny.min.mjs` is [Mediabunny](https://github.com/Vanilagy/mediabunny)
1.66.8, unmodified, under the MPL-2.0 licence in the same folder.
