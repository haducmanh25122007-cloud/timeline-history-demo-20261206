# Image sources and provenance

## Active photograph

The interface asset is a real contemporary architectural photograph, not an AI-generated image. It depicts Ngọ Môn (Meridian Gate), Huế, and the forecourt. It must not be presented as evidence or a photograph of any event on the historical timeline.

- Title on Wikimedia Commons: `Ngo Mon.jpg`.
- Photographer: Lưu Ly.
- Photograph date recorded by the author: 3 June 2012.
- Source page: https://commons.wikimedia.org/wiki/File:Ngo_Mon.jpg
- Verified page revision: https://commons.wikimedia.org/w/index.php?title=File:Ngo_Mon.jpg&oldid=1266892718
- Selected license: Creative Commons Attribution-ShareAlike 3.0 Unported.
- License: https://creativecommons.org/licenses/by-sa/3.0/
- The source page also records a public-domain release by the author. This project retains explicit CC BY-SA attribution and applies CC BY-SA 3.0 to the derived image.
- Changes: proportionate downsampling and WebP encoding only; no compositing, removal, invented content, or AI alteration. The browser may crop the image through CSS and overlay text/gradients without changing the stored photograph.
- Retrieved and verified: 2026-12-06.

### Files

| File | Dimensions | Bytes | Purpose |
|---|---:|---:|---|
| `assets/museum-editorial.webp` | 2400 × 792 | 509468 | Web-optimized display asset, quality 87, Pillow 13.0.0 |
| `assets/museum-editorial-source.jpg` | 3840 × 1266 | 1630628 | Wikimedia-provided source-sized derivative retained in project |
| `../image-sources-originals/Ngo-Mon-Luu-Ly-2012-original.jpg` | 8611 × 2840 | 18120868 | Unmodified full-resolution original retained outside deployable project |
| `assets/photo-credit.json` | — | — | Machine-readable title, author, source, license and caption |

Source image URL: https://upload.wikimedia.org/wikipedia/commons/0/0e/Ngo_Mon.jpg

Wikimedia 3840px derivative URL: https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0e/Ngo_Mon.jpg/3840px-Ngo_Mon.jpg

Suggested visible attribution: **Ngọ Môn, Huế · Lưu Ly · CC BY-SA 3.0**. Link the subject/title to the source page and the license label to its license URL. Disclose resizing/WebP conversion in the image information. This license applies to the photograph derivative, not automatically to unrelated project code or content.

## Earlier image-generation attempt

- Attempt date: 2026-12-06.
- Tool: built-in `image_gen.imagegen` through `tools.image_gen__imagegen`, opaque background.
- Result: HTTP 403 `permission_error`: `Image generation is not enabled for this group`.
- No generated image was returned or saved. The CLI/API fallback was not invoked.
- The active photographic assets above came from Wikimedia Commons and are not outputs of this failed generation call.

Exact submitted prompt:

```text
Use case: photorealistic-natural
Asset type: editorial hero image for an immersive Vietnamese history museum learning website
Primary request: photorealistic contemporary Vietnamese heritage archive museum, monumental aged stone arch/citadel seen through tall exhibition windows on right, weathered map table and archival paper foreground, soft warm daylight, deep forest-green shadows, parchment beige, subtle terracotta.
Composition/framing: 16:9 horizontal, ideally at least 1600 pixels wide, calm negative space left for a white headline.
Style/medium: high-end editorial photography, 35mm film texture.
Constraints: no people foreground, no text, no logos, no watermark, no cartoon, no vector, no 3D render. This is AI-generated museum atmosphere and must not imply a documented historical event or authentic historic evidence.
```
