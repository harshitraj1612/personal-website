import { sources } from './sources.js';

// The catalog is deliberately separate from the photographic assets. Only the
// current image and thumbnails for the selected collection need to download.
const groups = {
  'Galaxies': [
    ['milky','Milky Way','Barred spiral','Our home galaxy','The Sun sits on the Orion Spur, between two larger spiral arms. From inside the disk we see a band of light. This view from above is a reconstruction based on star surveys.','Illustration','NASA/JPL-Caltech/R. Hurt (SSC/Caltech)'],
    ['m31','Andromeda','M31 · Spiral','~2.5 million light-years','Trace the dark lanes across this Hubble mosaic. They are clouds of dust blocking light from the stars behind them. Andromeda is the closest large spiral galaxy to ours.','Hubble mosaic','NASA, ESA, B. Williams, Z. Chen, L. Johnson and J. DePasquale'],
    ['m51','Whirlpool','M51 · Spiral','~31 million light-years','Follow the spiral arm that curves toward a smaller companion. The pink knots along the arms mark clouds where massive young stars light up hydrogen gas.','Hubble image','NASA, ESA, S. Beckwith and the Hubble Heritage Team'],
    ['m104','Sombrero','M104 · Virgo','~28 million light-years','We see this galaxy almost edge-on. A broad ring of dust cuts a dark stripe across the luminous central bulge, giving the galaxy its hat-like shape.','Hubble image','NASA and the Hubble Heritage Team (STScI/AURA)'],
    ['m87','Messier 87','M87 · Elliptical','~54 million light-years','The bright center hides a supermassive black hole. A narrow jet of energetic particles streams out from near it, stretching thousands of light-years into space.','Hubble image','NASA, ESA and the Hubble Heritage Team (STScI/AURA)']
  ],
  'Solar System': [
    ['solar','Solar System','Milky Way · Orion Spur','One star · Eight planets','Four rocky worlds orbit closest to the Sun. Beyond the asteroid belt lie two gas giants and two ice giants. Select a world below to explore it.','Illustration · Sizes and spacing exaggerated','NASA'],
    ['sun','Sun','Star · G type','~8 light-minutes from Earth','Hydrogen nuclei fuse into helium deep inside the Sun. The energy released there eventually streams into space as the light and heat that reach Earth.','Solar observation','SOHO / ESA and NASA'],
    ['mercury','Mercury','01 · Rocky planet','Year · 88 Earth days','Mercury races around the Sun faster than any other planet. Even here, ice survives inside permanently shadowed craters near the poles.','MESSENGER image','NASA/JHUAPL/Carnegie Institution of Washington'],
    ['venus','Venus','02 · Rocky planet','Year · 225 Earth days','A thick carbon dioxide atmosphere traps heat beneath the clouds. Venus has the hottest surface of any planet in our system, even though Mercury is closer to the Sun.','Mariner 10 image','NASA/JPL-Caltech'],
    ['earth','Earth','03 · Rocky planet','Year · 365.25 days','Look for the white swirls over blue oceans. Clouds carry water around a planet where rain, rivers, ice and seas continually exchange it.','Earth observation','NASA/Goddard'],
    ['mars','Mars','04 · Rocky planet','Year · 687 Earth days','Iron minerals oxidize in the dust, giving Mars its red color. Ancient river channels and deltas preserve evidence that water once flowed across the surface.','Viking mosaic','NASA/JPL-Caltech'],
    ['jupiter','Jupiter','05 · Gas giant','Year · 11.9 Earth years','The alternating cloud bands move in opposing directions. Among the storms embedded in them is the Great Red Spot, a giant vortex watched for centuries.','Jupiter observation','NASA/JPL-Caltech'],
    ['saturn','Saturn','06 · Gas giant','Year · 29.4 Earth years','The rings look continuous from far away. Up close they resolve into separate pieces of ice and rock, each following its own orbit around Saturn.','Cassini mosaic','NASA/JPL-Caltech/Space Science Institute'],
    ['uranus','Uranus','07 · Ice giant','Year · 84 Earth years','Uranus spins almost on its side. For part of its long orbit, one pole points toward the Sun while the other spends years in darkness.','Voyager 2 image','NASA/JPL-Caltech'],
    ['neptune','Neptune','08 · Ice giant','Year · 165 Earth years','Small deviations in the orbit of Uranus helped mathematicians predict where to find Neptune. Astronomers confirmed the planet through a telescope in 1846.','Voyager 2 image','NASA/JPL-Caltech']
  ],
  'Moons & dwarfs': [
    ['moon','Moon','Natural satellite','Orbits Earth','The Moon takes as long to spin once as it does to travel around Earth. That synchronization keeps nearly the same lunar face turned toward us.','Earth and Moon','NASA'],
    ['europa','Europa','Icy moon','Orbits Jupiter','Long fractures crisscross the crust. Magnetic measurements from Galileo suggest a conducting layer beneath the ice, likely a salty ocean.','Surface view','NASA/JPL-Caltech/SETI Institute'],
    ['titan','Titan','Natural satellite','Orbits Saturn','Titan has rain, rivers and lakes. In the extreme cold, liquid methane and ethane play much of the role that water plays on Earth.','Cassini image','NASA/JPL-Caltech/Space Science Institute'],
    ['enceladus','Enceladus','Icy moon','Orbits Saturn','The backlit spray comes from fractures near the south pole. Cassini flew through this plume and sampled material escaping from the ocean below.','Cassini image','NASA/JPL-Caltech/Space Science Institute'],
    ['ceres','Ceres','Dwarf planet','Main asteroid belt','Dawn found brilliant white patches in Occator crater. Salt deposits mark places where briny liquid reached the surface and the water disappeared.','Dawn image','NASA/JPL-Caltech/UCLA/MPS/DLR/IDA'],
    ['pluto','Pluto','Dwarf planet','Kuiper belt','The pale heart includes a plain of nitrogen ice called Sputnik Planitia. New Horizons found signs that this ice slowly flows like a glacier.','New Horizons image','NASA/JHUAPL/SwRI']
  ],
  'Other systems': [
    ['trappist','TRAPPIST-1 e','Rocky exoplanet','Year · 6.1 Earth days','Seven known planets circle the same cool red star. When this planet passes in front of it, the tiny dip in starlight lets us estimate the planet’s size.','Artist’s concept','NASA'],
    ['kepler','Kepler-16 b','Circumbinary planet','Year · 229 Earth days','A pair of stars orbit each other at the center of this system. Kepler measured the planet crossing in front of both stars, revealing a world with two sunsets.','Artist’s concept','NASA/JPL-Caltech'],
    ['proxima','Proxima Centauri b','Exoplanet · Alpha Centauri system','Year · 11.2 Earth days','This planet tugs on the nearest star to our Sun. Astronomers detected the resulting shifts in the star’s light and announced the discovery in 2016.','Illustrative view','NASA']
  ],
  'Deep space': [
    ['sgra','Sagittarius A*','Supermassive black hole','~4 million solar masses','At the heart of the Milky Way, gravity bends light from hot gas around the black hole. The orange ring in the radio image surrounds a dark shadow. The disk in the simulation is an idealized illustration.','Radio image · 1.3 mm','Event Horizon Telescope Collaboration'],
    ['m42','Orion Nebula','M42 · Stellar nursery','~1,500 light-years','Young stars bathe this cloud in ultraviolet light. Look near the bright center for the Trapezium, a group of massive stars carving a cavity in the gas.','Hubble mosaic','NASA, ESA, M. Robberto and the Hubble Space Telescope Orion Treasury Project Team'],
    ['crab','Crab Nebula','M1 · Supernova remnant','~6,500 light-years','In 1054 observers recorded a new point of light in the sky. Today its expanding debris surrounds a spinning neutron star that powers the blue glow.','Hubble mosaic','NASA, ESA, J. Hester and A. Loll']
  ],
  'Spacecraft': [
    ['voyager','Voyager 1','Interstellar probe','Launch · 1977','After visiting Jupiter and Saturn, Voyager crossed the boundary of the solar wind in 2012. Its Golden Record carries sounds and images of Earth.','Artist’s concept','NASA/JPL-Caltech'],
    ['apollo','Apollo 11','Crewed lunar mission','Launch · 1969','Eagle carried Neil Armstrong and Buzz Aldrin to the Sea of Tranquility. Michael Collins stayed in lunar orbit aboard Columbia. The photograph shows Aldrin on the Moon.','Lunar surface photograph','NASA / Neil Armstrong'],
    ['hubble','Hubble','Space telescope','Launch · 1990','Orbiting above Earth’s atmosphere gives Hubble a clear view from ultraviolet to near infrared. Astronauts visited five times to repair and upgrade it.','Orbital photograph','NASA'],
    ['webb','James Webb','Infrared telescope','Launch · 2021','Eighteen gold-coated mirror segments collect infrared light. A five-layer sunshield helps the instruments stay cold enough to detect faint, distant galaxies.','Artist’s concept','NASA/ESA/CSA'],
    ['iss','International Space Station','Crewed orbital laboratory','Assembly began · 1998','Built in pieces in low Earth orbit, the station has hosted continuous human habitation since 2000. Its crews see roughly sixteen sunrises each day.','Orbital photograph','NASA'],
    ['cassini','Cassini','Saturn orbiter','Launch · 1997','Cassini delivered the Huygens probe to Titan and spent thirteen years orbiting Saturn. Its final dive into the atmosphere protected nearby moons from contamination.','Artist’s concept','NASA/JPL-Caltech'],
    ['jw','Juno','Jupiter orbiter','Launch · 2011','Three large solar arrays power Juno far from the Sun. Close passes over Jupiter’s poles revealed tightly packed patterns of giant cyclones.','Artist’s concept','NASA/JPL-Caltech/SwRI'],
    ['newhorizons','New Horizons','Kuiper belt probe','Launch · 2006','A flyby in 2015 transformed Pluto from a distant blur into a landscape of ice and mountains. The probe later passed the double-lobed world Arrokoth.','Artist’s concept','NASA/JHUAPL/SwRI'],
    ['perseverance','Perseverance','Mars rover','Launch · 2020','At Jezero crater the rover explores the remains of an ancient river delta. Its drill collects rock cores and seals them in tubes for possible return to Earth.','Mars surface image','NASA/JPL-Caltech'],
    ['parker','Parker Solar Probe','Solar probe','Launch · 2018','A carbon shield protects the spacecraft near the Sun. In 2021 it crossed into the corona, directly sampling the outer atmosphere of our star.','Spacecraft preparation','NASA'],
    ['chandra','Chandra','X-ray observatory','Launch · 1999','X-rays graze nested mirrors at shallow angles. The telescope uses them to reveal hot gas in galaxy clusters and matter heated near black holes.','Artist’s concept','NASA/CXC']
  ]
};

export const catalog = Object.entries(groups).flatMap(([group, entries]) =>
  entries.map(([id, name, type, metric, description, format, credit]) =>
    ({id, group, name, type, metric, description, format, credit, ...sources[id]}))
);
