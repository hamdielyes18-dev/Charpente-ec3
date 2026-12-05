// Généré à partir de calculs_charpente_ec3.html : script d'origine inchangé (lignes 329-1271).
window.initEc3 = function initEc3() {
// ============ DONNÉES ============
// Profilés IPE : caractéristiques indicatives (catalogue usuel). À valider sur le catalogue fournisseur.
// h, b, tw, tf, r en mm ; A en cm² ; Iy en cm⁴ ; Wpl,y en cm³ ; m en kg/m
const IPE = [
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
  { n:"IPE 500", h:500, b:200, tw:10.2,tf:16,   r:21, A:116,  Iy:48200, Wpl:2194,  m:90.7 }
];

// UPN : valeurs du catalogue ArcelorMittal (PROFIL_LAMINE_A_CHAUD.pdf), S235-S355.
// Iz, It en cm⁴ ; Iw en cm⁶ (catalogue). Profilés en U : méthode de flambement et de déversement à valider (voir courbeFl et courbeLT).
const UPN = [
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
const HE = [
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
  { n:"HEM 900", t:"HE", h:910, b:302, tw:21, tf:40, r:30, A:423.6, Iy:570400, Wpl:14440, Iz:18450, It:1671, Iw:3.475e+07, m:333 }
];
const FAMILLES = ["IPE", "HEA", "HEB", "HEM", "UPN"];
function famille(p) { return p.t === "UPN" ? "UPN" : p.n.split(" ")[0]; }
function taille(p) { return parseInt(p.n.split(" ")[1], 10); }
const PROFILS = [...IPE, ...UPN, ...HE].sort((x, y) =>
  FAMILLES.indexOf(famille(x)) - FAMILLES.indexOf(famille(y)) || taille(x) - taille(y));

// Boulons : aire résistante As (mm²), diamètre d, trou d0 = d + 2 mm
const BOLT = { 12:{As:84.3,d:12}, 16:{As:157,d:16}, 20:{As:245,d:20}, 24:{As:353,d:24} };
const FUB = { "4.6":400, "8.8":800, "10.9":1000 };
const ALPHA_V = { "4.6":0.6, "8.8":0.6, "10.9":0.5 };

// Coefficients de courbe de flambement (EN 1993-1-1 Tab. 6.1)
const ALPHA = { a0:0.13, a:0.21, b:0.34, c:0.49, d:0.76 };

// Neige (EN 1991-1-3, annexe nationale) : sk0 par zone, kN/m², altitude ≤ 200 m
const SK0 = { A1:0.45, A2:0.45, B1:0.55, B2:0.55, C1:0.65, C2:0.65, D:0.90, E:1.40 };
// Vent : vb,0 par région (m/s) et paramètres de terrain (z0 en m, zmin en m)
const VB0 = { 1:22, 2:24, 3:26, 4:28 };
const TERRAIN = { "0":[0.005,1], "II":[0.05,2], "IIIa":[0.2,5], "IIIb":[0.5,9], "IV":[1,15] };

const E = 210000, G = 81000, GM0 = 1.0, GM1 = 1.0, GM2 = 1.25;
const $ = id => document.getElementById(id);
const fmt = (x, d = 1) => Number(x).toLocaleString("fr-FR", { minimumFractionDigits:d, maximumFractionDigits:d });

// ============ REMPLISSAGE ============
document.querySelectorAll("select[data-fill]").forEach(sel => {
  PROFILS.forEach((p, i) => {
    const o = document.createElement("option");
    o.value = i; o.textContent = p.n;
    if (p.n === (sel.id === "p-profil" ? "IPE 300" : "IPE 200")) o.selected = true;
    sel.appendChild(o);
  });
});

// ============ UTILITAIRES DE CALCUL ============
// Caractéristiques géométriques (mm) d'un profilé I, formules approchées
function geo(p) {
  if (p.Iz !== undefined) return { Iz: p.Iz * 1e4, It: p.It * 1e4, Iw: p.Iw * 1e6 }; // valeurs du catalogue (UPN)
  const h = p.h, b = p.b, tw = p.tw, tf = p.tf;
  const Iz = 2 * tf * b ** 3 / 12 + (h - 2 * tf) * tw ** 3 / 12;   // mm⁴
  const It = (2 * b * tf ** 3 + (h - 2 * tf) * tw ** 3) / 3;      // mm⁴ (approché, plutôt faible → conservateur)
  const Iw = Iz * ((h - tf) / 2) ** 2;                             // mm⁶
  return { Iz, It, Iw };
}

// Courbe de flambement selon EN 1993-1-1 Tab. 6.2, profilés I laminés
function courbeFl(p, axe) {
  // Profilé en U : le tableau 6.2 ne le couvre pas ; courbe c retenue par prudence (à valider)
  if (p.t === "UPN") return "c";
  if (p.h / p.b > 1.2) {
    if (p.tf <= 40) return axe === "y" ? "a" : "b";
    if (p.tf <= 100) return axe === "y" ? "b" : "c";
    return "d";
  }
  if (p.tf <= 100) return axe === "y" ? "b" : "c";
  return "d";
}

// Courbe de déversement selon EN 1993-1-1 Tab. 6.5 (profilés laminés)
function courbeLT(p) {
  // Profilé en U : courbe c retenue par prudence (à valider)
  if (p.t === "UPN") return "c";
  return (p.h / p.b) <= 2 ? "b" : "c";
}

// Coefficient de réduction au déversement, méthode générale EC3 §6.3.2.2 (éq. 6.57)
function chiLT(lam, alpha) {
  const lam0 = 0.4, beta = 0.75;
  if (lam <= lam0) return 1;
  const phi = 0.5 * (1 + alpha * (lam - lam0) + beta * lam * lam);
  const chi = 1 / (phi + Math.sqrt(Math.max(phi * phi - beta * lam * lam, 0)));
  return Math.min(chi, 1, 1 / (lam * lam));
}

// Coefficient de flambement EC3 §6.3.1.2
function chiFl(lam, alpha) {
  if (lam <= 0.2) return 1;
  const phi = 0.5 * (1 + alpha * (lam - 0.2) + lam * lam);
  return Math.min(1, 1 / (phi + Math.sqrt(Math.max(phi * phi - lam * lam, 0))));
}

// Surcharge de neige d'altitude (annexe nationale), A en m
function deltaS(zone, A) {
  if (A <= 200) return 0;
  if (zone === "E") {
    if (A <= 500) return 1.5 * A / 1000 - 0.30;
    if (A <= 1000) return 3.5 * A / 1000 - 1.30;
    return 7.0 * A / 1000 - 4.80;
  }
  if (A <= 500) return A / 1000 - 0.20;
  if (A <= 1000) return 1.5 * A / 1000 - 0.45;
  return 3.5 * A / 1000 - 2.45;
}

// Coefficient d'exposition ce(z), EN 1991-1-4 (éq. 4.7, à vérifier dans le texte)
function coefExpo(z, cat) {
  const [z0, zmin] = TERRAIN[cat];
  const zz = Math.max(z, zmin);
  const kr = 0.19 * Math.pow(z0 / 0.05, 0.07);
  const ln = Math.log(zz / z0);
  return kr * kr * ln * (7 + ln);
}

// Rendu générique : lignes [nom, sollicitation, résistance, taux]
function ligne(nom, sol, res, taux) {
  const ok = taux <= 1, pct = Math.min(taux * 100, 100);
  return `<tr><td>${nom}</td><td class="num">${sol}</td><td class="num">${res}</td>
    <td class="num"><strong>${fmt(taux * 100, 0)} %</strong></td>
    <td style="min-width:110px"><div class="bar"><span class="${ok ? "" : "ko"}" style="width:${pct}%"></span></div>
    <span class="badge ${ok ? "ok" : "ko"}">${ok ? "OK" : "NON VÉRIFIÉ"}</span></td></tr>`;
}

function afficher(prefix, rows, notes, detail) {
  const max = Math.max(...rows.map(r => r[3]));
  const ok = max <= 1;
  $(prefix + "-verdict").innerHTML = `<div class="verdict ${ok ? "ok" : "ko"}"><span>${ok ? "✔" : "✖"}</span>
    <div>${ok ? "Vérification satisfaite" : "Vérification non satisfaite"}<small>Taux maximal : ${fmt(max * 100, 0)} %</small></div></div>`;
  $(prefix + "-res").innerHTML = rows.map(r => ligne(...r)).join("");
  $(prefix + "-notes").innerHTML = notes ? `<div class="note">${notes}</div>` : "";
  $(prefix + "-detail").innerHTML = detail;
}

function erreur(prefix, msg) {
  $(prefix + "-verdict").innerHTML = `<div class="verdict ko"><span>✖</span><div>${msg}</div></div>`;
  $(prefix + "-res").innerHTML = ""; $(prefix + "-notes").innerHTML = ""; $(prefix + "-detail").innerHTML = "";
}

const valide = (...xs) => xs.every(x => Number.isFinite(x));

// ============ MODULE 1 : POUTRE (charges uniformes, ponctuelles, triangulaires) ============
// Poutre isostatique sur deux appuis. Charges décomposées en charges ponctuelles ;
// les charges réparties sont discrétisées en 100 tronçons (erreur négligeable).
const N_SEG = 100;

function chargesPoutre(L) {
  const out = [];                                   // {F (kN), s (m), cat}
  const ds = L / N_SEG;
  const pushUnif = (q, cat) => {
    for (let i = 0; i < N_SEG; i++) out.push({ F: q * ds, s: (i + 0.5) * ds, cat });
  };
  const pushTri = (w, cat) => {                     // w à l'appui droit, nul à gauche
    for (let i = 0; i < N_SEG; i++) { const s = (i + 0.5) * ds; out.push({ F: w * (s / L) * ds, s, cat }); }
  };
  pushUnif(+$("p-gk").value, "G");
  pushUnif(+$("p-qk").value, "Q");
  for (const tr of document.querySelectorAll("#p-list tr")) {
    const v = +tr.querySelector(".pv").value, cat = tr.querySelector(".pc").value;
    if (tr.dataset.type === "p") {
      const a = +tr.querySelector(".pa").value;
      if (!(a >= 0 && a <= L)) return null;
      out.push({ F: v, s: a, cat });
    } else pushTri(v, cat);
  }
  return out;
}

// Effets (M, V, flèche) sur 101 points, pour des facteurs de charge par nature de charge
function effetsPoutre(loads, L, EI, facG, facQ) {
  const n = 100, X = [], M = [], V = [], D = [];
  for (let i = 0; i <= n; i++) {
    const x = i * L / n;
    let m = 0, v = 0, d = 0;
    for (const ld of loads) {
      const F = ld.F * (ld.cat === "G" ? facG : facQ), s = ld.s;
      if (x <= s) {
        m += F * (L - s) * x / L;
        v += F * (L - s) / L;
        d += F * (L - s) * x * (L * L - (L - s) ** 2 - x * x) / (6 * EI * L);
      } else {
        m += F * s * (L - x) / L;
        v -= F * s / L;
        d += F * s * (L - x) * (L * L - s * s - (L - x) ** 2) / (6 * EI * L);
      }
    }
    X.push(x); M.push(m); V.push(v); D.push(d);
  }
  return { X, M, V, D };
}

function interpolerEffet(X, Y, x) {
  const L = X[X.length - 1], t = Math.min(Math.max(x / L, 0), 1) * (X.length - 1);
  const i = Math.min(Math.floor(t), X.length - 2), r = t - i;
  return Y[i] * (1 - r) + Y[i + 1] * r;
}

function calcPoutre() {
  const p = PROFILS[+$("p-profil").value];
  const fy = +$("p-nuance").value;
  const L = +$("p-L").value, gk = +$("p-gk").value, qk = +$("p-qk").value;
  const Lc = +$("p-Lc").value || L, lim = +$("p-flech").value;
  if (!valide(L, Lc, gk, qk) || L <= 0 || Lc <= 0) return erreur("p", "Vérifiez les données (portée et charges positives).");
  const loads = chargesPoutre(L);
  if (loads === null) return erreur("p", "Position d'une charge ponctuelle hors de la portée (0 à L).");

  const EI = 2.1e8 * p.Iy * 1e-8;                  // kN·m² (E = 210 000 MPa = 2,1e8 kN/m²)
  const elu = effetsPoutre(loads, L, EI, 1.35, 1.5);
  const els = effetsPoutre(loads, L, EI, 1.0, 1.0);

  const MEd = Math.max(...elu.M.map(Math.abs));    // kN·m
  const VEd = Math.max(...elu.V.map(Math.abs));    // kN
  const delta = Math.max(...els.D.map(Math.abs)) * 1000; // mm
  const deltaAdm = L * 1000 / lim;

  const Wpl = p.Wpl * 1e3;
  const MRd = Wpl * fy / GM0 / 1e6;

  const A = p.A * 100;
  const hw = p.h - 2 * p.tf - 2 * p.r;
  const AvBrut = A - 2 * p.b * p.tf + (p.tw + 2 * p.r) * p.tf;
  const Av = Math.max(AvBrut, 1.2 * hw * p.tw);
  const VplRd = Av * (fy / Math.sqrt(3)) / GM0 / 1e3;

  // Déversement : éq. 6.57, courbe du tableau 6.5, moment critique avec C1 = 1,132 (charge uniforme)
  const g = geo(p), Lcmm = Lc * 1000, C1 = 1.132;
  const Mcr = C1 * Math.PI ** 2 * E * g.Iz / Lcmm ** 2 *
    Math.sqrt(g.Iw / g.Iz + Lcmm ** 2 * G * g.It / (Math.PI ** 2 * E * g.Iz));
  const lamLT = Math.sqrt(Wpl * fy / Mcr);
  const cLT = courbeLT(p), alphaLT = ALPHA[cLT];
  const chi = chiLT(lamLT, alphaLT);
  const MbRd = chi * Wpl * fy / GM1 / 1e6;

  const rows = [
    ["Flexion (section)", `M<sub>Ed</sub> = ${fmt(MEd, 1)} kN·m`, `M<sub>c,Rd</sub> = ${fmt(MRd, 1)} kN·m`, MEd / MRd],
    ["Déversement", `M<sub>Ed</sub> = ${fmt(MEd, 1)} kN·m`, `M<sub>b,Rd</sub> = ${fmt(MbRd, 1)} kN·m`, MEd / MbRd],
    ["Effort tranchant", `V<sub>Ed</sub> = ${fmt(VEd, 1)} kN`, `V<sub>pl,Rd</sub> = ${fmt(VplRd, 1)} kN`, VEd / VplRd],
    [`Flèche (L/${lim})`, `δ = ${fmt(delta, 1)} mm`, `δ<sub>adm</sub> = ${fmt(deltaAdm, 1)} mm`, delta / deltaAdm]
  ];

  const nCharges = document.querySelectorAll("#p-list tr").length;
  const notes = `<strong>Hypothèses :</strong> classe de section 1 ou 2 supposée. Déversement pour une longueur libre L<sub>c</sub> = ${fmt(Lc, 2)} m ; C<sub>1</sub> = 1,132 valable pour une charge uniforme seulement${nCharges ? " : pour les charges ponctuelles et triangulaires, le moment critique est approché (à valider)" : ""}. I<sub>t</sub> approximatif (côté sécurité). Voilement de l'âme et assemblages non traités.`;

  const detail = `
    Charges ELU : 1,35·G + 1,50·Q (G : g<sub>k</sub> et charges permanentes ; Q : q<sub>k</sub> et charges d'exploitation)<br>
    M<sub>Ed</sub> = max |M(x)| = <strong>${fmt(MEd, 2)} kN·m</strong> ; V<sub>Ed</sub> = max |V(x)| = <strong>${fmt(VEd, 2)} kN</strong><br>
    M<sub>c,Rd</sub> = W<sub>pl,y</sub>·f<sub>y</sub>/γ<sub>M0</sub> = ${fmt(p.Wpl, 1)}·10³·${fy}/1,00 = <strong>${fmt(MRd, 2)} kN·m</strong><br><br>
    I<sub>z</sub> = ${fmt(g.Iz / 1e4, 1)} cm⁴ — I<sub>t</sub> ≈ ${fmt(g.It / 1e4, 2)} cm⁴ — I<sub>w</sub> ≈ ${fmt(g.Iw / 1e6, 0)}·10³ cm⁶<br>
    M<sub>cr</sub> = <strong>${fmt(Mcr / 1e6, 1)} kN·m</strong> ; λ̄<sub>LT</sub> = <strong>${fmt(lamLT, 3)}</strong> — courbe ${cLT} (α<sub>LT</sub> = ${alphaLT})<br>
    χ<sub>LT</sub> = <strong>${fmt(chi, 3)}</strong> ; M<sub>b,Rd</sub> = <strong>${fmt(MbRd, 2)} kN·m</strong><br><br>
    h<sub>w</sub> = ${fmt(hw, 1)} mm ; A<sub>v</sub> retenu = <strong>${fmt(Av / 100, 2)} cm²</strong> → V<sub>pl,Rd</sub> = <strong>${fmt(VplRd, 2)} kN</strong><br><br>
    δ<sub>max</sub> (ELS, G + Q) = <strong>${fmt(delta, 2)} mm</strong> ; δ<sub>adm</sub> = L/${lim} = ${fmt(deltaAdm, 2)} mm`;

  afficher("p", rows, notes, detail);
  diagPoutre(L, elu, VplRd, MRd, p, fy);
  schemaPoutre(L, loads);
}

// ============ MODULE 2 : POTEAU AU FLAMBEMENT ============
function calcPoteau() {
  const p = PROFILS[+$("t-profil").value];
  const fy = +$("t-nuance").value;
  const N = +$("t-N").value, Ly = +$("t-Ly").value, Lz = +$("t-Lz").value;
  if (!valide(N, Ly, Lz) || Ly <= 0 || Lz <= 0 || N < 0) return erreur("t", "Vérifiez les données (longueurs positives, effort ≥ 0).");

  const A = p.A * 100;                       // mm²
  const g = geo(p);
  const Iy = p.Iy * 1e4, Iz = g.Iz;          // mm⁴
  const iy = Math.sqrt(Iy / A), iz = Math.sqrt(Iz / A); // mm
  const eps = Math.sqrt(235 / fy);
  const lam1 = 93.9 * eps;

  const cY = courbeFl(p, "y"), cZ = courbeFl(p, "z");
  const lamY = (Ly * 1000 / iy) / lam1, lamZ = (Lz * 1000 / iz) / lam1;
  const chiY = chiFl(lamY, ALPHA[cY]), chiZ = chiFl(lamZ, ALPHA[cZ]);
  const chi = Math.min(chiY, chiZ);
  const NbRd = chi * A * fy / GM1 / 1000;     // kN
  const NcRd = A * fy / GM0 / 1000;           // kN

  const rows = [
    ["Compression (section)", `N<sub>Ed</sub> = ${fmt(N, 0)} kN`, `N<sub>c,Rd</sub> = ${fmt(NcRd, 0)} kN`, N / NcRd],
    ["Flambement (axe y-y)", `N<sub>Ed</sub> = ${fmt(N, 0)} kN`, `χ<sub>y</sub> = ${fmt(chiY, 3)}`, N / (chiY * A * fy / GM1 / 1000)],
    ["Flambement (axe z-z)", `N<sub>Ed</sub> = ${fmt(N, 0)} kN`, `χ<sub>z</sub> = ${fmt(chiZ, 3)}`, N / (chiZ * A * fy / GM1 / 1000)],
    ["Flambement retenu", `N<sub>Ed</sub> = ${fmt(N, 0)} kN`, `N<sub>b,Rd</sub> = ${fmt(NbRd, 0)} kN`, N / NbRd]
  ];

  const notes = `<strong>Hypothèses :</strong> section de classe 1, 2 ou 3 supposée, compression pure seulement. <strong>L'interaction flexion + compression (N–M, EC3 §6.3.3) n'est pas calculée</strong> : un poteau soumis à des moments doit être vérifié séparément.`;

  const detail = `
    A = ${fmt(p.A, 1)} cm² — I<sub>y</sub> = ${fmt(p.Iy, 0)} cm⁴ — I<sub>z</sub> ≈ ${fmt(Iz / 1e4, 0)} cm⁴<br>
    i<sub>y</sub> = √(I<sub>y</sub>/A) = ${fmt(iy, 1)} mm — i<sub>z</sub> = ${fmt(iz, 1)} mm<br>
    λ<sub>1</sub> = 93,9·ε = ${fmt(lam1, 1)} (ε = ${fmt(eps, 3)})<br>
    λ̄<sub>y</sub> = L<sub>cr,y</sub>/(i<sub>y</sub>·λ<sub>1</sub>) = <strong>${fmt(lamY, 3)}</strong> → courbe ${cY} (α = ${ALPHA[cY]}) → χ<sub>y</sub> = ${fmt(chiY, 3)}<br>
    λ̄<sub>z</sub> = L<sub>cr,z</sub>/(i<sub>z</sub>·λ<sub>1</sub>) = <strong>${fmt(lamZ, 3)}</strong> → courbe ${cZ} (α = ${ALPHA[cZ]}) → χ<sub>z</sub> = ${fmt(chiZ, 3)}<br>
    N<sub>b,Rd</sub> = χ<sub>min</sub>·A·f<sub>y</sub>/γ<sub>M1</sub> = ${fmt(chi, 3)}·${fmt(p.A, 1)}·10²·${fy} = <strong>${fmt(NbRd, 1)} kN</strong>`;

  afficher("t", rows, notes, detail);
  diagPoteau(lamY, lamZ, chiY, chiZ, Ly, Lz, cY, cZ);
  voilPoteau(p, fy);
  schemaPoteau(N, Ly, Lz);
}

// ============ MODULE 3 : CHARGES NEIGE / VENT ============
function calcCharges() {
  // Neige
  const zone = $("c-zone").value, A = +$("c-alt").value;
  const mu = +$("c-mu").value, ceN = +$("c-ce").value, ct = +$("c-ct").value;
  // Vent
  const reg = +$("c-region").value, cat = $("c-terrain").value;
  const z = +$("c-z").value, cpe = +$("c-cpe").value;

  if (!valide(A, mu, ceN, ct, z, cpe) || A < 0 || A > 2000 || z <= 0)
    return erreur("c", "Vérifiez les données : altitude entre 0 et 2000 m, hauteur z > 0.");

  const sk0 = SK0[zone], dS = deltaS(zone, A), sk = sk0 + dS;   // kN/m²
  const s = mu * ceN * ct * sk;                                    // kN/m²  (EN 1991-1-3 §5.2)

  const vb = VB0[reg];
  const rho = 1.225;
  const qb = 0.5 * rho * vb * vb / 1000;                           // kN/m²
  const ceZ = coefExpo(z, cat);
  const qp = ceZ * qb;                                             // kN/m²
  const w = qp * cpe;                                              // kN/m²

  const rows = [
    ["Neige sur toiture", `s = μ·C<sub>e</sub>·C<sub>t</sub>·s<sub>k</sub>`, `${fmt(s, 3)} kN/m²`],
    ["Pression de base du vent", `q<sub>b</sub> = ½·ρ·v<sub>b</sub>²`, `${fmt(qb, 3)} kN/m²`],
    ["Coefficient d'exposition", `c<sub>e</sub>(z)`, `${fmt(ceZ, 3)}`],
    ["Pression de pointe", `q<sub>p</sub> = c<sub>e</sub>(z)·q<sub>b</sub>`, `${fmt(qp, 3)} kN/m²`],
    ["Pression sur surface", `w = c<sub>pe</sub>·q<sub>p</sub>`, `${fmt(w, 3)} kN/m²`]
  ];

  $("c-verdict").innerHTML = `<div class="verdict ok"><span>ℹ</span><div>Charges de référence calculées
    <small>À combiner avec les coefficients de combinaison et les cas de charge (EN 1990).</small></div></div>`;
  $("c-res").innerHTML = rows.map(r => `<tr><td>${r[0]}</td><td class="formula">${r[1]}</td><td class="num"><strong>${r[2]}</strong></td></tr>`).join("");
  $("c-notes").innerHTML = `<div class="note"><strong>À confirmer :</strong> zone de neige, région de vent et leurs valeurs (s<sub>k0</sub>, v<sub>b,0</sub>) doivent être reprises de l'annexe nationale française pour votre département. Les lois d'altitude et le coefficient ce(z) (éq. 4.7 de l'EN 1991-1-4) sont à vérifier dans le texte. Le vent ne traite pas ici les effets de site, la dépression sur acrotère ni les cas combinés de toiture.</div>`;
  $("c-detail").innerHTML = `
    Neige : s<sub>k</sub> = s<sub>k0</sub> + δ<sub>s</sub> = ${fmt(sk0, 2)} + ${fmt(dS, 3)} = <strong>${fmt(sk, 3)} kN/m²</strong> (zone ${zone}, A = ${fmt(A, 0)} m)<br>
    s = ${fmt(mu, 2)} × ${fmt(ceN, 2)} × ${fmt(ct, 2)} × ${fmt(sk, 3)} = <strong>${fmt(s, 3)} kN/m²</strong><br><br>
    Vent : q<sub>b</sub> = 0,5 × 1,225 × ${fmt(vb, 0)}² / 1000 = <strong>${fmt(qb, 3)} kN/m²</strong> (région ${reg})<br>
    c<sub>e</sub>(z) à z = ${fmt(z, 1)} m, terrain ${cat} → <strong>${fmt(ceZ, 3)}</strong><br>
    q<sub>p</sub> = ${fmt(ceZ, 3)} × ${fmt(qb, 3)} = <strong>${fmt(qp, 3)} kN/m²</strong><br>
    w = ${fmt(cpe, 2)} × ${fmt(qp, 3)} = <strong>${fmt(w, 3)} kN/m²</strong>`;
}

// ============ MODULE 4 : ASSEMBLAGE BOULONNÉ ============
function calcAssemblage() {
  const d = +$("a-d").value, b = BOLT[d];
  const cls = $("a-classe").value, fub = FUB[cls], av = ALPHA_V[cls];
  const m = +$("a-plans").value, n = +$("a-n").value, e1 = +$("a-e1").value;
  const t = +$("a-t").value, fu = +$("a-fu").value;
  const V = +$("a-V").value, N = +$("a-N").value;
  if (!valide(n, e1, t, V, N) || n < 1 || t <= 0) return erreur("a", "Vérifiez les données (nombre de boulons ≥ 1, épaisseur > 0).");

  const d0 = d + 2;
  const Fv = av * fub * b.As * m / GM2 / 1000;           // kN par boulon (cisaillement, section résistante)
  const alphaB = Math.min(e1 / (3 * d0), fub / fu, 1);   // EC3 Tab. 3.4 (direction de l'effort)
  const Fb = 2.5 * alphaB * fu * d * t / GM2 / 1000;     // kN par boulon (pression diamétrale, k1 = 2,5)
  const Ft = 0.9 * fub * b.As / GM2 / 1000;              // kN par boulon (traction, k2 = 0,9)

  const Fvd = V / n, Ftd = N / n;                        // kN par boulon
  const tauxV = Fvd / Fv, tauxB = Fvd / Fb, tauxT = Ftd / Ft;
  const tauxI = Fvd / Fv + Ftd / (1.4 * Ft);             // EC3 Tab. 3.4 : interaction cisaillement-traction

  const rows = [
    ["Cisaillement du boulon", `F<sub>v,Ed</sub> = ${fmt(Fvd, 1)} kN`, `F<sub>v,Rd</sub> = ${fmt(Fv, 1)} kN`, tauxV],
    ["Pression diamétrale", `F<sub>v,Ed</sub> = ${fmt(Fvd, 1)} kN`, `F<sub>b,Rd</sub> = ${fmt(Fb, 1)} kN`, tauxB],
    ["Traction du boulon", `F<sub>t,Ed</sub> = ${fmt(Ftd, 1)} kN`, `F<sub>t,Rd</sub> = ${fmt(Ft, 1)} kN`, tauxT],
    ["Interaction cis. + trac.", `F<sub>v,Ed</sub>/F<sub>v,Rd</sub> + F<sub>t,Ed</sub>/(1,4·F<sub>t,Rd</sub>)`, `≤ 1`, tauxI]
  ];

  const notes = `<strong>Hypothèses :</strong> boulons non précontraints (catégorie A), section résistante A<sub>s</sub> prise pour le cisaillement (plan dans les filets, prudent). Distance e<sub>1</sub> donnée par l'utilisateur ; pas de vérification des pinces e<sub>2</sub>, p<sub>1</sub>, p<sub>2</sub>, ni de la section nette de la plaque, ni de l'effet de levier en traction.`;

  const detail = `
    d = M${d}, classe ${cls} → f<sub>ub</sub> = ${fub} MPa, A<sub>s</sub> = ${b.As} mm², d<sub>0</sub> = ${d0} mm<br>
    F<sub>v,Rd</sub> = α<sub>v</sub>·f<sub>ub</sub>·A<sub>s</sub>·m/γ<sub>M2</sub> = ${av}·${fub}·${b.As}·${m}/1,25 = <strong>${fmt(Fv, 1)} kN</strong><br>
    α<sub>b</sub> = min(e<sub>1</sub>/(3d<sub>0</sub>) ; f<sub>ub</sub>/f<sub>u</sub> ; 1) = <strong>${fmt(alphaB, 3)}</strong><br>
    F<sub>b,Rd</sub> = 2,5·α<sub>b</sub>·f<sub>u</sub>·d·t/γ<sub>M2</sub> = <strong>${fmt(Fb, 1)} kN</strong><br>
    F<sub>t,Rd</sub> = 0,9·f<sub>ub</sub>·A<sub>s</sub>/γ<sub>M2</sub> = <strong>${fmt(Ft, 1)} kN</strong><br>
    Efforts par boulon : V/n = ${fmt(V, 1)}/${n} = ${fmt(Fvd, 2)} kN ; N/n = ${fmt(Ftd, 2)} kN`;

  afficher("a", rows, notes, detail);
}

// ============ DIAGRAMMES (SVG) ============
function svgCourbe(elId, titre, L, f, unite, color, ref, sym) {
  const W = 640, H = 200, pl = 56, pr = 18, pt = 30, pb = 34;
  const N = 100;
  const xs = [...Array(N + 1)].map((_, i) => L * i / N);
  const vs = xs.map(f);
  let vmax = Math.max(...vs.map(Math.abs));
  if (ref != null) vmax = Math.max(vmax, Math.abs(ref));
  if (!(vmax > 0)) vmax = 1;
  vmax *= 1.15;
  const half = (H - pt - pb) / 2, y0 = pt + half;
  const sx = x => pl + x / L * (W - pl - pr);
  const sy = v => y0 - v / vmax * half;
  const poly = xs.map((x, i) => `${sx(x).toFixed(1)},${sy(vs[i]).toFixed(1)}`).join(" ");
  const area = `${sx(0).toFixed(1)},${y0.toFixed(1)} ${poly} ${sx(L).toFixed(1)},${y0.toFixed(1)}`;
  let imax = 0;
  vs.forEach((v, i) => { if (Math.abs(v) > Math.abs(vs[imax])) imax = i; });
  const px = sx(xs[imax]), py = sy(vs[imax]);
  const ly = vs[imax] >= 0 ? py - 8 : py + 16;

  let refs = "";
  if (ref != null) {
    refs += `<line x1="${pl}" y1="${sy(ref).toFixed(1)}" x2="${W - pr}" y2="${sy(ref).toFixed(1)}" stroke="${color}" stroke-dasharray="5 4" opacity=".7"/>`;
    refs += `<text x="${W - pr}" y="${(sy(ref) - 4).toFixed(1)}" text-anchor="end" style="fill:${color};font-size:11px">résistance ${fmt(ref, 1)} ${unite}</text>`;
    if (sym) refs += `<line x1="${pl}" y1="${sy(-ref).toFixed(1)}" x2="${W - pr}" y2="${sy(-ref).toFixed(1)}" stroke="${color}" stroke-dasharray="5 4" opacity=".7"/>`;
  }

  $(elId).innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px" xmlns="http://www.w3.org/2000/svg">
    <text x="${pl}" y="16" style="fill:var(--text);font-size:13px;font-weight:600">${titre}</text>
    <line x1="${pl}" y1="${y0}" x2="${W - pr}" y2="${y0}" style="stroke:var(--muted)"/>
    <line x1="${pl}" y1="${pt}" x2="${pl}" y2="${H - pb}" style="stroke:var(--border)"/>
    <polygon points="${area}" fill="${color}" fill-opacity=".18"/>
    <polyline points="${poly}" fill="none" stroke="${color}" stroke-width="2.2"/>
    ${refs}
    <circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4" fill="${color}"/>
    <text x="${px.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="middle" style="fill:var(--text);font-size:12px">${fmt(vs[imax], 1)} ${unite}</text>
    <text x="${pl}" y="${H - 10}" style="fill:var(--muted);font-size:11px">0</text>
    <text x="${W - pr}" y="${H - 10}" text-anchor="end" style="fill:var(--muted);font-size:11px">${fmt(L, 2)} m</text>
  </svg>`;
}

function diagPoutre(L, elu, VplRd, MRd, p, fy) {
  svgCourbe("p-diagV", "Effort tranchant V(x) (kN)", L, x => interpolerEffet(elu.X, elu.V, x), "kN", "#1f5fa8", VplRd, true);
  svgCourbe("p-diagM", "Moment fléchissant M(x) (kN·m)", L, x => interpolerEffet(elu.X, elu.M, x), "kN·m", "#b42318", MRd, false);

  // Voilement de l'âme en cisaillement (EN 1993-1-5 §5.1) : hw/tw ≤ 72ε/η avec η = 1,2
  const eps = Math.sqrt(235 / fy);
  const hw = p.h - 2 * p.tf - 2 * p.r, ratio = hw / p.tw, lim = 72 * eps / 1.2;
  const ok = ratio <= lim;
  $("p-web").style.display = "block";
  $("p-web").innerHTML = `<strong>Voilement de l'âme en cisaillement :</strong> h<sub>w</sub>/t<sub>w</sub> = ${fmt(ratio, 1)} ; limite sans raidisseur 72ε/η = ${fmt(lim, 1)} → ${ok ? "pas de voilement à vérifier (EN 1993-1-5)" : "limite dépassée : vérification du voilement par cisaillement à conduire (raidisseurs ou calcul complet)"}.`;
}


// Courbes de réduction du flambement χ(λ̄) avec les points de calcul
function diagPoteau(lamY, lamZ, chiY, chiZ, Ly, Lz, cY, cZ) {
  const W = 640, H = 230, pl = 56, pr = 18, pt = 26, pb = 36;
  const xmax = 2.5, sx = x => pl + x / xmax * (W - pl - pr), sy = y => pt + (1 - y) * (H - pt - pb);
  let grille = "";
  [0, 0.25, 0.5, 0.75, 1].forEach(y => {
    grille += `<line x1="${pl}" y1="${sy(y).toFixed(1)}" x2="${W - pr}" y2="${sy(y).toFixed(1)}" stroke="var(--border)"/>`;
    grille += `<text x="${pl - 6}" y="${(sy(y) + 4).toFixed(1)}" text-anchor="end" style="fill:var(--muted);font-size:11px">${fmt(y, 2)}</text>`;
  });
  for (let x = 0; x <= xmax + 1e-9; x += 0.5) {
    grille += `<text x="${sx(x).toFixed(1)}" y="${H - 14}" text-anchor="middle" style="fill:var(--muted);font-size:11px">${fmt(x, 1)}</text>`;
  }
  const courbe = (a, couleur) => {
    let pts = [];
    for (let x = 0; x <= xmax + 1e-9; x += 0.02) pts.push(`${sx(x).toFixed(1)},${sy(chiFl(x, a)).toFixed(1)}`);
    return `<polyline points="${pts.join(" ")}" fill="none" stroke="${couleur}" stroke-width="2"/>`;
  };
  const pY = `<circle cx="${sx(lamY).toFixed(1)}" cy="${sy(chiY).toFixed(1)}" r="5" fill="#1f5fa8"/>`;
  const pZ = `<circle cx="${sx(lamZ).toFixed(1)}" cy="${sy(chiZ).toFixed(1)}" r="5" fill="#b42318"/>`;

  $("t-diagChi").innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px" xmlns="http://www.w3.org/2000/svg">
    <text x="${pl}" y="16" style="fill:var(--text);font-size:13px;font-weight:600">χ(λ̄) : courbe ${cY} (bleu, axe y-y) et courbe ${cZ} (rouge, axe z-z)</text>
    ${grille}
    ${courbe(ALPHA[cY], "#1f5fa8")}
    ${courbe(ALPHA[cZ], "#b42318")}
    ${pY}${pZ}
    <text x="${sx(lamY) + 8}" y="${sy(chiY) - 6}" style="fill:#1f5fa8;font-size:12px">y-y : λ̄ = ${fmt(lamY, 2)}, χ = ${fmt(chiY, 2)}</text>
    <text x="${sx(lamZ) + 8}" y="${sy(chiZ) + 16}" style="fill:#b42318;font-size:12px">z-z : λ̄ = ${fmt(lamZ, 2)}, χ = ${fmt(chiZ, 2)}</text>
    <text x="${W - pr}" y="${H - 2}" text-anchor="end" style="fill:var(--muted);font-size:11px">λ̄</text>
  </svg>`;

  // Formes de flambement schématiques (demi-sinusoïde)
  const forme = (x0, titre, L) => {
    const amp = 28, top = 34, bot = 170;
    let pts = [];
    for (let i = 0; i <= 50; i++) {
      const t = i / 50;
      pts.push(`${(x0 + amp * Math.sin(Math.PI * t)).toFixed(1)},${(top + t * (bot - top)).toFixed(1)}`);
    }
    return `<line x1="${x0}" y1="${top}" x2="${x0}" y2="${bot}" stroke="var(--muted)" stroke-dasharray="4 4"/>
      <polyline points="${pts.join(" ")}" fill="none" stroke="var(--text)" stroke-width="2.5"/>
      <line x1="${x0 - 14}" y1="${bot}" x2="${x0 + 14}" y2="${bot}" stroke="var(--text)" stroke-width="2"/>
      <line x1="${x0 - 14}" y1="${top}" x2="${x0 + 14}" y2="${top}" stroke="var(--text)" stroke-width="2"/>
      <text x="${x0}" y="${bot + 22}" text-anchor="middle" style="fill:var(--text);font-size:12px">${titre} : L<tspan baseline-shift="sub" font-size="9">cr</tspan> = ${fmt(L, 2)} m</text>`;
  };
  $("t-diagForme").innerHTML = `<svg viewBox="0 0 640 210" width="100%" style="max-width:640px" xmlns="http://www.w3.org/2000/svg">
    <text x="20" y="16" style="fill:var(--text);font-size:13px;font-weight:600">Formes de flambement (schéma)</text>
    ${forme(200, "Axe y-y", Ly)}
    ${forme(440, "Axe z-z", Lz)}
  </svg>`;
}

// Classes de section (EN 1993-1-1 Tab. 5.2) pour un profilé comprimé
function voilPoteau(p, fy) {
  const eps = Math.sqrt(235 / fy);
  const cf = (p.b - p.tw - 2 * p.r) / 2, rf = cf / p.tf;   // semelle en console
  const cw = p.h - 2 * p.tf - 2 * p.r, rw = cw / p.tw;     // âme interne, compression
  const classe = (r, l1, l2, l3) => r <= l1 ? 1 : r <= l2 ? 2 : r <= l3 ? 3 : 4;
  const cSemelle = classe(rf, 9 * eps, 10 * eps, 14 * eps);
  const cAme = classe(rw, 33 * eps, 38 * eps, 42 * eps);
  const cSection = Math.max(cSemelle, cAme);
  const ligne = (nom, r, l1, l2, l3, c) => `<tr><td>${nom}</td><td class="num">${fmt(r, 1)}</td>
    <td class="num">${fmt(l1, 1)} / ${fmt(l2, 1)} / ${fmt(l3, 1)}</td><td class="num"><strong>${c}</strong></td></tr>`;
  $("t-voil").innerHTML = `<div style="overflow-x:auto"><table>
    <thead><tr><th>Élément</th><th>Rapport c/t</th><th>Limites classe 1 / 2 / 3</th><th>Classe</th></tr></thead>
    <tbody>
      ${ligne("Semelle (console)", rf, 9 * eps, 10 * eps, 14 * eps, cSemelle)}
      ${ligne("Âme (compression)", rw, 33 * eps, 38 * eps, 42 * eps, cAme)}
    </tbody></table></div>
    <div class="verdict ${cSection <= 3 ? "ok" : "ko"}" style="margin-top:12px"><span>${cSection <= 3 ? "✔" : "✖"}</span>
      <div>Classe de la section : ${cSection}
        <small>${cSection <= 3 ? "La section ne voile pas localement avant d'atteindre sa résistance élastique : le calcul de flambement ci-dessus est valable." : "Classe 4 : voilement local à traiter avec les largeurs efficaces (EN 1993-1-5), non calculé ici."}</small></div></div>
    <div class="hint">Calcul fait avec ε = √(235/f<sub>y</sub>) = ${fmt(eps, 3)}. Limites tirées du tableau 5.2 de l'EN 1993-1-1 pour une section comprimée.</div>`;
}

// ============ MODULE 5 : EAUX PLUVIALES (DTU 60.11, partie II) ============
// Tableau 1 : section de gouttière demi-circulaire (cm²), surface en plan (m²) x pente (mm/m)
const PENTES_DTU = [1, 2, 3, 5, 7, 10, 15, 20];
const DTU_GOUTTIERE = [
  [20,  [65,50,45,35,35,30,25,20]],     [30,  [85,70,60,50,45,40,35,30]],
  [40,  [105,80,70,60,55,50,40,35]],    [50,  [120,95,85,70,65,55,50,45]],
  [60,  [140,110,95,80,70,60,55,50]],   [70,  [155,120,105,90,80,70,60,55]],
  [80,  [170,135,115,95,85,75,65,60]],  [90,  [185,145,125,100,95,85,70,65]],
  [100, [200,155,135,115,100,90,80,70]], [110, [215,170,145,120,110,95,85,75]],
  [120, [230,180,155,130,115,100,90,80]], [130, [240,190,165,135,120,105,95,85]],
  [140, [255,200,170,145,130,115,100,90]], [150, [265,210,180,150,135,120,105,95]],
  [160, [280,220,190,160,140,125,110,100]], [170, [290,230,200,165,145,130,115,100]],
  [180, [305,240,205,170,150,135,120,105]], [200, [330,255,220,185,165,145,125,115]],
  [250, [385,300,260,215,190,170,145,135]], [300, [440,340,295,245,220,195,165,150]],
  [350, [490,380,330,275,245,215,185,170]], [400, [540,420,365,305,270,235,205,185]],
  [450, [585,460,395,330,290,255,225,200]], [500, [635,490,425,355,315,275,240,215]],
  [600, [720,560,485,405,360,315,275,245]], [700, [805,630,540,450,400,350,305,275]],
  [800, [890,690,595,495,440,385,335,305]], [900, [965,750,650,540,480,420,365,330]],
  [1000,[1045,810,700,585,515,455,395,355]]
];

// Tableaux 2 et 3 : diamètre intérieur (cm) -> surface en plan desservie maximale (m²)
const DTU_DESCENTE = {
  "31":  [[6,40],[7,55],[8,71],[9,91],[10,113],[11,136],[12,161],[13,190],[14,220],[15,253],[16,287]],
  "32m": [[17,287],[18,287],[19,287],[20,314],[21,346],[22,380],[23,415],[24,452],[25,490],[26,530],[27,570],[28,615],[29,660],[30,700],[31,755],[32,805],[33,855],[34,908],[35,960],[36,1000]],
  "32c": [[17,324],[18,363],[19,406],[20,449],[21,494],[22,543],[23,593],[24,646],[25,700],[26,758],[27,815],[28,880],[29,945],[30,1000]]
};


function calcGouttiere() {
  const S = +$("v-S").value, debit = +$("v-debit").value, ng = +$("v-ng").value;
  const p = +$("v-pente").value, f = +$("v-forme").value, cs = +$("v-cs").value;
  const sp = $("v-sprop").value.trim();
  if (!valide(S, debit, ng, p, f, cs) || S <= 0 || debit <= 0 || ng < 1 || p <= 0 || cs <= 0)
    return $("v-res-g").innerHTML = `<div class="verdict ko"><span>✖</span><div>Vérifiez les données (surface, débit, nombre de gouttières, pente positifs).</div></div>`;

  const Seff = (S / ng) * (debit / 3) * cs;     // surface équivalente à 3 l/min/m², par gouttière
  if (Seff > 1000) return $("v-res-g").innerHTML = `<div class="verdict ko"><span>✖</span><div>Surface par gouttière supérieure à 1000 m² : hors tableau, calcul par la formule de Bazin (DTU 60.11, partie I §3.3).</div></div>`;
  const [sRet, sections] = DTU_GOUTTIERE.find(r => Seff <= r[0]);
  let col = 0;
  PENTES_DTU.forEach((pc, i) => { if (pc <= p) col = i; });
  const pRet = PENTES_DTU[col];
  const base = sections[col], requise = base * f;
  const libForme = { "1":"demi-circulaire", "1.1":"rectangulaire ou trapézoïdale", "1.2":"triangulaire" }[String(f)];

  let verdict = `<div class="verdict ok"><span>✔</span><div>Section requise : ${fmt(requise, 0)} cm² par gouttière
      <small>Forme ${libForme}, pente retenue ${pRet} mm/m, ${ng} gouttière(s), surface équivalente ${fmt(Seff, 0)} m² par gouttière.</small></div></div>`;
  let ligneSp = "";
  if (sp !== "") {
    const sprop = +sp, ok = sprop >= requise;
    verdict = `<div class="verdict ${ok ? "ok" : "ko"}"><span>${ok ? "✔" : "✖"}</span><div>Section proposée ${fmt(sprop, 0)} cm² : ${ok ? "suffisante" : "insuffisante"}
      <small>Section requise ${fmt(requise, 0)} cm² par gouttière.</small></div></div>`;
    ligneSp = `<tr><td>Section proposée</td><td class="num">${fmt(sprop, 0)} cm²</td></tr>`;
  }
  $("v-res-g").innerHTML = verdict + `
    <table><thead><tr><th>Donnée</th><th>Valeur</th></tr></thead><tbody>
      <tr><td>Surface équivalente par gouttière</td><td class="num">${fmt(Seff, 1)} m²</td></tr>
      <tr><td>Ligne du tableau 1 retenue</td><td class="num">${sRet} m²</td></tr>
      <tr><td>Colonne de pente retenue</td><td class="num">${pRet} mm/m</td></tr>
      <tr><td>Section de base (demi-circulaire)</td><td class="num">${base} cm²</td></tr>
      <tr><td>Majoration de forme × coefficient de sécurité</td><td class="num">× ${f} × ${cs}</td></tr>
      <tr><td><strong>Section requise par gouttière</strong></td><td class="num"><strong>${fmt(requise, 0)} cm²</strong></td></tr>
      ${ligneSp}
    </tbody></table>`;
}

function calcDescente() {
  const S = +$("v-S").value, debit = +$("v-debit").value, nd = +$("v-nd").value;
  const mode = $("v-mode").value, cs = +$("v-cs2").value, dmin = +$("v-dmin").value;
  const dp = $("v-dprop").value.trim();
  if (!valide(S, debit, nd, cs, dmin) || S <= 0 || debit <= 0 || nd < 1 || cs <= 0)
    return $("v-res-d").innerHTML = `<div class="verdict ko"><span>✖</span><div>Vérifiez les données (surface, débit, nombre de descentes positifs).</div></div>`;

  const Seff = (S / nd) * (debit / 3) * cs;      // surface équivalente à 3 l/min/m², par descente
  const ligne = DTU_DESCENTE[mode].find(r => Seff <= r[1]);
  if (!ligne) return $("v-res-d").innerHTML = `<div class="verdict ko"><span>✖</span><div>Surface par descente trop grande pour un seul tuyau : augmenter le nombre de descentes ou regrouper (DTU 60.11, partie II, §5).</div></div>`;
  let dcm = ligne[0];
  const dcmMin = Math.ceil(dmin / 10);
  if (dcm < dcmMin) dcm = dcmMin;
  const capacite = dcm === ligne[0] ? ligne[1] : `≥ ${ligne[1]}`;   // diamètre imposé par dmin : capacité au moins égale
  const section = Math.PI * (dcm / 2) ** 2;      // cm²
  const cas = { "31":"sans revêtement d'étanchéité (tableau 2)", "32m":"revêtement d'étanchéité, moignon cylindrique (tableau 3)", "32c":"revêtement d'étanchéité, large cône ou cuvette (tableau 3)" }[mode];

  let verdict = `<div class="verdict ok"><span>✔</span><div>Diamètre intérieur retenu : ${dcm * 10} mm
      <small>${cas} — ${nd} descente(s), surface équivalente ${fmt(Seff, 0)} m² par descente.</small></div></div>`;
  let ligneDp = "";
  if (dp !== "") {
    const dprop = +dp, ok = dprop >= dcm * 10;
    verdict = `<div class="verdict ${ok ? "ok" : "ko"}"><span>${ok ? "✔" : "✖"}</span><div>Diamètre proposé ${dprop} mm : ${ok ? "suffisant" : "insuffisant"}
      <small>Diamètre minimal requis : ${dcm * 10} mm.</small></div></div>`;
    ligneDp = `<tr><td>Diamètre proposé</td><td class="num">${dprop} mm</td></tr>`;
  }
  $("v-res-d").innerHTML = verdict + `
    <table><thead><tr><th>Donnée</th><th>Valeur</th></tr></thead><tbody>
      <tr><td>Surface équivalente par descente</td><td class="num">${fmt(Seff, 1)} m²</td></tr>
      <tr><td>Capacité du diamètre retenu</td><td class="num">${capacite} m²</td></tr>
      <tr><td>Section intérieure du tuyau</td><td class="num">${fmt(section, 1)} cm²</td></tr>
      <tr><td><strong>Diamètre intérieur retenu</strong></td><td class="num"><strong>${dcm * 10} mm</strong></td></tr>
      ${ligneDp}
    </tbody></table>`;
}

function calcPluvial() {
  calcGouttiere();
  calcDescente();
}

// ============ MODULE 6 : SILO RECTANGULAIRE (EN 1991-4, §5.2.1 et §5.7) ============
// Tableau E.1 : [nom, γ max (kN/m³), K moyen, μ moyen (D1, D2, D3), Cop]
const SILO_MAT = [
  ["Blé",                   9.0,  0.54, [0.24,0.38,0.57], 0.5],
  ["Maïs",                  8.0,  0.53, [0.22,0.36,0.53], 0.9],
  ["Sable",                16.0,  0.45, [0.38,0.48,0.57], 0.4],
  ["Cendres volantes",     15.0,  0.46, [0.51,0.62,0.72], 0.5],
  ["Farines",               7.0,  0.36, [0.24,0.33,0.48], 0.6],
  ["Pommes de terre",       8.0,  0.54, [0.33,0.38,0.48], 0.5],
  ["Sucre",                 9.5,  0.50, [0.46,0.51,0.56], 0.4],
  ["Phosphate",            22.0,  0.56, [0.39,0.49,0.54], 0.5],
  ["Clinker de laitier",   12.0,  0.45, [0.48,0.57,0.67], 0.6],
  ["Poudre de calcaire",   13.0,  0.54, [0.41,0.51,0.56], 0.5],
  ["Pellets de betterave",  7.0,  0.52, [0.35,0.44,0.54], 0.5],
  ["Pellets de minerai de fer", 22.0, 0.52, [0.49,0.54,0.59], 0.5]
];
document.querySelectorAll("select[data-fill-silo]").forEach(sel => SILO_MAT.forEach((m, i) => {
  const o = document.createElement("option");
  o.value = i; o.textContent = m[0];
  if (m[0] === "Blé") o.selected = true;
  sel.appendChild(o);
}));

function calcSilo() {
  const i = +$("s-mat").value, mat = SILO_MAT[i];
  const [, gamma, K, mus, Cop] = mat;
  const mu = mus[+$("s-mu").value];
  const a = +$("s-a").value, b = +$("s-b").value, hc = +$("s-hc").value, ef = +$("s-ef").value;
  if (!valide(a, b, hc, ef) || a <= 0 || b <= 0 || hc <= 0 || ef < 0)
    return erreur("s", "Vérifiez les dimensions (positives) et l'excentrement (≥ 0).");

  const A = a * b, U = 2 * (a + b), dc = 4 * A / U;          // dc = 4A/U (dimension caractéristique, à vérifier fig. 1.1d)
  const elancement = hc / dc;
  const zo = A / (mu * K * U);                                 // éq. (5.5)
  const pho = gamma * zo;                                      // éq. (5.4)
  const YJ = z => 1 - Math.exp(-z / zo);                       // éq. (5.6)
  const phf = z => pho * YJ(z);                                // éq. (5.1)
  const pwf = z => mu * phf(z);                                // éq. (5.2)
  const pvf = z => phf(z) / K;                                 // éq. (5.3)
  const nzSk = z => pho * (z - zo * YJ(z));                    // éq. (5.7)

  const E = 2 * ef / dc;
  let Cpf = 0.21 * Cop * (1 + 2 * E * E) * (1 - Math.exp(-1.5 * (elancement - 1)));  // éq. (5.9) à vérifier
  if (Cpf < 0) Cpf = 0;                                        // éq. (5.11)
  const ppf = Cpf * phf(hc);                                   // éq. (5.8)
  const ppfnc = 0.36 * ppf;                                    // éq. (5.17), paroi non circulaire
  const hs = Math.min(dc / 16, 0.2 * dc);                      // éq. (5.12)

  let verdict, classe;
  if (elancement >= 2) { classe = "silo élancé (§5.2)"; verdict = `<div class="verdict ok"><span>✔</span><div>Charges calculées : ${classe}<small>hc/dc = ${fmt(elancement, 2)} ≥ 2.</small></div></div>`; }
  else if (elancement > 1) { classe = "silo d'élancement intermédiaire"; verdict = `<div class="verdict ko"><span>✖</span><div>Silo d'élancement intermédiaire (1 &lt; hc/dc &lt; 2) : non traité ici (§5.3).</div></div>`; }
  else { classe = "silo peu élancé"; verdict = `<div class="verdict ko"><span>✖</span><div>Silo peu élancé (hc/dc ≤ 1) : non traité ici (§5.3).</div></div>`; }

  $("s-verdict").innerHTML = verdict;
  const rows = [
    ["Aire de la section", `A = a·b`, `${fmt(A, 2)} m²`],
    ["Périmètre intérieur", `U = 2(a+b)`, `${fmt(U, 2)} m`],
    ["Dimension caractéristique", `d<sub>c</sub> = 4A/U`, `${fmt(dc, 2)} m`],
    ["Élancement", `h<sub>c</sub>/d<sub>c</sub>`, `${fmt(elancement, 2)}`],
    ["Profondeur caractéristique", `z<sub>o</sub> = A/(μ·K·U)`, `${fmt(zo, 3)} m`],
    ["Pression horizontale max. (base)", `p<sub>hf</sub>(h<sub>c</sub>) = γ·z<sub>o</sub>·Y<sub>J</sub>`, `${fmt(phf(hc), 2)} kN/m²`],
    ["Frottement de paroi max.", `p<sub>wf</sub> = μ·p<sub>hf</sub>`, `${fmt(pwf(hc), 2)} kN/m²`],
    ["Pression verticale max.", `p<sub>vf</sub> = p<sub>hf</sub>/K`, `${fmt(pvf(hc), 2)} kN/m²`],
    ["Effort vertical dans la paroi max.", `n<sub>zSk</sub>(h<sub>c</sub>)`, `${fmt(nzSk(hc), 2)} kN/m`],
    ["Coefficient de pression localisée", `C<sub>pf</sub> (éq. 5.9)`, `${fmt(Cpf, 3)}`],
    ["Pression localisée de référence", `p<sub>pf</sub> = C<sub>pf</sub>·p<sub>hf</sub>`, `${fmt(ppf, 2)} kN/m²`],
    ["Pression localisée, paroi non circulaire", `p<sub>pf,nc</sub> = 0,36·p<sub>pf</sub>`, `${fmt(ppfnc, 2)} kN/m²`],
    ["Hauteur de la zone localisée", `s = min(d<sub>c</sub>/16 ; 0,2 d<sub>c</sub>)`, `${fmt(hs, 2)} m`]
  ];
  $("s-res").innerHTML = rows.map(r => `<tr><td>${r[0]}</td><td class="formula">${r[1]}</td><td class="num"><strong>${r[2]}</strong></td></tr>`).join("");

  let prof = "";
  for (let k = 1; k <= 4; k++) {
    const z = hc * k / 4;
    prof += `<tr><td class="num">${fmt(z, 2)}</td><td class="num">${fmt(phf(z), 2)}</td><td class="num">${fmt(pwf(z), 2)}</td><td class="num">${fmt(pvf(z), 2)}</td><td class="num">${fmt(nzSk(z), 2)}</td></tr>`;
  }
  $("s-prof").innerHTML = prof;

  $("s-notes").innerHTML = `<div class="note"><strong>Matériau :</strong> ${mat[0]} — γ = ${fmt(gamma, 1)} kN/m³, K = ${fmt(K, 2)}, μ = ${fmt(mu, 2)} (type ${["D1","D2","D3"][+$("s-mu").value]}), C<sub>op</sub> = ${fmt(Cop, 1)}. Classe : ${classe}. Valeurs caractéristiques, sans coefficients partiels.</div>`;
  $("s-detail").innerHTML = `
    Matériau : γ = ${fmt(gamma, 1)} kN/m³ ; K = ${fmt(K, 2)} ; μ = ${fmt(mu, 2)} ; C<sub>op</sub> = ${fmt(Cop, 1)}<br>
    z<sub>o</sub> = A/(μ·K·U) = ${fmt(A, 2)}/(${fmt(mu, 2)}·${fmt(K, 2)}·${fmt(U, 2)}) = <strong>${fmt(zo, 3)} m</strong><br>
    p<sub>ho</sub> = γ·z<sub>o</sub> = ${fmt(gamma, 1)}·${fmt(zo, 3)} = <strong>${fmt(pho, 2)} kN/m²</strong><br>
    Y<sub>J</sub>(z) = 1 − exp(−z/z<sub>o</sub>) ; p<sub>hf</sub>(z) = p<sub>ho</sub>·Y<sub>J</sub>(z) ; p<sub>wf</sub> = μ·p<sub>hf</sub> ; p<sub>vf</sub> = p<sub>hf</sub>/K<br>
    E = 2e<sub>f</sub>/d<sub>c</sub> = ${fmt(E, 3)} ; C<sub>pf</sub> = 0,21·C<sub>op</sub>·(1+2E²)·(1−exp(−1,5(h<sub>c</sub>/d<sub>c</sub>−1))) = ${fmt(Cpf, 3)}`;
}

// ============ SCHÉMAS DES CHARGES ============
const FLECHE_DEF = '<defs><marker id="fl-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#1f5fa8"/></marker></defs>';

function schemaPoutre(L, loads) {
  const W = 640, H = 230, x0 = 60, x1 = 580, yb = 130, n = 24;
  // Intensité des charges réparties (kN/m) : uniformes (gk, qk) + triangulaires, sans facteurs
  const gk = +$("p-gk").value, qk = +$("p-qk").value;
  const tris = [];
  for (const tr of document.querySelectorAll("#p-list tr")) {
    if (tr.dataset.type === "t") tris.push(+tr.querySelector(".pv").value);
  }
  const qAt = s => gk + qk + tris.reduce((acc, w) => acc + w * s / L, 0);
  const qMax = Math.max(qAt(L), gk + qk, 1e-9);
  const X = s => x0 + (x1 - x0) * s / L;
  const hauteur = q => 14 + 46 * q / qMax;

  let fleches = "";
  for (let i = 0; i <= n; i++) {
    const s = L * i / n, q = qAt(s), h = hauteur(q), x = X(s);
    fleches += `<line x1="${x.toFixed(1)}" y1="${(yb - 6 - h).toFixed(1)}" x2="${x.toFixed(1)}" y2="${yb - 6}" stroke="#1f5fa8" stroke-width="1.6" marker-end="url(#fl-arrow)"/>`;
  }
  const topPts = [...Array(n + 1)].map((_, i) => { const s = L * i / n; return `${X(s).toFixed(1)},${(yb - 6 - hauteur(qAt(s))).toFixed(1)}`; }).join(" ");

  // Charges ponctuelles
  let ponct = "";
  for (const tr of document.querySelectorAll("#p-list tr")) {
    if (tr.dataset.type !== "p") continue;
    const F = +tr.querySelector(".pv").value, a = +tr.querySelector(".pa").value, cat = tr.querySelector(".pc").value;
    const x = X(a);
    ponct += `<line x1="${x.toFixed(1)}" y1="${yb - 80}" x2="${x.toFixed(1)}" y2="${yb - 6}" stroke="#b42318" stroke-width="2.5" marker-end="url(#fl-arrow-rouge)"/>
      <text x="${(x + 6).toFixed(1)}" y="${yb - 84}" style="fill:#b42318;font-size:12px">${fmt(F, 1)} kN (${cat}) à a = ${fmt(a, 2)} m</text>`;
  }

  $("p-schema").innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <marker id="fl-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#1f5fa8"/></marker>
      <marker id="fl-arrow-rouge" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="#b42318"/></marker>
    </defs>
    <text x="${W / 2}" y="18" text-anchor="middle" style="fill:var(--text);font-size:13px;font-weight:600">Charges appliquées (valeurs caractéristiques)</text>
    <text x="${W / 2}" y="36" text-anchor="middle" style="fill:var(--muted);font-size:11px">Réparties : g<tspan baseline-shift="sub" font-size="8">k</tspan> = ${fmt(gk, 2)} + q<tspan baseline-shift="sub" font-size="8">k</tspan> = ${fmt(qk, 2)} kN/m${tris.length ? " ; triangulaires : " + tris.map(w => fmt(w, 2)).join(", ") + " kN/m à droite" : ""}</text>
    <polyline points="${topPts}" fill="none" stroke="#1f5fa8" stroke-width="1.5"/>
    ${fleches}
    ${ponct}
    <line x1="${x0}" y1="${yb}" x2="${x1}" y2="${yb}" stroke="var(--text)" stroke-width="6"/>
    <polygon points="${x0},${yb} ${x0 - 13},${yb + 18} ${x0 + 13},${yb + 18}" fill="var(--muted)"/>
    <line x1="${x0 - 18}" y1="${yb + 18}" x2="${x0 + 18}" y2="${yb + 18}" stroke="var(--muted)" stroke-width="2"/>
    <polygon points="${x1},${yb} ${x1 - 13},${yb + 18} ${x1 + 13},${yb + 18}" fill="var(--muted)"/>
    <line x1="${x1 - 18}" y1="${yb + 18}" x2="${x1 + 18}" y2="${yb + 18}" stroke="var(--muted)" stroke-width="2"/>
    <circle cx="${x1}" cy="${yb + 26}" r="3" fill="var(--muted)"/>
    <line x1="${x0}" y1="${yb + 40}" x2="${x1}" y2="${yb + 40}" stroke="var(--muted)"/>
    <line x1="${x0}" y1="${yb + 34}" x2="${x0}" y2="${yb + 46}" stroke="var(--muted)"/>
    <line x1="${x1}" y1="${yb + 34}" x2="${x1}" y2="${yb + 46}" stroke="var(--muted)"/>
    <text x="${W / 2}" y="${yb + 58}" text-anchor="middle" style="fill:var(--text);font-size:12px">L = ${fmt(L, 2)} m</text>
  </svg>`;
}

function schemaPoteau(N, Ly, Lz) {
  const W = 640, H = 270, xc = 320, yt = 80, yb = 230;
  $("t-schema").innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px" xmlns="http://www.w3.org/2000/svg">
    ${FLECHE_DEF}
    <text x="${xc + 90}" y="26" style="fill:var(--text);font-size:13px;font-weight:600">Effort normal : N<tspan baseline-shift="sub" font-size="9">Ed</tspan> = ${fmt(N, 0)} kN</text>
    <line x1="${xc}" y1="34" x2="${xc}" y2="${yt - 8}" stroke="#1f5fa8" stroke-width="2.5" marker-end="url(#fl-arrow)"/>
    <rect x="${xc - 34}" y="${yt - 8}" width="68" height="8" fill="var(--text)"/>
    <line x1="${xc}" y1="${yt}" x2="${xc}" y2="${yb}" stroke="var(--text)" stroke-width="12"/>
    <rect x="${xc - 50}" y="${yb}" width="100" height="12" fill="var(--muted)"/>
    <line x1="${xc - 60}" y1="${yb + 12}" x2="${xc + 60}" y2="${yb + 12}" stroke="var(--muted)" stroke-width="2"/>
    <line x1="${xc - 90}" y1="${yt}" x2="${xc - 90}" y2="${yb}" stroke="var(--muted)"/>
    <line x1="${xc - 96}" y1="${yt}" x2="${xc - 84}" y2="${yt}" stroke="var(--muted)"/>
    <line x1="${xc - 96}" y1="${yb}" x2="${xc - 84}" y2="${yb}" stroke="var(--muted)"/>
    <text x="${xc - 100}" y="${(yt + yb) / 2 + 4}" text-anchor="end" style="fill:var(--text);font-size:12px">L<tspan baseline-shift="sub" font-size="9">cr,y</tspan> = ${fmt(Ly, 2)} m</text>
    <line x1="${xc + 90}" y1="${yt}" x2="${xc + 90}" y2="${yb}" stroke="var(--muted)" stroke-dasharray="4 3"/>
    <line x1="${xc + 84}" y1="${yt}" x2="${xc + 96}" y2="${yt}" stroke="var(--muted)"/>
    <line x1="${xc + 84}" y1="${yb}" x2="${xc + 96}" y2="${yb}" stroke="var(--muted)"/>
    <text x="${xc + 100}" y="${(yt + yb) / 2 + 4}" text-anchor="start" style="fill:var(--muted);font-size:12px">L<tspan baseline-shift="sub" font-size="9">cr,z</tspan> = ${fmt(Lz, 2)} m</text>
    <text x="${xc}" y="${H - 8}" text-anchor="middle" style="fill:var(--muted);font-size:11px">Schéma indicatif : longueurs de flambement saisies par l'utilisateur (plan y-y et z-z)</text>
  </svg>`;
}

// ============ NAVIGATION ============
const CALC = { poutre: calcPoutre, poteau: calcPoteau, charges: calcCharges, assemblage: calcAssemblage, pluvial: calcPluvial, silo: calcSilo };
document.querySelectorAll(".tabs button").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tabs button").forEach(b => b.classList.toggle("active", b === btn));
    document.querySelectorAll(".panel").forEach(p => p.classList.toggle("active", p.id === btn.dataset.tab));
    CALC[btn.dataset.tab]();
  });
});
document.querySelectorAll(".panel input, .panel select").forEach(el => {
  el.addEventListener("input", () => CALC[el.closest(".panel").id]());
  el.addEventListener("change", () => CALC[el.closest(".panel").id]());
});
document.querySelectorAll("button.copy[data-copy]").forEach(btn => {
  btn.addEventListener("click", () => {
    const pre = btn.dataset.copy;
    const tbl = $(pre + "-res").closest("table");
    const txt = [$(pre + "-verdict").innerText, tbl ? tbl.innerText : "", $(pre + "-detail").innerText].join("\n\n");
    navigator.clipboard.writeText(txt).then(
      () => { btn.textContent = "Copié ✔"; setTimeout(() => btn.textContent = "Copier la note de calcul", 1500); },
      () => alert(txt)
    );
  });
});

