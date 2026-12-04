// Tunables for Vela Drift: one place for every number the game balances on.
// Nothing here is read from the network; the game is static files only.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const WORLD_R = 3600; // the Reach is a disc this far from Aureline, the star

export const SHIP = {
  radius: 14,
  thrust: 260, // px/s^2 while a thrust key is held
  maxSpeed: 420,
  brake: 340, // px/s^2 while Space is held
  turnRate: 5.2, // rad/s toward the velocity heading
  fuelBurn: 2.6, // fuel per second of thrust
  fuelMax: 100,
  hullMax: 100,
  oreMax: 60,
  scanRange: 260, // px from a body's edge
  scanTime: 2.2, // seconds of holding E to finish a scan
  mineRate: 6, // ore per second while mining
  dockRange: 190, // px from Port Meridian's centre to dock
};

export const ECONOMY = {
  scanCredit: 40, // credits paid for a first scan
  dataPerScan: 12, // chart data per scanned body
  orePrice: 9, // credits per unit of ore sold at the dock
  fuelPrice: 0, // refuelling at Port Meridian is free: the Reach funds its surveyors
  repairRate: 6, // hull per second while docked
  refuelRate: 22, // fuel per second while docked
  winBonus: 500, // credits added to the score on a completed chart
};

export const HAZARDS = {
  flarePeriod: 48, // seconds between solar flares
  flareWarn: 4, // seconds of warning before a flare bites
  flareLength: 7, // seconds a flare lasts
  flareRange: 980, // px from the star inside which a flare burns hull
  flareDps: 9, // hull per second inside a flare
  asteroidDamage: 14,
  strandedSeconds: 8, // adrift with no fuel before the mission is lost
};

export const BEST_KEY = 'vela-drift-best-score';
export const STEP = 1 / 60; // fixed simulation step, seconds
