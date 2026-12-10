const advisoryHeading = /<h3\b[^>]*>([\s\S]*?)<\/h3>/gi;

export function readDailyForecast(report) {
  const { time, precipitation_probability_max: probability, precipitation_sum: amount } = report?.daily ?? {};
  if (!Array.isArray(time)) return [];
  return time.flatMap((date, index) => {
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return [];
    const chance = probability?.[index];
    const millimetres = amount?.[index];
    return [{
      date,
      chance: Number.isFinite(chance) && chance >= 0 && chance <= 100 ? chance : null,
      millimetres: Number.isFinite(millimetres) && millimetres >= 0 ? millimetres : null,
    }];
  }).filter((day) => day.chance !== null || day.millimetres !== null);
}

export function readCycloneStatus(html) {
  if (typeof html !== 'string') return null;
  const page = html.replace(/<!--[\s\S]*?-->/g, '');
  for (const [, markup] of page.matchAll(advisoryHeading)) {
    const heading = markup.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/\s+/g, ' ').trim();
    if (/^No Active Tropical Cyclone outside the Philippine Area of Responsibility\.?$/i.test(heading)) {
      return 'none';
    }
  }
  return null;
}
