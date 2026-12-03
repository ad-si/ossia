# Rendering and output

For version history, see [History and deletion](library.md). For musical evidence,
see [Evidence and checks](evidence.md). For job polling, see [Operations](operations.md).

## Source locations

Locations use UTF-8 byte spans, one-based pages/measures, zero-based staves and
SVG user units.

## Rendered structure

Rendering hides LilyPond's default tagline. A source that explicitly sets
`tagline` keeps that value.

`ossia_layout` accepts a completed import or check `jobId` and returns
`pageCount`, `systemCount`, `staffCount`, and per-page `systems[].staves` with
bounds in SVG user units. Each system also reports `bars`, `measureStart` and
`measureEnd` when the source measure grid is reliable. Use these fields instead
of counting measures in a PNG. `measureMapping` is `complete`, `partial` or
`none`; inspect the page reason when it is not complete. `ossia_layout` does not
identify clefs, keys or time signatures; read the source and docs for those.

## Output files

Call `ossia_output` with a `source` of `{"kind":"job","jobId":…}` or
`{"kind":"version","versionId":…}` and a `format` of `ly`, `svg`, `png`, `midi`,
`pdf`, `wav` or `musicxml`, then poll the job. The result includes absolute file
paths, format, size and source provenance. Use `ossia_job` with `detail:"full"`
to inspect file hashes and media types. Read output files with the host's
file/image tool. Job outputs use the captured import/check snapshot; version
outputs use the immutable version snapshot. Generate missing formats with the
same engine build or re-check first.

Set an absolute `outputPath` for one file or `outputDirectory` for a batch; the
two cannot be combined. When the applicable destination is omitted, output goes
to the system temporary directory, so pass one for files to keep. `outputPath`
must not already exist, and its parent directory must exist.

### LilyPond (`ly`)

Exports the captured LilyPond source without page selection.

### MusicXML (`musicxml`)

MusicXML writes one uncompressed `.musicxml` file for a complete layout score
without page selection.
It preserves standard pitched staves and voices, notes, rests, common phrasing,
repeats, lyrics and chord symbols for editing in notation software. Grace notes
before their principal note retain their written value, slash, beam and slur.
A tablature staff preserves its tuning and each note's string and fret. A
FretBoards track with matching chord symbols supplies editable chord diagrams.
A voice can move between staves within a piano or grand staff part, including
across a beam.
Repeat boundaries inside a measure are represented as consecutive partial
measures when no written note or rest crosses the boundary.
The receiving editor reflows the score. Unsupported notation returns an error
naming the feature, such as a second movement, after-grace notes or a
voice moving between separate parts.

### PDF (`pdf`)

Exports selected pages in one file. The default is all pages. Optional
`pdfPassword` sets a 1–128 character password required to open the PDF; omit it
for an unprotected PDF.

### SVG (`svg`)

Exports selected pages as SVG files. One-based `pages` defaults to `[1]`. One
page may use `outputPath`; multiple pages use `outputDirectory` and return a
batch.

### PNG (`png`)

Exports selected pages as PNG files with the same page and crop options as SVG.
PNG defaults to a white 1600-pixel-wide page. Optional `width` is 1..4096, and
output is limited to 16 million pixels. Set `pngTransparent: true` for a
transparent background. Optional `pngQuality` is an integer from 1 to 100 and
uses lossy color quantization; omit it to encode without quantization.

### Visual output options

For PDF, PNG and SVG, `includeDrawing: true` includes the document's shared
freehand drawing as it existed when the output job was submitted. It defaults to
false. Drawings use page-relative positions, so a different score layout can
place them over different notation. Cropped SVG/PNG outputs include only the
part of the drawing inside the crop.

`crop` selects a visual region and supports SVG/PNG. Use
`{"kind":"measures","range":{"start":1,"end":4}}` or
`{"kind":"system","page":1,"systemIndex":0}`; optional `staff` selects one
zero-based staff and `paddingStaffSpaces` defaults to 2. A range crossing pages
returns one verified file per page in page order, merging matches on the same
page. A one-item `pages` list restricts a measure crop to one page; for a
system crop it must equal the crop's `page`. Multi-page crops publish under
`outputDirectory`.
The result is an `OutputBatchOutcome` with ordered `files`; for a single-file
crop, `directory` is the file's parent. Indexed files can be downloaded or
revealed through HTTP routes ending in `/outputs/<index>` and
`/outputs/<index>/reveal`.

### MIDI (`midi`)

Exports MIDI without page selection. MIDI preserves channel, controller, program,
SysEx, tempo and time-signature events.

### WAV (`wav`)

Exports audio without page selection, using the same piano playback mix as the
score page. WAV is 44.1 kHz stereo 16-bit PCM. Its release tail may extend
beyond the range end.

### Audio range

MIDI and WAV accept `audioRange: {"start":1,"end":4}` for an inclusive one-based
measure range. Notes overlapping the range are retained, including notes that
began before it and continue into it; notes are clipped at the range end.
Pickup/partial measures, SMPTE timing, format-2 MIDI and unreliable
time-signature boundaries reject range export.
