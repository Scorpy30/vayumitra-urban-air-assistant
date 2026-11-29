import type {
  AirQualityReport,
  HouseholdProfile,
  IndoorHack,
  VentilationWindow,
} from '../types/airQuality';
import { hasVulnerableMembers } from './routinePlanner';

/**
 * Generates prioritized indoor air quality hacks tailored to the household's home setup.
 */
export function buildIndoorHacks(
  report: AirQualityReport,
  profile: HouseholdProfile,
  ventilationWindow: VentilationWindow,
): IndoorHack[] {
  const pm25 = report.pollutants.pm2_5;
  const vulnerable = hasVulnerableMembers(profile);

  const hacks: IndoorHack[] = [
    {
      id: 'ventilation-timing',
      title: ventilationWindow.shouldOpenWindows
        ? `Cross-Ventilate Only During ${ventilationWindow.startLabel}–${ventilationWindow.endLabel}`
        : 'Seal Window Gaps & Hold Natural Ventilation',
      category: 'Ventilation',
      priority: 'Essential',
      actionDetail: ventilationWindow.guidance,
      whyItWorks:
        'Outdoor PM2.5 swings 2–3× across 24 hours; timing airflow to the midday trough prevents overnight smog from saturating bedroom walls and curtains.',
      estimatedIndoorPmReductionPct: 16,
      budgetTag: 'Free',
    },
  ];

  if (profile.hasHepaPurifier) {
    hacks.push({
      id: 'hepa-placement',
      title: 'Run HEPA Purifier Continuously in Closed Sleeping Room',
      category: 'Filtration',
      priority: 'Essential',
      actionDetail: `Close bedroom doors/windows and run your True HEPA purifier at Medium–High 45 min before bedtime${vulnerable ? ' (prioritize kids/senior bedroom)' : ''}. Keep 30 cm clearance around intake.`,
      whyItWorks:
        'A correctly sized True HEPA purifier delivers 4–5 Air Changes per Hour (ACH), cutting indoor PM2.5 by 55–75% when doors stay shut.',
      estimatedIndoorPmReductionPct: 48,
      budgetTag: 'Appliance',
    });
  } else {
    hacks.push({
      id: 'diy-corsi-rosenthal',
      title: 'Build a Low-Cost Box-Fan + MERV-13 / HEPA Filter Unit',
      category: 'Filtration',
      priority: pm25 >= 90 ? 'Essential' : 'High Impact',
      actionDetail:
        'Tape a MERV-13 / replacement HEPA filter panel cleanly behind a standard 16–20" box/table fan (seal frame gaps with masking tape) for the main sleeping room.',
      whyItWorks:
        'Independent lab tests show DIY fan-filter boxes achieve CADR comparable to mid-range purifiers at ~25% of the cost during winter smog episodes.',
      estimatedIndoorPmReductionPct: 36,
      budgetTag: 'Low Cost',
    });
  }

  if (profile.usesIncenseOrCoils) {
    hacks.push({
      id: 'stop-indoor-smoke',
      title: 'Pause Agarbatti, Dhoop & Mosquito Coils Indoors',
      category: 'Source Control',
      priority: 'Essential',
      actionDetail:
        'Switch from burning incense/dhoop or mosquito coils to electric liquid vaporizers, window mesh screens, or non-smoke camphor/essential-oil water diffusers.',
      whyItWorks:
        'One burning mosquito coil or dhoop stick in a closed winter room spikes indoor PM2.5 by 150–400 µg/m³—often worse than peak outdoor Delhi traffic.',
      estimatedIndoorPmReductionPct: 24,
      budgetTag: 'Free',
    });
  }

  hacks.push({
    id: 'kitchen-exhaust',
    title: profile.hasKitchenChimney
      ? 'Pre-Run Chimney 2 Min Before Tadka & Keep Kitchen Door Shut'
      : 'Run Exhaust Fan + Crack Kitchen Window During Tadka/Frying',
    category: 'Source Control',
    priority: 'High Impact',
    actionDetail:
      profile.cookingFuel === 'induction'
        ? 'Keep lids on pans and run exhaust during high-heat frying to capture cooking oil aerosols.'
        : 'Turn on exhaust before lighting LPG, use back burners under the hood, and boil/steam with electric appliances where possible.',
    whyItWorks:
      'High-heat Indian tadka/frying and gas combustion generate ultrafine PM2.5 and NO₂ spikes inside the home that linger for hours without local capture.',
    estimatedIndoorPmReductionPct: 18,
    budgetTag: 'Free',
  });

  hacks.push({
    id: 'wet-mopping',
    title: 'Replace Dry Broom Sweeping with Daily Wet Mopping',
    category: 'Cleaning & Plants',
    priority: 'High Impact',
    actionDetail:
      'Wet-mop floors and wipe window sills with a damp microfiber cloth every morning instead of dry jhadu sweeping.',
    whyItWorks: `Dry sweeping re-suspends settled PM10 road dust (currently ${Math.round(report.pollutants.pm10)} µg/m³ outdoors) right into children’s breathing zone.`,
    estimatedIndoorPmReductionPct: 12,
    budgetTag: 'Free',
  });

  hacks.push({
    id: 'indoor-plants-reality',
    title: profile.hasIndoorPlants
      ? 'Maintain Existing Areca Palm / Snake Plant Leaves Dust-Free'
      : 'Add Wipeable Snake Plant & Areca Palm (With Honest Limits)',
    category: 'Cleaning & Plants',
    priority: 'Bonus',
    actionDetail:
      'Keep Areca Palm, Snake Plant, or Money Plant leaves wiped weekly with a damp cloth; pair with filtration rather than relying on plants alone for PM2.5.',
    whyItWorks:
      'Plants slightly buffer indoor humidity and trace VOCs, though sealed rooms need mechanical HEPA/MERV filtration to meaningfully remove fine PM2.5 soot.',
    estimatedIndoorPmReductionPct: 4,
    budgetTag: 'Low Cost',
  });

  return hacks;
}

