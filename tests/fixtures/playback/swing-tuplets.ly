\version "2.26.0"
upperMusic = \relative c'' {
  \time 4/4
  % At 120 bpm each measure lasts 2 seconds; the third measure's e is at 5s,
  % and the seventh measure's tuplet c begins at 13s.
  \tuplet 3/2 { c4 c8 c4 c8 } e4 d8 c8 |
  c4 a8 g8 r2 |
  \tuplet 3/2 { c4 c8 c4 c8 } e4 d8 c8 |
  c8 a8 g8 a8 \tuplet 3/2 { g4 g8 } g4 |
  r2 r8 a8 g8 f8 |
  e4 d8 c8 r4. g'8 |
  e8 d8 d8 c8 \tuplet 3/2 { c4 c8 } b4 |
}
lowerMusic = {
  c,,8 g,8 c8 e8 g8 e8 c8 g,8 |
  a,,8 c8 e8 g8 e8 c8 a,8 e8 |
  a,,8 c8 e8 c8 e8 c8 a,8 c8 |
  d,8 f,8 a,8 c8 a,8 f,8 d,8 f,8 |
  g,,8 b,8 d8 f8 d8 b,8 g,8 b,8 |
  c,,8 e,8 g,8 b,8 g,8 e,8 c,8 e,8 |
  f,,8 a,8 c8 e8 c8 a,8 f,8 a,8 |
}
\score {
  \new PianoStaff <<
    \new Staff { \tempo 4 = 120 \upperMusic }
    \new Staff { \clef bass \lowerMusic }
  >>
  \layout { }
  \midi { }
}
