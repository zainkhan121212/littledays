import { scenes } from '../scene/media'

/** LittleDays paintings a month picture can start from (the app's own painted scenes). */
export const ARTS = [
  { id: 'spring_orchard', title: 'Spring orchard', scene: 'theme_spring_orchard' },
  { id: 'summer_meadow', title: 'Summer meadow', scene: 'hero_day_summer' },
  { id: 'lake_dawn', title: 'Lake at dawn', scene: 'theme_lake_dawn' },
  { id: 'mountain_air', title: 'Mountain air', scene: 'theme_mountain_air' },
  { id: 'golden_autumn', title: 'Golden autumn', scene: 'theme_golden_autumn' },
  { id: 'sunset', title: 'Summer sunset', scene: 'sunset_summer' },
  { id: 'winter_morning', title: 'Winter morning', scene: 'theme_winter_morning' },
  { id: 'moonlit_garden', title: 'Moonlit garden', scene: 'theme_moonlit_garden' },
  { id: 'paper_garden', title: 'Paper garden', scene: 'theme_paper_garden' },
]
export const artSource = (id?: string) =>
  scenes[(ARTS.find((a) => a.id === id) ?? ARTS[0]).scene].poster
