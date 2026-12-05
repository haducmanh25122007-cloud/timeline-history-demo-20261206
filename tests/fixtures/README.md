# Media fixture

`media.webm` is a synthetic one-second, 64×64 solid-colour VP8 clip created for playback tests. It contains no archival footage and no audio.

Recreate with FFmpeg (not needed to run tests):

```sh
ffmpeg -f lavfi -i color=c=0x234b4c:s=64x64:r=10:d=1 -c:v libvpx -an -y media.webm
```
