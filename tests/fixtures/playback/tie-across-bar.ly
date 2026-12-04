\version "2.26.0"
% At 120 quarter notes per minute, each quarter lasts 0.5 seconds.
% The tied fourth and fifth quarters sound as one 1-second F4; the
% following G4, A4 and B4 begin at 2.5, 3 and 3.5 seconds.
music = { \time 4/4 \tempo 4 = 120 c'4 d'4 e'4 f'4 ~ | f'4 g'4 a'4 b'4 | }
\score { \new Staff \music \layout {} \midi {} }
