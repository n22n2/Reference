# Changelog

Reference uses semantic versions and annotated Git tags. A published tag points to the original release commit. Keep previous tags, release notes, checksums and downloads available. Publish corrections under a new version.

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
