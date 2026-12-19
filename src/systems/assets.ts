/** Runtime texture keys -> files in public/assets. Art is generated into art/generated and installed by tools/install-art.mjs. */
export const COURIER_IDS = ['piko', 'miso', 'turbo', 'bruno', 'foxy', 'vip'] as const;
export const POSES = ['idle', 'happy', 'sad', 'vehicle'] as const;
export const MAP_SEGMENTS = 10;

export const IMAGES: Record<string, string> = {
  ing_mushroom: 'ingredients/mushroom.png', ing_olive: 'ingredients/olive.png', ing_pepperoni: 'ingredients/pepperoni.png',
  ing_basil: 'ingredients/basil.png', ing_cheese: 'ingredients/cheese.png', ing_tomato: 'ingredients/tomato.png',
  obs_lock: 'obstacles/lock.png', obs_key: 'obstacles/key.png', obs_sauce: 'obstacles/sauce.png', obs_box: 'obstacles/box.png', obs_burnt: 'obstacles/burnt.png', ice: 'obstacles/ice.png',
  booster_cutter: 'boosters/cutter.png', booster_magnet: 'boosters/magnet.png', booster_mixer: 'boosters/mixer.png', booster_oven: 'boosters/oven.png',
  coin: 'currencies/coin.png', gem: 'currencies/gem.png', star: 'currencies/star.png', star_empty: 'currencies/star_empty.png', stopwatch: 'ui/navigation/stopwatch.png', gear: 'ui/navigation/gear.png',
  chest_red: 'rewards/chest.png', chest_gold: 'rewards/chest.png', chest_blue: 'rewards/chest.png', chest_purple: 'rewards/chest.png',
  sign_red: 'decorations/sign_red.png', sign_wood: 'decorations/sign_wood.png', sign_blue: 'decorations/sign_blue.png',
  nav_shop: 'ui/nav/shop.png', nav_trophy: 'ui/nav/trophy.png', nav_friends: 'ui/nav/friends.png', nav_tasks: 'ui/nav/tasks.png',
  nav_map: 'ui/nav/map.png', nav_kitchen: 'ui/nav/kitchen.png', nav_couriers: 'ui/nav/helmet.png',
  icon_calendar: 'ui/nav/calendar.png', icon_tasks: 'ui/nav/tasks.png', icon_gift: 'ui/nav/gift.png',
  btn_green: 'ui/kit/btn_green.png', btn_blue: 'ui/kit/btn_blue.png', btn_gold: 'ui/kit/btn_gold.png', btn_red: 'ui/kit/btn_red.png', btn_pink: 'ui/kit/btn_pink.png', btn_gray: 'ui/kit/btn_gray.png',
  panel_ivory: 'ui/kit/panel_ivory.png', banner: 'ui/kit/banner.png', panel_blue: 'ui/kit/panel_blue.png', panel_board: 'ui/kit/panel_board.png', tile: 'ui/kit/tile.png',
  hud_pill: 'ui/kit/hud_pill.png', hud_pill_ivory: 'ui/kit/hud_pill_ivory.png', btn_sq_green: 'ui/kit/btn_sq_green.png', btn_sq_blue: 'ui/kit/btn_sq_blue.png', btn_sq_ivory: 'ui/kit/btn_sq_ivory.png',
  logo: 'ui/logo.png', pizza_base: 'food/pizza/pizza_base.png',
  // clean, UI-free backgrounds
  bg_gameplay_header: 'backgrounds/v2/header.webp',
  bg_main_menu: 'backgrounds/v2/menu.webp', bg_home: 'backgrounds/v2/menu.webp', bg_level_intro: 'backgrounds/v2/menu.webp',
  bg_level_fail: 'backgrounds/v2/menu.webp', bg_level_win: 'backgrounds/v2/menu.webp', bg_shop: 'backgrounds/v2/menu.webp',
  bg_daily: 'backgrounds/v2/menu.webp', bg_settings: 'backgrounds/v2/menu.webp', bg_collection: 'backgrounds/v2/menu.webp',
  bg_rush_hour: 'backgrounds/v2/menu.webp', bg_courier_race: 'backgrounds/v2/map.webp', bg_giant_order: 'backgrounds/v2/menu.webp',
  bg_chef_challenge: 'backgrounds/v2/restaurant_new.webp', bg_vip_order: 'backgrounds/v2/restaurant_new.webp',
  rest_stage0: 'backgrounds/v2/restaurant_old.webp', rest_stage1: 'backgrounds/v2/restaurant_old.webp', rest_stage2: 'backgrounds/v2/restaurant_new.webp',
  bg_world_tour: 'backgrounds/v2/world.webp', bg_italy: 'backgrounds/v2/menu.webp',
  bg_usa: 'backgrounds/v2/countries/usa.webp', bg_japan: 'backgrounds/v2/countries/japan.webp', bg_turkey: 'backgrounds/v2/countries/turkey.webp',
  bg_mexico: 'backgrounds/v2/countries/mexico.webp', bg_france: 'backgrounds/v2/countries/france.webp',
};
// every courier has the same pose set: <id>_idle / _happy / _sad / _vehicle
for (const id of COURIER_IDS) for (const p of POSES) IMAGES[`${id}_${p}`] = `characters/${id}/${id}_${p}.png`;
for (let i = 1; i <= MAP_SEGMENTS; i++) { const s = String(i).padStart(2, '0'); IMAGES[`map_seg${s}`] = `backgrounds/v2/map/seg${s}.webp`; }
