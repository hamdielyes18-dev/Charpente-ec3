// Bibliothèque de profilés (extraite de calculs_charpente_ec3.html, valeurs inchangées).
// Ordre d'affichage imposé : IPE, HEA, HEB, HEM, UPN, chaque famille par taille croissante.

// Profilés IPE : caractéristiques indicatives (catalogue usuel). À valider sur le catalogue fournisseur.
// h, b, tw, tf, r en mm ; A en cm² ; Iy en cm⁴ ; Wpl,y en cm³ ; m en kg/m
export const IPE = [
  { n:"IPE 80",  h:80,  b:46,  tw:3.8, tf:5.2,  r:5,  A:7.64, Iy:80.1,  Wpl:23.2,  m:6.0 },
  { n:"IPE 100", h:100, b:55,  tw:4.1, tf:5.7,  r:7,  A:10.3, Iy:171,   Wpl:39.4,  m:8.1 },
  { n:"IPE 120", h:120, b:64,  tw:4.4, tf:6.3,  r:7,  A:13.2, Iy:318,   Wpl:60.7,  m:10.4 },
  { n:"IPE 140", h:140, b:73,  tw:4.7, tf:6.9,  r:7,  A:16.4, Iy:541,   Wpl:88.3,  m:12.9 },
  { n:"IPE 160", h:160, b:82,  tw:5.0, tf:7.4,  r:9,  A:20.1, Iy:869,   Wpl:124,   m:15.8 },
  { n:"IPE 180", h:180, b:91,  tw:5.3, tf:8.0,  r:9,  A:23.9, Iy:1317,  Wpl:166,   m:18.8 },
  { n:"IPE 200", h:200, b:100, tw:5.6, tf:8.5,  r:12, A:28.5, Iy:1943,  Wpl:221,   m:22.4 },
  { n:"IPE 220", h:220, b:110, tw:5.9, tf:9.2,  r:12, A:33.4, Iy:2772,  Wpl:285,   m:26.2 },
  { n:"IPE 240", h:240, b:120, tw:6.2, tf:9.8,  r:15, A:39.1, Iy:3892,  Wpl:367,   m:30.7 },
  { n:"IPE 270", h:270, b:135, tw:6.6, tf:10.2, r:15, A:45.9, Iy:5790,  Wpl:484,   m:36.1 },
  { n:"IPE 300", h:300, b:150, tw:7.1, tf:10.7, r:15, A:53.8, Iy:8356,  Wpl:628,   m:42.2 },
  { n:"IPE 330", h:330, b:160, tw:7.5, tf:11.5, r:18, A:62.6, Iy:11770, Wpl:804,   m:49.1 },
  { n:"IPE 360", h:360, b:170, tw:8.0, tf:12.7, r:18, A:72.7, Iy:16270, Wpl:1019,  m:57.1 },
  { n:"IPE 400", h:400, b:180, tw:8.6, tf:13.5, r:21, A:84.5, Iy:23130, Wpl:1307,  m:66.3 },
  { n:"IPE 450", h:450, b:190, tw:9.4, tf:14.6, r:21, A:98.8, Iy:33740, Wpl:1702,  m:77.6 },
  { n:"IPE 500", h:500, b:200, tw:10.2,tf:16,   r:21, A:116,  Iy:48200, Wpl:2194,  m:90.7 },
  // IPE 80, 550, 600 : catalogue ArcelorMittal (programme de vente) ; recoupés sur plusieurs tables publiées.
  { n:"IPE 550", h:550, b:210, tw:11.1,tf:17.2, r:24, A:134,  Iy:67120, Wpl:2787,  m:106 },
  { n:"IPE 600", h:600, b:220, tw:12,  tf:19,   r:24, A:156,  Iy:92080, Wpl:3512,  m:122 }
];

