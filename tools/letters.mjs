// EURO HAUS letterforms redrawn from the company's logo, in a 500-unit space.
import fs from 'fs';import sharp from 'sharp';
const L=JSON.parse(fs.readFileSync('src/logo.json'));
const px={ // coordinates measured on a 2.8x enlargement of the original artwork
E:'M100 480L380 480L363 549L171 549L141 667L331 667L314 737L32 737ZM181 578L313 578L297 639L164 639Z',
U:'M400 480L484 480L441 639Q437 657 455 657L584 657Q600 657 604 641L634 480L718 480L676 668Q660 737 590 737L395 737Q333 737 348 670Z',
R:'M732 480L958 480Q1036 480 1022 545L1016 572Q1000 640 930 651L1004 737L900 737L790 606L752 737L664 737ZM806 555L793 592L912 592Q930 592 934 574Q937 555 920 555Z',
O:'M1135 480L1322 480Q1396 480 1379 552L1346 676Q1328 742 1256 742L1066 742Q994 742 1011 672L1044 546Q1062 480 1135 480ZM1137 553Q1124 553 1121 565L1096 657Q1094 667 1105 667L1257 667Q1269 667 1272 655L1296 563Q1298 553 1288 553Z',
H:'M95 783L181 783L159 866L302 866L324 783L409 783L345 1028L259 1028L282 940L138 940L116 1028L32 1028Z',
A:'M557 783L661 783L722 1028L625 1028L618 988L513 988L560 925L604 925L586 862L455 1028L357 1028Z',
U2:'M780 783L865 783L823 933Q819 951 837 951L954 951Q970 951 974 935L1003 783L1088 783L1046 962Q1030 1028 960 1028L783 1028Q718 1028 735 962Z',
S:'M1166 783L1336 783Q1390 783 1380 828L1376 845L1187 845Q1168 845 1164 860Q1161 875 1178 875L1306 875Q1374 875 1360 936L1354 960Q1338 1028 1268 1028L1094 1028Q1046 1028 1053 985L1058 965L1246 965Q1266 965 1270 950Q1273 935 1255 935L1130 935Q1066 935 1078 880L1088 846Q1104 783 1166 783Z'};
const map=(d,f)=>{let i=0,x;return d.replace(/-?\d+(\.\d+)?/g,n=>{const v=+n;const r=i++%2===0?(x=v,f(v,0)[0]):f(x,v)[1];return +r.toFixed(2)})};
const base=(x,y)=>[x/2.8,(y-451)/2.8+190];
const stacked=Object.entries(px).map(([k,d])=>({k:k[0],d:map(d,base)}));
const row2=(x,y)=>[(x-32)/2.8*1.045+11+500+8,(y-783)/2.8*1.045+200.4]; // HAUS set after EURO, optical size matched
const wide=Object.entries(px).map(([k,d],i)=>({k:k[0],d:map(d,i<4?base:row2)}));
const LS=1.586,lx=(x,y)=>[(x-13)*LS+138,(y-182)*LS+186];
const out={lines:L.lines.map(l=>({d:l.d})),stacked,wide,wideLines:L.lines.map(l=>({d:map(l.d,lx)}))};
// potrace emits absolute commands with commas; normalise for consumers
fs.writeFileSync('src/logo.json',JSON.stringify(out));
const g=`<linearGradient id="g" gradientUnits="userSpaceOnUse" x1="140" x2="900" y1="0" y2="0"><stop offset="0" stop-color="#f7941e"/><stop offset=".45" stop-color="#f15a24"/><stop offset=".75" stop-color="#ed1c24"/></linearGradient>`;
const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 10 1030 300"><defs>${g}</defs><rect y="10" width="1030" height="300" fill="#121015"/><path fill-rule="evenodd" fill="#f2efe4" d="${wide.map(w=>w.d).join(' ')}"/><path fill="url(#g)" d="${out.wideLines.map(w=>w.d).join(' ')}"/></svg>`;
await sharp(Buffer.from(svg),{density:110}).png().toFile(process.argv[2]);
// plate / caliper artwork that replaces the sample model's texture
const plate=`<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="256" viewBox="0 0 1024 256"><defs>${g}</defs><rect width="1024" height="256" fill="#000"/><g transform="translate(118 18) scale(.78)"><path fill-rule="evenodd" fill="#fff" d="${wide.map(w=>w.d).join(' ')}"/><path fill="url(#g)" d="${out.wideLines.map(w=>w.d).join(' ')}"/></g></svg>`;
await sharp(Buffer.from(plate)).png().toFile('assets-src/plate.png');
