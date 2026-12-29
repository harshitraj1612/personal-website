// Positions use the original panorama's 1600 × 912.6 coordinate space.
// An illustrative pattern speed, radians per second of active sky time.
export const core = [972, 375];
export const patternSpeed = .0255;

// Match the panorama to the actual crop, including pixel density. Reserve
// sampling headroom for the tilted lanes and the foreground planet. Limit
// supersampling on large displays without undersizing the CSS viewport.
export function skyQuality(width,height,dpr=1,limit=8000) {
  const portrait=width<720 && height>width;
  const scale=Math.max(width/1300,height/(portrait?686:860));
  const ratio=Math.max(1,Math.min(3,dpr,Math.sqrt(9000000/(width*height))));
  const needed=1600*scale*ratio*1.2;
  const sizes=[1600,3200,5600,8000].filter(s=>s<=Math.min(limit,portrait?5600:8000));
  const textureWidth=sizes.find(s=>s>=needed) || sizes.at(-1);
  return {ratio,scale,textureWidth};
}

export function galaxyPhase(seconds) {
  return (seconds * patternSpeed) % (2 * Math.PI);
}

// Project a nearer orbit into the free space beside the type. Start at the
// original framing. As the planet moves away it subtends a smaller angle.
export function planetOrbit(phase, fw, fh, portrait) {
  const c = Math.cos(phase), s = Math.sin(phase);
  const depth = 1 / (1 + (portrait ? .49 : .24) * (1 - c));
  const x = portrait ? -.88*c + .10*s : -.27*c - .32*s;
  const y = portrait ? -.08*c - .18*s : .66*c - .13*s;
  return [core[0] + fw*x*depth, core[1] + fh*y*depth, depth];
}
