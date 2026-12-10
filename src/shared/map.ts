// How the maps lie flat: thousandths of a degree, squeezed east to west to suit the Holy Land

const squeeze = Math.cos((33 * Math.PI) / 180);

/** a degree north to south on the map */
export const degree = 1000;

/** where a place falls on the map, right and down */
export const flat = (lat: number, lon: number): [number, number] => [
    Math.round(lon * degree * squeeze),
    Math.round(-lat * degree),
];
