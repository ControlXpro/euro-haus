// Every fact here comes from the company's own site, LINE profile or Facebook pages.
export const CONTACT = {
  line: 'https://line.me/R/ti/p/%40euro_haus', tel: 'tel:+66892277756', mail: 'mailto:eurohaus.motorsport@gmail.com',
  map: 'https://www.google.com/maps/search/?api=1&query=13.745126612394696%2C100.60287977937622',
};
export const PAINTS = [
  ['Haus orange', '#ff4f0f'], ['SVJ bronze', '#a8683a'], ['Cullinan blue', '#1a1c8a'], ['Rosso', '#c20a0e'],
  ['Shutter ivory', '#d6d1bf'], ['Monsoon grey', '#6f757c'], ['Soi black', '#08080a'],
];
// Wheel configurator. Finish values: colour, metalness, roughness, then an optional second colour for the spoke sides (machined look).
export const WHEELS = {
  shape: [['SVJ forged', 'stock'], ['Five spoke', 'five'], ['Twin five', 'twin'], ['Ten spoke', 'ten'], ['Split seven', 'split'], ['Y ten', 'wye'], ['Cross mesh', 'mesh'], ['Turbine', 'turbine'], ['Blade nine', 'blade'], ['Multi spoke', 'multi'], ['Monoblock', 'mono'], ['Aero disc', 'aero']],
  centre: [['Five bolt', 'bolts'], ['Centre lock', 'lock'], ['Smooth cover', 'cover']],
  face: [['Gunmetal', '#8b8c92', 1, .30], ['Satin black', '#141416', .55, .42], ['Gloss black', '#060607', .3, .08], ['Hyper silver', '#d3d5d9', 1, .24], ['Polished', '#f4f4f4', 1, .06], ['Bronze', '#8d5c33', 1, .30], ['Champagne gold', '#cfa968', 1, .26], ['Copper', '#c9693c', 1, .22], ['Shutter ivory', '#e6e1d0', .05, .30], ['Haus orange', '#ff4a0c', .25, .26], ['Rosso', '#b3090d', .45, .24], ['Midnight blue', '#16235e', .7, .24], ['Machined black', '#f0f0f0', 1, .16, '#0a0a0b'], ['Machined grey', '#f0f0f0', 1, .16, '#3b3d42']],
  lip: [['Bright', '#e2e2e5', 1, .12], ['Same as face', null], ['Black', '#0a0a0b', .4, .2], ['Bronze', '#8d5c33', 1, .22], ['Gold', '#d2a75c', 1, .18], ['Haus orange', '#ff4a0c', .25, .24]],
  size: [['19 / 20 inch', 19, 20], ['20 / 21 inch', 20, 21], ['21 / 22 inch', 21, 22], ['22 / 23 inch', 22, 23]],
  profile: [['Flat face', 'flat'], ['Concave', 'concave'], ['Deep concave', 'deep'], ['Deep dish', 'dish']],
  caliper: [['Haus orange', '#ff4a0c'], ['Rosso', '#c60a10'], ['Giallo', '#f4c20a'], ['Acid green', '#8fce1c'], ['Blu', '#1244c9'], ['Ivory', '#e9e4d3'], ['Bronze', '#8d5c33'], ['Black', '#0c0c0d']],
  tyre: [['White letters', 'letters', '#ffffff'], ['Orange letters', 'letters', '#ff5a14'], ['White ring', 'ring', '#f1eee2'], ['Red ring', 'ring', '#d5121a'], ['Blackwall', 'plain', '#000000']],
  height: [['Factory', 0], ['Lowered', .022], ['Slammed', .046]],
  track: [['Tucked', -.014], ['Flush', 0], ['Wide', .022]],
};
export const WHEEL_START = { shape: 0, centre: 0, face: 0, lip: 1, size: 1, profile: 1, caliper: 0, tyre: 0, height: 0, track: 1 };
// make, the models we list parts for, then the 3D car: a file in models/makes plus its name, or a covered car of the right size
export const MARQUES = [
  ['Audi', ['A5', 'A7', 'R8', 'TT / TTS Mk2', 'Q5'], 'audi', 'Audi RS5'],
  ['BMW', ['1 Series', '2 Series', '3 Series', '4 Series', '5 Series', '6 Series', 'X3', 'X4', 'X5', 'X6', 'X7', 'Z4', 'M2', 'M3', 'M4', 'M6'], 'bmw', 'BMW M2'],
  ['Mercedes-Benz', ['A-Class', 'C-Class', 'E-Class', 'S-Class', 'CLA', 'CLS', 'CLK', 'SLK', 'CL', 'GLA', 'GLC', 'GLE', 'ML', 'G-Class', 'V-Class', 'AMG GT'], 'mercedes', 'Mercedes-AMG GT'],
  ['Porsche', ['718 Boxster', 'Cayman 718 / 981', 'Carrera 991 / 997', 'Panamera 970 / 971', 'Cayenne 957 / 958', 'Macan S'], { cover: 'cover', size: [1.88, 1.31, 4.55] }],
  ['Lamborghini', ['Gallardo', 'Huracán', 'Aventador'], 'svj', 'Aventador SVJ'],
  ['Ferrari', ['458', '488'], { cover: 'cover-mid', size: [1.98, 1.21, 4.60] }],
  ['McLaren', ['570S', '720S'], 'mclaren', 'McLaren 570S'],
  ['Range Rover', ['Evoque', 'Sport', 'Vogue'], 'rangerover', 'Range Rover Evoque'],
  ['Volkswagen', ['Golf R20', 'Scirocco'], 'vw', 'VW Scirocco widebody'],
  ['MINI', ['F56', 'F57'], 'mini', 'MINI Countryman'],
  ['Toyota & Lexus', ['Alphard', 'Vellfire', 'Harrier', 'Lexus NX'], 'toyota', 'Lexus RX 450h'],
  ['Ford', ['Mustang EcoBoost'], { cover: 'cover', size: [1.92, 1.38, 4.79] }],
  ['Tesla', ['Model 3'], 'tesla', 'Tesla Model 3'],
];
export const BUILDS = [
  { img: 'img/ferrari488.webp', car: 'Ferrari 488 Spider', part: 'Novitec aero' },
  { img: 'img/evoque.webp', car: 'Range Rover Evoque', part: 'Hamann widebody' },
  { img: 'img/mclaren570s.webp', car: 'McLaren 570S', part: 'Novitec carbon' },
  { img: 'img/g32.webp', car: 'BMW 6 Series G32', part: 'Front lip' },
  { img: 'img/macan.webp', car: 'Porsche Macan S', part: 'TECHART Magnum bumper' },
  { img: 'img/x6.webp', car: 'BMW X6 G06', part: 'X6M bumper kit' },
  { img: 'img/cayman.webp', car: 'Porsche 718 Cayman', part: 'Rear wing and diffuser' },
  { img: 'img/mini.webp', car: 'MINI F56', part: 'Bumper kit' },
  { img: 'img/cayenne.webp', car: 'Porsche Cayenne 958', part: 'Hamann Guardian widebody' },
  { img: 'img/haus.webp', car: 'Aventador and Cullinan', part: 'Outside the Haus' },
];
