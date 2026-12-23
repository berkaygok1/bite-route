/**
 * Where everything in the restaurants stands. All numbers are fractions of the 2:3 restaurant art: x = middle, y = feet
 * (or the hanging point, see `origin`), h = height or w = width. src/tests/restaurantLayout.test.ts keeps the plan free of overlaps.
 *
 * Every storefront uses the same zones, so nothing covers anything else:
 *   wall row   left of the door, against the facade          customers  in front of the door, always free
 *   front row  the pavement below: left, centre and right (the right piece stays low, under the customers)
 */
export interface Spot { x: number; y: number; h?: number; w?: number; origin?: number; angle?: number }

/** the part of the art that every phone shows (the tallest one, 20.5:9, cuts the sides the most) */
export const VIEW = { x0: 0.114, x1: 0.886, bottom: 0.955 };

/** walk-in customers: they come from the right along the free lane and wait at the door */
export const CUSTOMERS = { h: 0.145, spots: [{ x: 0.656, y: 0.79 }, { x: 0.81, y: 0.79 }] };

/** pieces whose feet are above this line hang on the building instead of standing on the ground */
export const GROUND_Y = 0.525;

/** Italy, outside. One spot per option where the options differ in shape. */
export const OUTSIDE: Record<string, Spot | Spot[]> = {
  // on the building
  sign: { x: 0.5, y: 0.3, w: 0.36, origin: 0.5, angle: -6 }, // screwed onto the awning, painted along its slope
  lights: [{ x: 0.54, y: 0.36, w: 0.7, origin: 0.5, angle: -5 }, { x: 0.415, y: 0.52, h: 0.09 }, { x: 0.155, y: 0.89, h: 0.2 }], // string on the awning / two wall lanterns (see LANTERNS) / street lamp
  grand: [{ x: 0.435, y: 0.415, w: 0.46, origin: 0.5, angle: -5 }, { x: 0.35, y: 0.52, h: 0.15 }, { x: 0.435, y: 0.405, w: 0.46, origin: 0.5, angle: -5 }], // garland over the window / balloons tied to the arch / bow garland
  // wall row
  garden: [{ x: 0.24, y: 0.675, h: 0.198 }, { x: 0.24, y: 0.675, h: 0.198 }, { x: 0.24, y: 0.675, h: 0.168 }],
  oven: [{ x: 0.478, y: 0.675, h: 0.16 }, { x: 0.478, y: 0.675, h: 0.155 }, { x: 0.478, y: 0.675, h: 0.145 }],
  // terrace
  tables: { x: 0.31, y: 0.795, h: 0.1 },
  counter: { x: 0.502, y: 0.795, h: 0.1 },
  // front row
  plants: [{ x: 0.288, y: 0.94, h: 0.12 }, { x: 0.288, y: 0.94, h: 0.135 }, { x: 0.288, y: 0.94, h: 0.093 }],
  kitchen: [{ x: 0.482, y: 0.94, h: 0.1 }, { x: 0.482, y: 0.94, h: 0.11 }, { x: 0.482, y: 0.94, h: 0.068 }],
  fountain: { x: 0.735, y: 0.945, h: 0.135 },
};
/** the two wall lanterns: left of the window, and between the window and the door */
export const LANTERNS = [0.225, 0.603];

/** Italy, inside: back wall, side pieces, front pieces; the aisle to the kitchen door stays free for the host */
export const INSIDE: Record<string, Spot> = {
  chandelier: { x: 0.335, y: 0.255, w: 0.14, origin: 0 }, // a pair on the two middle beams (CHANDELIERS), on a chain from BEAM_Y
  painting: { x: 0.8, y: 0.375, h: 0.12 },
  piano: { x: 0.25, y: 0.575, h: 0.14 },
  jukebox: { x: 0.745, y: 0.575, h: 0.13 },
  aquarium: { x: 0.21, y: 0.755, h: 0.16 },
  cakes: { x: 0.77, y: 0.755, h: 0.15 },
  dining: { x: 0.26, y: 0.945, h: 0.18 },
  bar: { x: 0.745, y: 0.945, h: 0.18 },
};
export const CHANDELIERS = [0.335, 0.645];
export const BEAM_Y = 0.112;
export const HOST: Spot = { x: 0.495, y: 0.79, h: 0.17 };

