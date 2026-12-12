---
hereabouts: patch
---

Unit conversion uses exact factors. Cubic inches, cubic feet, pound-force-feet, inches and millimeters of mercury and troy ounces had rounded factors: 1 cubic inch gave `16.38706400000061332323270594` cm³ (now `16.387064`), 1 lbf·ft gave `1.35582` N·m (now `1.3558179483314004`), and the troy ounce used CLDR's rounded 0.03110348 kg (now 480 grains, 31.1034768 g). A millimeter of mercury is CLDR's 133.322387415 Pa, not the torr. 1 cubic meter converted to 1,000,000,000 cm³; it now gives 1,000,000.
