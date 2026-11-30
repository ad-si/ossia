% ossia:notation=jianpu
\version "2.26.0"

% Based on the Peters edition as engraved by Philippe Hézaine for Mutopia.
% https://sca.uwaterloo.ca/Mutopia/cgibin/piece-info.cgi?id=647
% Mutopia-2007/02/11-647, © 2007 Philippe Hézaine, CC BY-SA 2.5.
% https://creativecommons.org/licenses/by-sa/2.5/
% Adapted for Ossia: modern LilyPond syntax, separate inner voice, numbered layout.
% The opening repeat is written out; the Peters edition fingering is omitted.

\header {
  title = "Melodie"
  subtitle = "Album für die Jugend, Op. 68 No. 1"
  composer = "Robert Schumann"
  copyright = "Philippe Hézaine / Mutopia, CC BY-SA 2.5 · Jianpu layout for Ossia"
  tagline = ##f
}

\paper {
  #(set-paper-size "a4")
  page-count = 1
  system-count = 5
  ragged-last-bottom = ##t
}

upper = \relative c'' {
  \clef treble
  \key c \major
  \time 4/4
  e4^\markup { \bold "pas vite" }( d c b |
  a8 c b d c4 \stemUp g) |
  \stemDown g'( f e c |
  b \stemUp <fis a> g) r |
  e'4( d c b |
  a8 c b d c4 \stemUp g) |
  \stemDown g'( f e c |
  b \stemUp <fis a> g) r |
  \stemDown d'^\markup { \italic "espressivo" }( c b) r |
  f'^\markup { \italic "espressivo" }( e d) r |
  a'^\markup { \italic "espressivo" }( g f e |
  d8 f e g
  f4. d8) |
  \stemDown <c e>4( d c b |
  a8 c b d c4 \stemUp g) |
  \stemDown a'( g <b, f'> <c e> |
  d8 f b, d c4) r4 |
  d^\markup { \italic "espressivo" }( c b) r4  |
  f'^\markup { \italic "espressivo" }( e d) r4 |
  a'^\markup { \italic "espressivo" }( g f e |
  d8 f e g
  f4. d8) |
  \stemDown <c e>4( d c b |
  a8 c b d c4 \stemUp g) |
  \stemDown a'( g <b, f'> <c e> |
  d8 f b, d c4) r4 | \bar "|."
}

lower = \relative c' {
  \clef treble
  \key c \major
  \time 4/4

  c8( g' f g e g c, e |
  f d g f e f e d) |
  e( g d g c, g' e g |
  d g c, d b d g,4) |
  c8( g' f g e g c, e |
  f d g f e f e d) |
  e( g d g c, g' e g |
  d g c, d b d g,4) |
  f'!8( g e g d g fis g) |
  d( g c, g' b, g' fis g) |
  f!( g e g d g c, g' |
  b, g' c, cis d4 g) |
  c,8( g' f g e g c, e |
  f d g f e f e c) |
  f( c' e, c' d, g c, g' |
  f a g f e g c, e) |
  f( g e g d g fis g) |
  d( g c, g' b, g' fis g) |
  f!( g e g d g c, g' |
  b, g' c, cis d4 g) |
  c,8( g' f g e g c, e |
  f d g f e f e c) |
  f( c' e, c' d, g c, g' |
  f a g f e g c,4) |
}

dynamics = {
  s1\p
  s1*9
  s4\> s2 s4\!
  s1*7
  s4\> s2 s4\!
  s1*5
}

inner = {
  s1 | s1 | s1 | s1 |
  s1 | s1 | s1 | s1 |
  s1 | s1 | s1 |
  s2 a'8 c'' b' d'' |
  s1 | s1 | s1 | s1 | s1 | s1 | s1 |
  s2 a'8 c'' b' d'' |
  s1 | s1 | s1 | s1 |
}

hands = \new PianoStaff <<
  \new Staff = "upper" <<
    \new Voice { \voiceOne \upper }
    \new Voice { \voiceTwo \inner }
  >>
  \new Dynamics \dynamics
  \new Staff = "lower" \lower
>>

\score {
  \hands
  \layout { }
  \midi { \tempo 4 = 60 }
}