/** the other countries: three pieces by the wall, two on the left of the pavement, low seating on the right */
export const COUNTRY: Record<string, Record<string, Spot>> = {
  usa: {
    palm: { x: 0.21, y: 0.675, h: 0.17 }, gumball: { x: 0.375, y: 0.675, h: 0.15 }, neon_post: { x: 0.51, y: 0.675, h: 0.15 },
    shake_cart: { x: 0.235, y: 0.945, h: 0.18 }, menu_board: { x: 0.47, y: 0.945, h: 0.17 }, patio: { x: 0.735, y: 0.945, h: 0.14 },
  },
  japan: {
    cherry: { x: 0.213, y: 0.685, h: 0.145 }, bonsai: { x: 0.374, y: 0.685, h: 0.1 }, stone_lantern: { x: 0.507, y: 0.685, h: 0.11 },
    display: { x: 0.235, y: 0.945, h: 0.17 }, basin: { x: 0.47, y: 0.945, h: 0.14 }, bench: { x: 0.735, y: 0.945, h: 0.14 },
  },
  turkey: {
    lamps: { x: 0.2, y: 0.685, h: 0.17 }, copper_jug: { x: 0.342, y: 0.685, h: 0.1 }, pomegranate: { x: 0.487, y: 0.685, h: 0.135 },
    simit_cart: { x: 0.235, y: 0.945, h: 0.17 }, bench: { x: 0.47, y: 0.945, h: 0.13 }, tea_table: { x: 0.735, y: 0.945, h: 0.105 },
  },
  mexico: {
    cactus: { x: 0.195, y: 0.68, h: 0.16 }, guitar: { x: 0.34, y: 0.68, h: 0.15 }, pinata: { x: 0.485, y: 0.68, h: 0.15 },
    elote_cart: { x: 0.235, y: 0.945, h: 0.16 }, fountain: { x: 0.47, y: 0.945, h: 0.19 }, sombrero_table: { x: 0.735, y: 0.945, h: 0.14 },
  },
  france: {
    bread: { x: 0.198, y: 0.675, h: 0.14 }, lamp: { x: 0.35, y: 0.675, h: 0.21 }, macarons: { x: 0.495, y: 0.675, h: 0.13 },
    flower_cart: { x: 0.235, y: 0.945, h: 0.155 }, bicycle: { x: 0.47, y: 0.945, h: 0.15 }, bistro: { x: 0.735, y: 0.945, h: 0.135 },
  },
  china: {
    lantern_post: { x: 0.212, y: 0.67, h: 0.16 }, lion: { x: 0.365, y: 0.67, h: 0.1 }, bamboo: { x: 0.5, y: 0.67, h: 0.13 },
    steamer_cart: { x: 0.235, y: 0.945, h: 0.165 }, fan: { x: 0.47, y: 0.945, h: 0.12 }, tea_table: { x: 0.735, y: 0.945, h: 0.135 },
  },
  india: {
    mango_tree: { x: 0.217, y: 0.675, h: 0.15 }, garland: { x: 0.455, y: 0.675, h: 0.155 },
    spice_cart: { x: 0.235, y: 0.945, h: 0.155 }, chai: { x: 0.47, y: 0.945, h: 0.17 }, elephant: { x: 0.68, y: 0.945, h: 0.14 }, lamp: { x: 0.83, y: 0.945, h: 0.14 },
  },
  brazil: { // these two facades end higher up, so there is a third row
    palm: { x: 0.225, y: 0.53, h: 0.18 }, surfboard: { x: 0.47, y: 0.53, h: 0.15 }, samba_drum: { x: 0.35, y: 0.7, h: 0.13 },
    fruit_stand: { x: 0.235, y: 0.945, h: 0.17 }, juice_cart: { x: 0.47, y: 0.945, h: 0.153 }, parasol: { x: 0.735, y: 0.945, h: 0.14 },
  },
  korea: {
    pine: { x: 0.23, y: 0.58, h: 0.14 }, lantern: { x: 0.47, y: 0.58, h: 0.16 }, stall: { x: 0.35, y: 0.75, h: 0.15 },
    kimchi_jars: { x: 0.235, y: 0.945, h: 0.15 }, drum: { x: 0.47, y: 0.945, h: 0.17 }, bench: { x: 0.735, y: 0.945, h: 0.125 },
  },
};

export const spotOf = (def: Spot | Spot[], option: number) => (Array.isArray(def) ? def[option] : def);