// Gestion des charges ponctuelles et triangulaires de la poutre
function ajouterChargePoutre(type) {
  const tr = document.createElement("tr");
  tr.dataset.type = type;
  const valeur = type === "p" ? 10 : 2;
  const position = type === "p"
    ? `<td><input class="pa" type="number" min="0" step="0.1" value="3"></td>`
    : `<td class="hint">toute la portée</td>`;
  tr.innerHTML = `<td>${type === "p" ? "Ponctuelle" : "Triangulaire"}</td>
    <td><input class="pv" type="number" step="0.5" value="${valeur}"></td>${position}
    <td><select class="pc"><option value="Q">Exploitation Q</option><option value="G">Permanente G</option></select></td>
    <td><button class="del" title="Supprimer">✕</button></td>`;
  $("p-list").appendChild(tr);
  calcPoutre();
}
$("p-add-p").addEventListener("click", () => ajouterChargePoutre("p"));
$("p-add-t").addEventListener("click", () => ajouterChargePoutre("t"));
$("p-list").addEventListener("click", e => {
  if (e.target.classList.contains("del")) { e.target.closest("tr").remove(); calcPoutre(); }
});
$("poutre").addEventListener("input", () => calcPoutre());
$("poutre").addEventListener("change", () => calcPoutre());

CALC.poutre();
// Ouverture directe d'un onglet depuis l'accueil (ex. calculs_charpente_ec3.html#silo)
const ongletDemande = location.hash.slice(1);
if (ongletDemande && CALC[ongletDemande]) {
  const bouton = document.querySelector(`.tabs button[data-tab="${ongletDemande}"]`);
  if (bouton) bouton.click();
}
};
