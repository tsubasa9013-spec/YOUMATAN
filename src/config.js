export const W = 540, H = 720;
export const DIFFICULTIES = [
  {name:'EASY', jp:'易', hp:0.72, speed:0.76, density:0.72, score:0.7, color:'#8ed9d0'},
  {name:'NORMAL', jp:'標準', hp:1, speed:1, density:1, score:1, color:'#e8d39b'},
  {name:'HARD', jp:'難', hp:1.3, speed:1.16, density:1.2, score:1.5, color:'#efa36e'},
  {name:'LUNATIC', jp:'狂', hp:1.7, speed:1.34, density:1.48, score:2.2, color:'#e77eae'},
  {name:'NIGHTMARE', jp:'悪夢', hp:2.05, speed:1.52, density:1.8, score:3.2, color:'#bba0ff'}
];
export const ABILITIES = [
  {id:'homing',name:'誘導',en:'HOMING',desc:'敵を追尾する光弾。威力は控えめ。',color:'#8be8f1'},
  {id:'focus',name:'収束',en:'FOCUSED',desc:'正面へ高威力の貫通弾を放つ。',color:'#f6d28c'},
  {id:'spread',name:'拡散',en:'SPREAD',desc:'広範囲へ複数の弾をばらまく。',color:'#df9ce8'}
];
export const STAGES = [
  {name:'薄明の境界',sub:'THE BORDER OF TWILIGHT',boss:'境界守・シオン',color:'#8176c8',bg:'#100f27'},
  {name:'忘却の水鏡',sub:'THE MIRROR OF FORGETTING',boss:'水鏡の主・ミナモ',color:'#61b9cb',bg:'#091b2a'},
  {name:'常夜の回廊',sub:'THE CORRIDOR OF ETERNAL NIGHT',boss:'夜渡り・クロハ',color:'#a17acb',bg:'#180e29'},
  {name:'紅蓮の祭壇',sub:'THE ALTAR OF EMBERS',boss:'火守・アカネ',color:'#df846c',bg:'#281018'},
  {name:'空蝉の庭',sub:'THE GARDEN OF EMPTY SHELLS',boss:'殻姫・ウツロ',color:'#8fbf9b',bg:'#0d211d'},
  {name:'終端の星詠',sub:'THE LAST STAR ORACLE',boss:'星詠・ヨル',color:'#d5b4ed',bg:'#17102a'},
  {name:'無銘の底',sub:'THE NAMELESS ABYSS',boss:'無銘の妖・？？？',color:'#d9e0ef',bg:'#070a16',extra:true}
];
export const SAVE_KEY = 'yomatan.web.v1';
