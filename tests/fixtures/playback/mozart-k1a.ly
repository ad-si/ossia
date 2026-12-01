\version "2.26.0"
% automatically converted by musicxml2ly from input.musicxml
\pointAndClickOff

%% additional definitions required by the score:
D = \tweak Stem.direction #DOWN \etc
U = \tweak Stem.direction #UP \etc


\header {
  title = "Andante in C major, K. 1a"
  copyright =
  "Noctave engraving and MusicXML: CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/), like the MuseScore transcription they come from: no rights reserved. Composition: Wolfgang Amadeus Mozart (1756–1791), public domain. Source: a MuseScore user transcription, from the PDMX dataset: PDMX: A Large-Scale Public Domain MusicXML Dataset for Symbolic Music Processing, Phillip Long, Zachary Novack, Taylor Berg-Kirkpatrick, Julian McAuley, 2024 (https://arxiv.org/abs/2409.10831), https://zenodo.org/records/15571083, licence CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Chosen, normalized and checked note by note by Noctave: https://noctavepiano.com/bibliotheque-libre/mozart-andante-in-c-major-k-1a/"
  composer = "Wolfgang Amadeus Mozart"
  "id: software" =
  "Noctave (converted from a MuseScore score, catalog/musescore/)"
  "id: encoding-date" = "2026-11-03"
}
\layout {
  \context {
    \Staff
    printKeyCancellation = ##f
  }
  \context {
    \Score
    autoBeaming = ##f
  }
}
PartPOneVoiceOne = \relative g' {
  \clef "treble" \time 3/4 \key c \major \tweak direction #UP \tempo \markup
  \normal-text \concat { \normal-text \smaller { \fontsize #-2 \rhythm { 4 }
      \char ##x2009 = \char ##x2009 67 } } \U g8 [ \U c16 \U g16 ] \U g4 \U f4
  ^\trill | % 1
  \U g8 [ \U c16 \U g16 ] \U g4 \U f4 ^\trill | % 2
  \U e16 [ \U f16 \U fis16 \U g16 ] \U g4 \U f4 ^\trill | % 3
  \U e16 [ \U f16 \U fis16 \U g16 ] \U g4 \U f4 ^\trill | % 4
  % Measure 5 starts after four 3/4 measures: 12 quarter notes at 67 bpm.
  \time 2/4 \slashedGrace { \U f8 } \U e8 [ \U d16 \U c16 ] \slashedGrace { \U e8
    } \U d8 [ \U c16 \U b16 ] | % 5
  \U c16 [ \U e16 \U c8 ] \clef "bass" \D c16 [ \D g16 \D bes8 ] | % 6
  \D bes4 \D a8 [ \D g16 \D f16 ] | % 7
  \D e16 [ \D c'16 \D g16 \D bes16 ] \slashedGrace { \U bes8 } \D a8 [ \D g16 \D
  f16 ] | % 8
  \D e4 \D d4 | % 9

  \barNumberCheck #10
  \U c4 r4 \bar "|."
}

PartPOneVoiceFive = \relative c' {
  \clef "bass" \time 3/4 \key c \major \D c8 [ \D e16 \D c16 ] \D d4 \D g,4 | % 1
  \D c8 [ \D e16 \D c16 ] \D d4 \D g,4 | % 2
  \D c4 \D b4 \D g4 | % 3
  \D c4 \D b4 \D g4 | % 4
  \time 2/4 \D c8 [ \D a8 ] \D f8 [ \D g8 ] | % 5
  \U c,8 [ \U c8 ] \D e8 [ \D c8 ] | % 6
  r8 \D f8 \U d8 [ \U bes8 ] | % 7
  \U c8 [ \U e,8 ] \U f4 | % 8
  \U g2 | % 9

  \barNumberCheck #10
  \U c,4 r4 \bar "|."
}


% The score definition
\score {
  <<
    \new PianoStaff <<
      \set PianoStaff.instrumentName = "Piano"
      \context Staff = "1" <<
        \mergeDifferentlyDottedOn
        \mergeDifferentlyHeadedOn
        \context Voice = "PartPOneVoiceOne" {
          \PartPOneVoiceOne
        }
      >>
      \context Staff = "2" <<
        \override Staff.BarLine.allow-span-bar = ##f
        \mergeDifferentlyDottedOn
        \mergeDifferentlyHeadedOn
        \context Voice = "PartPOneVoiceFive" {
          \PartPOneVoiceFive
        }
      >>
    >>
  >>
  \layout {}
  \midi { \tempo 4 = 67 }
}
