(function () {
  "use strict";

  const CHORUS = [
    ["E4",1],["E4",1],["E4",2],
    ["E4",1],["E4",1],["E4",2],
    ["E4",1],["G4",1],["C4",1.5],["D4",0.5],
    ["E4",4],
    ["F4",1],["F4",1],["F4",1.5],["F4",0.5],
    ["F4",1],["E4",1],["E4",1],["E4",0.5],["E4",0.5],
    ["E4",1],["D4",1],["D4",1],["E4",1],
    ["D4",2],["G4",2],
    ["E4",1],["E4",1],["E4",2],
    ["E4",1],["E4",1],["E4",2],
    ["E4",1],["G4",1],["C4",1.5],["D4",0.5],
    ["E4",4],
    ["F4",1],["F4",1],["F4",1.5],["F4",0.5],
    ["F4",1],["E4",1],["E4",1],["E4",0.5],["E4",0.5],
    ["G4",1],["G4",1],["F4",1],["D4",1],
    ["C4",4]
  ];

  const VERSE = [
    ["G3",1],["E4",1],["D4",1],["C4",1],
    ["G3",3],["G3",0.5],["G3",0.5],
    ["G3",1],["E4",1],["D4",1],["C4",1],
    ["A3",4],
    ["A3",1],["F4",1],["E4",1],["D4",1],
    ["B3",4],
    ["G4",1],["G4",1],["F4",1],["D4",1],
    ["E4",4],
    ["G3",1],["E4",1],["D4",1],["C4",1],
    ["G3",4],
    ["G3",1],["E4",1],["D4",1],["C4",1],
    ["A3",3],["A3",1],
    ["A3",1],["F4",1],["E4",1],["D4",1],
    ["G4",1],["G4",1],["G4",1],["G4",1],
    ["A4",1],["G4",1],["F4",1],["D4",1],
    ["C4",4]
  ];

  const MERRY_CHRISTMAS = [
    ["G3",1],
    ["C4",1],["C4",0.5],["D4",0.5],["C4",0.5],["B3",0.5],
    ["A3",1],["A3",1],["A3",1],
    ["D4",1],["D4",0.5],["E4",0.5],["D4",0.5],["C4",0.5],
    ["B3",1],["G3",1],["G3",1],
    ["E4",1],["E4",0.5],["F4",0.5],["E4",0.5],["D4",0.5],
    ["C4",1],["A3",1],["G3",0.5],["G3",0.5],
    ["A3",1],["D4",1],["B3",1],["C4",2]
  ];

  const VERSE_CHORDS = ["C","C","C","F","F","G7","G7","C","C","C","C","F","F","G7","G7","C"];
  const CHORUS_CHORDS = ["C","C","C","C","F","C","D7","G7","C","C","C","C","F","C","G7","C"];
  const MERRY_CHORDS = ["C","C","F","G7","G7","C","Am","C"];
  const CHORDS = {
    C: ["C3","E3","G3"],
    F: ["F3","A3","C4"],
    G7: ["G2","B2","D3","F3"],
    D7: ["D3","F#3","A3","C4"],
    Am: ["A2","C3","E3"],
    Dm: ["D3","F3","A3"],
    Em: ["E3","G3","B3"]
  };

  const CHORUS_LYRICS = [
    [0,16,"Jingle bells, jingle bells, jingle all the way!"],
    [16,32,"Oh what fun it is to ride in a one-horse open sleigh, hey!"],
    [32,48,"Jingle bells, jingle bells, jingle all the way!"],
    [48,64,"Oh what fun it is to ride in a one-horse open sleigh!"]
  ];

  const VERSE_LYRICS = [
    [0,16,"Dashing through the snow, in a one-horse open sleigh,"],
    [16,32,"O'er the fields we go, laughing all the way!"],
    [32,48,"Bells on bob-tail ring, making spirits bright, what"],
    [48,64,"fun it is to laugh and sing a sleighing song tonight!"]
  ];

  const MERRY_LYRICS = [
    [0,7,"We wish you a Merry Christmas,"],
    [7,13,"We wish you a Merry Christmas,"],
    [13,19,"We wish you a Merry Christmas,"],
    [19,24,"and a Happy New Year!"]
  ];

  const NOTE_FREQ = {};
  const NOTE_NAMES = ["C","C#","D","D#","E","F","F#","G","G#","A","A#","B"];
  for (let oct = 1; oct <= 6; oct++) {
    for (let i = 0; i < NOTE_NAMES.length; i++) {
      const midi = (oct + 1) * 12 + i;
      NOTE_FREQ[NOTE_NAMES[i] + oct] = 440 * Math.pow(2, (midi - 69) / 12);
    }
  }

  function lyricFor(song, beat) {
    let lyrics;
    let b = beat;
    if (song === "merry") {
      lyrics = MERRY_LYRICS;
    } else if (song === "full" && beat < 64) {
      lyrics = VERSE_LYRICS;
    } else if (song === "full" && beat >= 64) {
      lyrics = CHORUS_LYRICS;
      b = beat - 64;
    } else {
      lyrics = CHORUS_LYRICS;
    }
    for (let i = 0; i < lyrics.length; i++) {
      if (b >= lyrics[i][0] && b < lyrics[i][1]) {
        return lyrics[i][2];
      }
    }
    return "";
  }

  window.WinterCard = window.WinterCard || {};
  window.WinterCard.MusicData = {
    CHORUS, VERSE, MERRY_CHRISTMAS,
    VERSE_CHORDS, CHORUS_CHORDS, MERRY_CHORDS, CHORDS,
    CHORUS_LYRICS, VERSE_LYRICS, MERRY_LYRICS,
    NOTE_FREQ, lyricFor
  };
})();
