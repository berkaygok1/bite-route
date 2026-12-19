import { BootScene, PreloadScene } from './BootScenes';
import { GameplayScene } from './GameplayScene';
import { HomeScene, LevelIntroScene, LevelMapScene, MainMenuScene } from './MenuScenes';
import { CouriersScene, DailyScene, EventsScene, ProfileScene, RestaurantScene, SettingsScene, ShopScene, WorldTourScene } from './MetaScenes';
import { ResultScene } from './ResultScene';

export const SCENES = [
  BootScene, PreloadScene, MainMenuScene, HomeScene, LevelMapScene, LevelIntroScene, GameplayScene, ResultScene,
  RestaurantScene, CouriersScene, ShopScene, DailyScene, SettingsScene, WorldTourScene, EventsScene, ProfileScene,
];
