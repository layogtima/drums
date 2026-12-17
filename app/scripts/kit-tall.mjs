// The painted kit rearranged for a phone held upright, where fitting the whole width would leave every drum the
// size of a thumb. The drums keep their places; the cymbals close in over them, and the hi-hat stands over the snare.
// Each stand is a piece of the painting's own, moved with what it holds. In the painting's pixels (kit-shapes.ts).

/** The part of the moved painting that is shown: its left and top edge, and its size. */
export const frame = { x: 195, y: -142, w: 797, h: 884 };

/** How far each piece moves, and its name after that. `trim` keeps a sliver of somebody else's stand from coming along. */
export const moves = {
  ride: { by: [-60, -60] },
  crashL: { by: [75, -130] },
  crashR: { by: [75, -130] },
  hat: {
    by: [190, -40],
    name: [4, -92],
    trim: [
      0, 0, 185, 0, 185, 202, 200, 204, 215, 205, 240, 214, 260, 214, 260, 240, 200, 248, 186, 250, 170, 254, 150, 262, 150, 300, 0, 300,
    ],
  },
  hatPedal: {
    by: [95, 0],
    name: [18, -4],
    trim: [120, 600, 200, 600, 200, 690, 204, 700.5, 212, 709, 219, 720, 222, 742, 100, 742, 100, 645, 120, 645],
  },
  snare: { by: [0, 0], name: [-65, -6], trim: [217, 260, 436, 260, 436, 440, 203, 440, 203, 290, 217, 284] },
  floor: {
    by: [0, 0],
    name: [-45, 0],
    trim: [
      700, 270, 925, 270, 940, 294, 947, 300, 953, 306, 958, 314, 958, 340, 953, 350, 953, 568, 950, 572, 950, 600, 939, 600, 939, 574, 918,
      581, 894, 587, 865, 590.5, 812, 593.5, 790, 594, 750, 600, 700, 600,
    ],
  },
};

/** What stands behind it all: pieces of what is left of the painting once the drums are cut out. */
export const stands = [
  // The ride's arm, and its pole down behind the floor tom.
  { clip: [945, 218, 985, 218, 985, 276, 945, 276], by: [-60, 40] },
  { clip: [945, 218, 985, 218, 985, 276, 945, 276], by: [-60, -3] },
  { clip: [860, 112, 1060, 112, 1060, 276, 945, 276, 945, 215, 860, 150], by: [-60, -60] },
  // The crash's pole, down behind the hi-hat.
  { clip: [184, 256, 206, 256, 206, 440, 184, 440], by: [148, -325] },
  { clip: [184, 262, 206, 262, 206, 440, 184, 440], by: [148, -150] },
  // The hi-hat's bottom cymbal, and its stand down behind the snare.
  { clip: [100, 250, 150, 250, 150, 470, 100, 470], by: [190, -40] },
  {
    clip: [
      20, 185, 182, 185, 182, 235, 209, 232, 248, 200, 248, 238, 209, 246, 180, 251, 150, 256, 100, 256, 60, 250, 30, 244, 12, 238, 7, 232,
      10, 227, 20, 222,
    ],
    by: [190, -40],
  },
  // The snare's stand.
  {
    clip: [
      262, 434, 358, 434, 345, 470, 330, 480, 332, 560, 378, 650, 374, 666, 345, 666, 318, 630, 285, 622, 236, 642, 212, 642, 214, 612, 294,
      562, 296, 500, 288, 475,
    ],
    by: [0, 0],
  },
  // The floor tom's legs, the bass drum's spurs, and the mount between the toms.
  { clip: [698, 555, 725, 598, 760, 598, 752, 660, 724, 712, 698, 708], by: [0, 0] },
  { clip: [939, 596, 950, 596, 951, 625, 960, 650, 992, 700, 990, 720, 960, 720, 940, 650], by: [0, 0] },
  { clip: [355, 528, 392, 528, 392, 600, 355, 600], by: [0, 0] },
  { clip: [568, 150, 584, 150, 584, 300, 555, 300, 555, 250], by: [0, 0] },
  // The hi-hat pedal's heel.
  { clip: [160, 728, 226, 728, 226, 742, 160, 742], by: [95, 0] },
];
