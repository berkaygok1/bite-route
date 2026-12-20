import { BootScene, PreloadScene } from './BootScenes';
import { GameplayScene } from './GameplayScene';
import { HomeScene, LevelIntroScene, LevelMapScene } from './MenuScenes';
import { CouriersScene, DailyScene, EventsScene, ProfileScene, RestaurantScene, SettingsScene, ShopScene, WorldTourScene } from './MetaScenes';
import { LeagueScene } from './LeagueScene';
import { MemoryScene, WheelScene } from './MiniGames';
import { CatchScene, DashScene, SimonScene, SliceScene, StackScene } from './ArcadeGames';
import { ResultScene } from './ResultScene';

export const SCENES = [
  BootScene, PreloadScene, HomeScene, LevelMapScene, LevelIntroScene, GameplayScene, ResultScene,
  RestaurantScene, CouriersScene, ShopScene, DailyScene, SettingsScene, WorldTourScene, EventsScene, ProfileScene, LeagueScene, WheelScene, MemoryScene, DashScene, CatchScene, StackScene, SliceScene, SimonScene,
];
