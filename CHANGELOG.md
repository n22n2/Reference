# Changelog

Arcluva (formerly Reference) uses semantic versions and annotated Git tags. A published tag points to the original release commit. Keep previous tags, release notes, checksums and downloads available. Publish corrections under a new version.

## [1.5.1](https://github.com/n22n2/Reference/releases/tag/v1.5.1) · 2027-01-02

### Fixed

- Holding the arrow keys could leave the preview frozen on long-GOP video, particularly 4K clips. Single and synchronized previews now reuse decoders and prepare nearby lossless frames within the existing cache budget.
- Rapid changes of direction now follow the requested frame. Playback and capture apply any pending step first.

### Changed

- The window title and Windows application description now use **Arcluva** in every language. The original blue-violet icon is unchanged.
- The library format and default 1 GiB cache limit are unchanged. Extract the full ZIP into a new folder and keep your originals and library backed up.

## [1.5.0](https://github.com/n22n2/Reference/releases/tag/v1.5.0) · 2027-01-02

### Added

- Compare two to four videos on a shared timeline, adjust offsets by frame, and use a draggable wipe with two clips. The compare tray collects clips across folders.
- Arrange photos and videos on a saved board or keep a reference above other windows.
- On Windows, the floating viewer checks its topmost state after opening and restores it if needed.
- Add motion markers, overlay adjacent frames, inspect alpha and export a range of frames as numbered PNGs.
- Choose Deep blue, Graphite, Liquid metal or Frosted glass, with light, dark and system color modes.
- Link photos and videos in place during manual import. Copies remain the default. Watched folders, library migrations and other file types still use copies.

### Changed

- Reference is now **Arcluva · 弧光**. The executable is `Arcluva.exe`. The repository, release archive names and existing library locations keep their previous names.
- The frame cache defaults to **1 GiB per library**, down from 2 GiB. Choose 128 MiB to 8 GiB or turn it off in **Preferences → Storage and cache**. Clear unused frames without removing originals, tags or thumbnails. Lower limits can reduce the number of cached frames during fast scrubbing. Cached frames retain their original dimensions.
- Large grids, lists, masonry layouts and filmstrips now render nearby items as you scroll. Search reuses indexed text across keystrokes. Preview tools release decoders and rendering resources on close.
- Updated the English, Simplified Chinese, Russian, Korean and Japanese user guides.
- Refreshed the [product site](https://n22n2.github.io/Reference/) and added [the Arcluva film](https://n22n2.github.io/Reference/#film), a demo with Chinese titles and optional English subtitles.

### Upgrade notes

Close the previous version, back up the library and extract the entire ZIP into a new directory. Verify the ZIP against `SHA256SUMS.txt` before starting this unsigned build. Keep external originals backed up separately. Linked paths and board layouts are local to your profile. Older versions cannot resolve links. After moving the library or an original, link the identical file with the same extension again. See the [user guide](使用说明.md#english).

## [1.4.1](https://github.com/n22n2/Reference/releases/tag/v1.4.1) · 2027-01-01

- First portable Windows x64 ZIP with SHA-256 checksums and media component sources.
- The release uses a separately built FFmpeg 8.1.4 for thumbnails and scrubbing. Codec availability varies. Some specialized formats need an external viewer.
- Added a five-language product site, example library, timeline demo and download instructions.
- The library format and existing user preferences are unchanged.

## [1.4.0](https://github.com/n22n2/Reference/tree/v1.4.0) · 2027-01-01

- English, Simplified Chinese, Russian, Korean and Japanese interfaces, extension strings and guides.
- Language persistence and switching tests. Source archive only.

## [1.3.0](https://github.com/n22n2/Reference/tree/v1.3.0) · 2027-01-01

- First public source release with local media organization, high-resolution frame seeking and non-destructive video rotation. Source archive only.

## Release checklist

1. Update package versions, lockfiles, displayed version, guides, download URLs and this log. Review the dependency licenses and [media sources](build/MEDIA.md).
2. Build to a fresh directory. Test the packaged app using a copy and a temporary library. Check the website in every language.
3. Package only the application, runtime dependencies and notices in Reference-VERSION-windows-x64.zip. Attach matching media sources separately. Check both archives, scan for private data and malware, and generate SHA256SUMS.txt.
4. Tag the tested commit as vMAJOR.MINOR.PATCH. Upload the three assets to a draft GitHub Release. Compare remote digests, publish, then verify downloads and Pages. Keep personal libraries, test fixtures and build tools outside Git.