// UPN : valeurs du catalogue ArcelorMittal (PROFIL_LAMINE_A_CHAUD.pdf), S235-S355.
// Iz, It en cm⁴ ; Iw en cm⁶ (catalogue). Profilés en U : méthode de flambement et de déversement à valider (voir courbeFl et courbeLT).
export const UPN = [
  { n:"UPN 50",  t:"UPN", h:50,  b:38,  tw:5.0,  tf:7.0,  r:7.0,  A:7.12,  Iy:26.4,  Wpl:13.1,  Iz:9.12,  It:1.12, Iw:30,     m:5.59 },
  { n:"UPN 65",  t:"UPN", h:65,  b:42,  tw:5.5,  tf:7.5,  r:7.5,  A:9.03,  Iy:57.5,  Wpl:21.7,  Iz:14.1,  It:1.61, Iw:80,     m:7.09 },
  { n:"UPN 80",  t:"UPN", h:80,  b:45,  tw:6.0,  tf:8.0,  r:8.0,  A:11.0,  Iy:106,   Wpl:32.3,  Iz:19.4,  It:2.20, Iw:180,    m:8.64 },
  { n:"UPN 100", t:"UPN", h:100, b:50,  tw:6.0,  tf:8.5,  r:8.5,  A:13.5,  Iy:206,   Wpl:49.0,  Iz:29.3,  It:2.81, Iw:410,    m:10.6 },
  { n:"UPN 120", t:"UPN", h:120, b:55,  tw:7.0,  tf:9.0,  r:9.0,  A:17.0,  Iy:364,   Wpl:72.6,  Iz:43.2,  It:4.15, Iw:900,    m:13.4 },
  { n:"UPN 140", t:"UPN", h:140, b:60,  tw:7.0,  tf:10.0, r:10.0, A:20.4,  Iy:605,   Wpl:103,   Iz:62.7,  It:5.68, Iw:1800,   m:16.0 },
  { n:"UPN 160", t:"UPN", h:160, b:65,  tw:7.5,  tf:10.5, r:10.5, A:24.0,  Iy:925,   Wpl:138,   Iz:85.3,  It:7.39, Iw:3260,   m:18.8 },
  { n:"UPN 180", t:"UPN", h:180, b:70,  tw:8.0,  tf:11.0, r:11.0, A:28.0,  Iy:1350,  Wpl:179,   Iz:114,   It:9.55, Iw:5570,   m:22.0 },
  { n:"UPN 200", t:"UPN", h:200, b:75,  tw:8.5,  tf:11.5, r:11.5, A:32.2,  Iy:1910,  Wpl:228,   Iz:148,   It:11.9, Iw:9070,   m:25.3 },
  { n:"UPN 220", t:"UPN", h:220, b:80,  tw:9.0,  tf:12.5, r:12.5, A:37.4,  Iy:2690,  Wpl:292,   Iz:197,   It:16.0, Iw:14600,  m:29.4 },
  { n:"UPN 240", t:"UPN", h:240, b:85,  tw:9.5,  tf:13.0, r:13.0, A:42.3,  Iy:3600,  Wpl:358,   Iz:248,   It:19.7, Iw:22100,  m:33.2 },
  { n:"UPN 260", t:"UPN", h:260, b:90,  tw:10.0, tf:14.0, r:14.0, A:48.3,  Iy:4820,  Wpl:442,   Iz:317,   It:25.5, Iw:33300,  m:37.9 },
  { n:"UPN 280", t:"UPN", h:280, b:95,  tw:10.0, tf:15.0, r:15.0, A:53.3,  Iy:6280,  Wpl:532,   Iz:399,   It:31.0, Iw:48500,  m:41.8 },
  { n:"UPN 300", t:"UPN", h:300, b:100, tw:10.0, tf:16.0, r:16.0, A:58.8,  Iy:8030,  Wpl:632,   Iz:495,   It:37.4, Iw:69100,  m:46.2 },
  { n:"UPN 320", t:"UPN", h:320, b:100, tw:14.0, tf:17.5, r:17.5, A:75.8,  Iy:10870, Wpl:826,   Iz:597,   It:66.7, Iw:96100,  m:59.5 },
  { n:"UPN 350", t:"UPN", h:350, b:100, tw:14.0, tf:16.0, r:16.0, A:77.3,  Iy:12840, Wpl:918,   Iz:570,   It:61.2, Iw:114000, m:60.6 },
  { n:"UPN 380", t:"UPN", h:380, b:102, tw:13.5, tf:16.0, r:16.0, A:80.4,  Iy:15760, Wpl:1010,  Iz:615,   It:59.1, Iw:146000, m:63.1 },
  { n:"UPN 400", t:"UPN", h:400, b:110, tw:14.0, tf:18.0, r:18.0, A:91.5,  Iy:20350, Wpl:1240,  Iz:846,   It:81.6, Iw:221000, m:71.8 }
];
// HE A, HE B, HE M : valeurs du catalogue ArcelorMittal (dimensions et valeurs statiques). Iz, It en cm⁴ ; Iw en cm⁶.
export const HE = [
  { n:"HEA 100", t:"HE", h:96, b:100, tw:5, tf:8, r:12, A:21.2, Iy:349.2, Wpl:83.01, Iz:133.8, It:5.24, Iw:2580, m:16.7 },
  { n:"HEB 100", t:"HE", h:100, b:100, tw:6, tf:10, r:12, A:26, Iy:449.5, Wpl:104.2, Iz:167.3, It:9.25, Iw:3380, m:20.4 },
  { n:"HEM 100", t:"HE", h:120, b:106, tw:12, tf:20, r:12, A:53.2, Iy:1143, Wpl:235.8, Iz:399.2, It:68.21, Iw:9930, m:41.8 },
  { n:"HEA 120", t:"HE", h:114, b:120, tw:5, tf:8, r:12, A:25.3, Iy:606.2, Wpl:119.5, Iz:230.9, It:5.99, Iw:6470, m:19.9 },
  { n:"HEB 120", t:"HE", h:120, b:120, tw:6.5, tf:11, r:12, A:34, Iy:864.4, Wpl:165.2, Iz:317.5, It:13.84, Iw:9410, m:26.7 },
  { n:"HEM 120", t:"HE", h:140, b:126, tw:12.5, tf:21, r:12, A:66.4, Iy:2018, Wpl:350.6, Iz:702.8, It:91.66, Iw:24790, m:52.1 },
  { n:"HEA 140", t:"HE", h:133, b:140, tw:5.5, tf:8.5, r:12, A:31.4, Iy:1033, Wpl:173.5, Iz:389.3, It:8.13, Iw:15060, m:24.7 },
  { n:"HEB 140", t:"HE", h:140, b:140, tw:7, tf:12, r:12, A:43, Iy:1509, Wpl:245.4, Iz:549.7, It:20.06, Iw:22480, m:33.7 },
  { n:"HEM 140", t:"HE", h:160, b:146, tw:13, tf:22, r:12, A:80.6, Iy:3291, Wpl:493.8, Iz:1144, It:120, Iw:54330, m:63.2 },
  { n:"HEA 160", t:"HE", h:152, b:160, tw:6, tf:9, r:15, A:38.8, Iy:1673, Wpl:245.1, Iz:615.6, It:12.19, Iw:31410, m:30.4 },
  { n:"HEB 160", t:"HE", h:160, b:160, tw:8, tf:13, r:15, A:54.3, Iy:2492, Wpl:354, Iz:889.2, It:31.24, Iw:47940, m:42.6 },
  { n:"HEM 160", t:"HE", h:180, b:166, tw:14, tf:23, r:15, A:97.1, Iy:5098, Wpl:674.6, Iz:1759, It:162.4, Iw:108100, m:76.2 },
  { n:"HEA 180", t:"HE", h:171, b:180, tw:6, tf:9.5, r:15, A:45.3, Iy:2510, Wpl:324.9, Iz:924.6, It:14.8, Iw:60210, m:35.5 },
  { n:"HEB 180", t:"HE", h:180, b:180, tw:8.5, tf:14, r:15, A:65.3, Iy:3831, Wpl:481.4, Iz:1363, It:42.16, Iw:93750, m:51.2 },
  { n:"HEM 180", t:"HE", h:200, b:186, tw:14.5, tf:24, r:15, A:113.3, Iy:7483, Wpl:883.4, Iz:2580, It:203.3, Iw:199300, m:88.9 },
  { n:"HEA 200", t:"HE", h:190, b:200, tw:6.5, tf:10, r:18, A:53.8, Iy:3692, Wpl:429.5, Iz:1336, It:20.98, Iw:108000, m:42.3 },
  { n:"HEB 200", t:"HE", h:200, b:200, tw:9, tf:15, r:18, A:78.1, Iy:5696, Wpl:642.5, Iz:2003, It:59.28, Iw:171100, m:61.3 },
  { n:"HEM 200", t:"HE", h:220, b:206, tw:15, tf:25, r:18, A:131.3, Iy:10640, Wpl:1135, Iz:3651, It:259.4, Iw:346300, m:103 },
  { n:"HEA 220", t:"HE", h:210, b:220, tw:7, tf:11, r:18, A:64.3, Iy:5410, Wpl:568.5, Iz:1955, It:28.46, Iw:193300, m:50.5 },
  { n:"HEB 220", t:"HE", h:220, b:220, tw:9.5, tf:16, r:18, A:91, Iy:8091, Wpl:827, Iz:2843, It:76.57, Iw:295400, m:71.5 },
  { n:"HEM 220", t:"HE", h:240, b:226, tw:15.5, tf:26, r:18, A:149.4, Iy:14600, Wpl:1419, Iz:5012, It:315.3, Iw:572700, m:117 },
  { n:"HEA 240", t:"HE", h:230, b:240, tw:7.5, tf:12, r:21, A:76.8, Iy:7763, Wpl:744.6, Iz:2769, It:41.55, Iw:328500, m:60.3 },
  { n:"HEB 240", t:"HE", h:240, b:240, tw:10, tf:17, r:21, A:106, Iy:11260, Wpl:1053, Iz:3923, It:102.7, Iw:486900, m:83.2 },
  { n:"HEM 240", t:"HE", h:270, b:248, tw:18, tf:32, r:21, A:199.6, Iy:24290, Wpl:2117, Iz:8153, It:627.9, Iw:1.152e+06, m:157 },
  { n:"HEA 260", t:"HE", h:250, b:260, tw:7.5, tf:12.5, r:24, A:86.8, Iy:10450, Wpl:919.8, Iz:3668, It:52.37, Iw:516400, m:68.2 },
  { n:"HEB 260", t:"HE", h:260, b:260, tw:10, tf:17.5, r:24, A:118.4, Iy:14920, Wpl:1283, Iz:5135, It:123.8, Iw:753700, m:93 },
  { n:"HEM 260", t:"HE", h:290, b:268, tw:18, tf:32.5, r:24, A:219.6, Iy:31310, Wpl:2524, Iz:10450, It:719, Iw:1.728e+06, m:172 },
  { n:"HEA 280", t:"HE", h:270, b:280, tw:8, tf:13, r:24, A:97.3, Iy:13670, Wpl:1112, Iz:4763, It:62.1, Iw:785400, m:76.4 },
  { n:"HEB 280", t:"HE", h:280, b:280, tw:10.5, tf:18, r:24, A:131.4, Iy:19270, Wpl:1534, Iz:6595, It:143.7, Iw:1.13e+06, m:103 },
  { n:"HEM 280", t:"HE", h:310, b:288, tw:18.5, tf:33, r:24, A:240.2, Iy:39550, Wpl:2966, Iz:13160, It:807.3, Iw:2.52e+06, m:189 },
  { n:"HEA 300", t:"HE", h:290, b:300, tw:8.5, tf:14, r:27, A:112.5, Iy:18260, Wpl:1383, Iz:6310, It:85.17, Iw:1.2e+06, m:88.3 },
  { n:"HEB 300", t:"HE", h:300, b:300, tw:11, tf:19, r:27, A:149.1, Iy:25170, Wpl:1869, Iz:8563, It:185, Iw:1.688e+06, m:117 },
  { n:"HEM 300", t:"HE", h:340, b:310, tw:21, tf:39, r:27, A:303.1, Iy:59200, Wpl:4078, Iz:19400, It:1408, Iw:4.386e+06, m:238 },
  { n:"HEA 320", t:"HE", h:310, b:300, tw:9, tf:15.5, r:27, A:124.4, Iy:22930, Wpl:1628, Iz:6985, It:108, Iw:1.512e+06, m:97.6 },
  { n:"HEB 320", t:"HE", h:320, b:300, tw:11.5, tf:20.5, r:27, A:161.3, Iy:30820, Wpl:2149, Iz:9239, It:225.1, Iw:2.069e+06, m:127 },
  { n:"HEM 320", t:"HE", h:359, b:309, tw:21, tf:40, r:27, A:312, Iy:68130, Wpl:4435, Iz:19710, It:1501, Iw:5.004e+06, m:245 },
  { n:"HEA 340", t:"HE", h:330, b:300, tw:9.5, tf:16.5, r:27, A:133.5, Iy:27690, Wpl:1850, Iz:7436, It:127.2, Iw:1.824e+06, m:105 },
  { n:"HEB 340", t:"HE", h:340, b:300, tw:12, tf:21.5, r:27, A:170.9, Iy:36660, Wpl:2408, Iz:9690, It:257.2, Iw:2.454e+06, m:134 },
  { n:"HEM 340", t:"HE", h:377, b:309, tw:21, tf:40, r:27, A:315.8, Iy:76370, Wpl:4718, Iz:19710, It:1506, Iw:5.584e+06, m:248 },
  { n:"HEA 360", t:"HE", h:350, b:300, tw:10, tf:17.5, r:27, A:142.8, Iy:33090, Wpl:2088, Iz:7887, It:148.8, Iw:2.177e+06, m:112 },
  { n:"HEB 360", t:"HE", h:360, b:300, tw:12.5, tf:22.5, r:27, A:180.6, Iy:43190, Wpl:2683, Iz:10140, It:292.5, Iw:2.883e+06, m:142 },
  { n:"HEM 360", t:"HE", h:395, b:308, tw:21, tf:40, r:27, A:318.8, Iy:84870, Wpl:4989, Iz:19520, It:1507, Iw:6.137e+06, m:250 },
  { n:"HEA 400", t:"HE", h:390, b:300, tw:11, tf:19, r:27, A:159, Iy:45070, Wpl:2562, Iz:8564, It:189, Iw:2.942e+06, m:125 },
  { n:"HEB 400", t:"HE", h:400, b:300, tw:13.5, tf:24, r:27, A:197.8, Iy:57680, Wpl:3232, Iz:10820, It:355.7, Iw:3.817e+06, m:155 },
  { n:"HEM 400", t:"HE", h:432, b:307, tw:21, tf:40, r:27, A:325.8, Iy:104100, Wpl:5571, Iz:19340, It:1515, Iw:7.41e+06, m:256 },
  { n:"HEA 450", t:"HE", h:440, b:300, tw:11.5, tf:21, r:27, A:178, Iy:63720, Wpl:3216, Iz:9465, It:243.8, Iw:4.148e+06, m:140 },
  { n:"HEB 450", t:"HE", h:450, b:300, tw:14, tf:26, r:27, A:218, Iy:79890, Wpl:3982, Iz:11720, It:440.5, Iw:5.258e+06, m:171 },
  { n:"HEM 450", t:"HE", h:478, b:307, tw:21, tf:40, r:27, A:335.4, Iy:131500, Wpl:6331, Iz:19340, It:1529, Iw:9.251e+06, m:263 },
  { n:"HEA 500", t:"HE", h:490, b:300, tw:12, tf:23, r:27, A:197.5, Iy:86970, Wpl:3949, Iz:10370, It:309.3, Iw:5.643e+06, m:155 },
  { n:"HEB 500", t:"HE", h:500, b:300, tw:14.5, tf:28, r:27, A:238.6, Iy:107200, Wpl:4815, Iz:12620, It:538.4, Iw:7.018e+06, m:187 },
  { n:"HEM 500", t:"HE", h:524, b:306, tw:21, tf:40, r:27, A:344.3, Iy:161900, Wpl:7094, Iz:19150, It:1539, Iw:1.119e+07, m:270 },
  { n:"HEA 550", t:"HE", h:540, b:300, tw:12.5, tf:24, r:27, A:211.8, Iy:111900, Wpl:4622, Iz:10820, It:351.5, Iw:7.189e+06, m:166 },
  { n:"HEB 550", t:"HE", h:550, b:300, tw:15, tf:29, r:27, A:254.1, Iy:136700, Wpl:5591, Iz:13080, It:600.3, Iw:8.856e+06, m:199 },
  { n:"HEM 550", t:"HE", h:572, b:306, tw:21, tf:40, r:27, A:354.4, Iy:198000, Wpl:7933, Iz:19160, It:1554, Iw:1.352e+07, m:278 },
  { n:"HEA 600", t:"HE", h:590, b:300, tw:13, tf:25, r:27, A:226.5, Iy:141200, Wpl:5350, Iz:11270, It:397.8, Iw:8.978e+06, m:178 },
  { n:"HEB 600", t:"HE", h:600, b:300, tw:15.5, tf:30, r:27, A:270, Iy:171000, Wpl:6425, Iz:13530, It:667.2, Iw:1.097e+07, m:212 },
  { n:"HEM 600", t:"HE", h:620, b:305, tw:21, tf:40, r:27, A:363.7, Iy:237400, Wpl:8772, Iz:18980, It:1564, Iw:1.591e+07, m:285 },
  { n:"HEA 650", t:"HE", h:640, b:300, tw:13.5, tf:26, r:27, A:241.6, Iy:175200, Wpl:6136, Iz:11720, It:448.3, Iw:1.103e+07, m:190 },
  { n:"HEB 650", t:"HE", h:650, b:300, tw:16, tf:31, r:27, A:286.3, Iy:210600, Wpl:7320, Iz:13980, It:739.2, Iw:1.336e+07, m:225 },
  { n:"HEM 650", t:"HE", h:668, b:305, tw:21, tf:40, r:27, A:373.7, Iy:281700, Wpl:9657, Iz:18980, It:1579, Iw:1.865e+07, m:293 },
  { n:"HEA 700", t:"HE", h:690, b:300, tw:14.5, tf:27, r:27, A:260.5, Iy:215300, Wpl:7032, Iz:12180, It:513.9, Iw:1.335e+07, m:204 },
  { n:"HEB 700", t:"HE", h:700, b:300, tw:17, tf:32, r:27, A:306.4, Iy:256900, Wpl:8327, Iz:14440, It:830.9, Iw:1.606e+07, m:241 },
  { n:"HEM 700", t:"HE", h:716, b:304, tw:21, tf:40, r:27, A:383, Iy:329300, Wpl:10540, Iz:18800, It:1589, Iw:2.14e+07, m:301 },
  { n:"HEA 800", t:"HE", h:790, b:300, tw:15, tf:28, r:30, A:285.8, Iy:303400, Wpl:8699, Iz:12640, It:596.9, Iw:1.829e+07, m:224 },
  { n:"HEB 800", t:"HE", h:800, b:300, tw:17.5, tf:33, r:30, A:334.2, Iy:359100, Wpl:10230, Iz:14900, It:946, Iw:2.184e+07, m:262 },
  { n:"HEM 800", t:"HE", h:814, b:303, tw:21, tf:40, r:30, A:404.3, Iy:442600, Wpl:12490, Iz:18630, It:1646, Iw:2.778e+07, m:317 },
  { n:"HEA 900", t:"HE", h:890, b:300, tw:16, tf:30, r:30, A:320.5, Iy:422100, Wpl:10810, Iz:13550, It:736.8, Iw:2.496e+07, m:252 },
  { n:"HEB 900", t:"HE", h:900, b:300, tw:18.5, tf:35, r:30, A:371.3, Iy:494100, Wpl:12580, Iz:15820, It:1137, Iw:2.946e+07, m:291 },
  { n:"HEM 900", t:"HE", h:910, b:302, tw:21, tf:40, r:30, A:423.6, Iy:570400, Wpl:14440, Iz:18450, It:1671, Iw:3.475e+07, m:333 },
  // HE 1000 : dimensions, A, Iy, Iz, Wpl,y et masse du catalogue ArcelorMittal ; It et Iw calculés (formule des parois
  // calée sur les HE 900 du catalogue ; Iw = Iz·(h − tf)²/4) — À vérifier sur le catalogue.
  { n:"HEA 1000", t:"HE", h:990, b:300, tw:16.5, tf:31, r:30, A:346.8, Iy:553800, Wpl:12820, Iz:14000, It:829, Iw:3.22e+07, m:272 },
  { n:"HEB 1000", t:"HE", h:1000, b:300, tw:19, tf:36, r:30, A:400, Iy:644700, Wpl:14860, Iz:16280, It:1261, Iw:3.78e+07, m:314 },
  { n:"HEM 1000", t:"HE", h:1008, b:302, tw:21, tf:40, r:30, A:444.2, Iy:722300, Wpl:16570, Iz:18460, It:1704, Iw:4.32e+07, m:349 }
];
export const FAMILLES = ["IPE", "HEA", "HEB", "HEM", "UPN"];
export function famille(p) { return p.t === "UPN" ? "UPN" : p.n.split(" ")[0]; }
export function taille(p) { return parseInt(p.n.split(" ")[1], 10); }
export const PROFILS = [...IPE, ...UPN, ...HE].sort((x, y) =>
  FAMILLES.indexOf(famille(x)) - FAMILLES.indexOf(famille(y)) || taille(x) - taille(y));

