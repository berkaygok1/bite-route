import COUNTRY_PROPS from '../data/countryProps.json';

/** Runtime texture keys -> files in public/assets. Art is generated into art/generated and installed by tools/install-art.mjs. */
export const COURIER_IDS = ['gigi', 'eagle', 'crane', 'wolf', 'xolo', 'rooster', 'panda', 'tiger', 'toucan', 'bear'] as const;
export const POSES = ['stand', 'happy', 'sad', 'ride'] as const;

export const IMAGES: Record<string, string> = {
  ing_mushroom: 'ingredients/mushroom.webp', ing_olive: 'ingredients/olive.webp', ing_pepperoni: 'ingredients/pepperoni.webp',
  ing_basil: 'ingredients/basil.webp', ing_cheese: 'ingredients/cheese.webp', ing_salt: 'ingredients/salt.webp', ing_tomato: 'ingredients/tomato.webp',
  obs_lock: 'obstacles/lock.webp', obs_key: 'obstacles/key.webp', obs_sauce: 'obstacles/sauce.webp', obs_box: 'obstacles/box.webp', obs_burnt: 'obstacles/burnt.webp', ice: 'obstacles/ice.webp',
  booster_cutter: 'boosters/cutter.webp', booster_magnet: 'boosters/magnet.webp', booster_mixer: 'boosters/mixer.webp', booster_oven: 'boosters/oven.webp',
  coin: 'currencies/coin.webp', gem: 'currencies/gem.webp', star: 'currencies/star.webp', star_empty: 'currencies/star_empty.webp', stopwatch: 'ui/navigation/stopwatch.webp', heart: 'ui/heart.webp', gear: 'ui/navigation/gear.webp',
  chest_red: 'rewards/chest.webp', chest_gold: 'rewards/chest.webp', chest_blue: 'rewards/chest.webp', chest_purple: 'rewards/chest.webp',
  sign_red: 'decorations/sign_red.webp', sign_wood: 'decorations/sign_wood.webp', sign_blue: 'decorations/sign_blue.webp',
  nav_shop: 'ui/nav/shop.webp', nav_trophy: 'ui/nav/trophy.webp', nav_friends: 'ui/nav/friends.webp', nav_tasks: 'ui/nav/tasks.webp',
  nav_map: 'ui/nav/map.webp', nav_kitchen: 'ui/nav/kitchen.webp', nav_couriers: 'ui/nav/helmet.webp',
  icon_calendar: 'ui/nav/calendar.webp', icon_tasks: 'ui/nav/tasks.webp', icon_gift: 'ui/nav/gift.webp',
  nav_restaurant: 'ui/nav/restaurant.webp', nav_profile: 'ui/nav/profile.webp', nav_world: 'ui/nav/world.webp', laurel: 'ui/laurel.webp',
  coins_s: 'shop/coins_s.webp', coins_m: 'shop/coins_m.webp', coins_l: 'shop/coins_l.webp', gems_s: 'shop/gems_s.webp', gems_m: 'shop/gems_m.webp', gems_l: 'shop/gems_l.webp',
  btn_green: 'ui/kit/btn_green.webp', btn_blue: 'ui/kit/btn_blue.webp', btn_gold: 'ui/kit/btn_gold.webp', btn_red: 'ui/kit/btn_red.webp', btn_pink: 'ui/kit/btn_pink.webp', btn_gray: 'ui/kit/btn_gray.webp',
  panel_ivory: 'ui/kit/panel_ivory.webp', banner: 'ui/kit/banner.webp', panel_blue: 'ui/kit/panel_blue.webp', panel_board: 'ui/kit/panel_board.webp', tile: 'ui/kit/tile.webp',
  hud_pill: 'ui/kit/hud_pill.webp', hud_pill_ivory: 'ui/kit/hud_pill_ivory.webp', btn_sq_green: 'ui/kit/btn_sq_green.webp', btn_sq_blue: 'ui/kit/btn_sq_blue.webp', btn_sq_ivory: 'ui/kit/btn_sq_ivory.webp',
  logo: 'ui/logo.webp', pizza_base: 'food/pizza/pizza_base.webp',
  // clean, UI-free backgrounds
  bg_gameplay_header: 'backgrounds/v2/header.webp',
  bg_main_menu: 'backgrounds/v2/menu.webp', // every screen without a background of its own uses this one (BaseScene.bg)
  bg_courier_race: 'backgrounds/v2/maps/italy/t06.webp',
  bg_chef_challenge: 'backgrounds/v2/restaurant_new.webp', bg_vip_order: 'backgrounds/v2/restaurant_new.webp',
  rest_stage0: 'backgrounds/v2/restaurant_old.webp',
  bg_world_tour: 'backgrounds/v2/world.webp',
  bg_usa: 'backgrounds/v2/countries/usa.webp', bg_japan: 'backgrounds/v2/countries/japan.webp', bg_turkey: 'backgrounds/v2/countries/turkey.webp',
  bg_mexico: 'backgrounds/v2/countries/mexico.webp', bg_france: 'backgrounds/v2/countries/france.webp',
  bg_china: 'backgrounds/v2/countries/china.webp', bg_india: 'backgrounds/v2/countries/india.webp',
  bg_brazil: 'backgrounds/v2/countries/brazil.webp', bg_korea: 'backgrounds/v2/countries/korea.webp',
  rest_interior: 'backgrounds/v2/restaurant_interior.webp', special_popcorn: 'specials/popcorn.webp', fx_salt: 'specials/saltburst.webp', bg_league: 'backgrounds/v2/league.webp', cup_gold: 'ui/cup_gold.webp', cup_silver: 'ui/cup_silver.webp', cup_bronze: 'ui/cup_bronze.webp', fx_kernel: 'fx/kernel.webp', heart_inf: 'ui/heart_inf.webp', dish_usa_base: 'food/usa/dish_base.webp',
};
// every courier has the same pose set: <id>_stand (also the portrait) / _happy / _sad / _ride
for (const id of COURIER_IDS) for (const p of POSES) IMAGES[`${id}_${p}`] = `characters/${id}/${id}_${p}.webp`;
// each country's own restaurant, its sidewalk decorations, and the customers who visit
for (const [c, list] of Object.entries(COUNTRY_PROPS)) { IMAGES[`rest_${c}`] = `backgrounds/v2/restaurants/${c}.webp`; for (const k of list) IMAGES[`cprop_${c}_${k}`] = `cprops/${c}/${k}.webp`; }
export const CUSTOMER_IDS = ['panda', 'dog', 'sheep', 'raccoon', 'owl', 'hippo'] as const;
for (const k of CUSTOMER_IDS) IMAGES[`cust_${k}`] = `customers/${k}.webp`;
export const VEHICLE_IDS = ['classic', 'mint', 'sport', 'pizza', 'electric', 'gold'] as const;
for (const v of VEHICLE_IDS) IMAGES[`veh_${v}`] = `vehicles/${v}.webp`;
/** see-through layers of the renovated storefront (tools/build-restaurant.mjs) */
export const REST_LAYERS = ['clean', 'walls', 'door', 'windows', 'awning', 'cleanwall', 'awningwall'] as const;
for (const k of REST_LAYERS) for (let i = 0; i < 3; i++) IMAGES[`rl_${k}_${i}`] = `backgrounds/v2/restaurant/${k}_${i}.webp`;
for (const k of ['dining', 'chandelier', 'painting', 'bar', 'aquarium', 'piano', 'jukebox', 'cakes']) IMAGES[`int_${k}`] = `interior/${k}.webp`;
for (const k of ['bun_top', 'patty', 'cheddar', 'lettuce', 'onion', 'pickle']) IMAGES[`lay_usa_${k}`] = `layers/usa/${k}.webp`;
// prepared pieces placed on each country's dish
for (const k of ['rice', 'salmon', 'tuna', 'nori', 'cucumber', 'shrimp', 'lavash', 'doner', 'parsley', 'green_pepper', 'lemon', 'tortilla', 'beans', 'chicken', 'avocado', 'chili', 'corn', 'crepe', 'strawberry', 'chocolate', 'banana', 'cream', 'blueberry']) IMAGES[`top_${k}`] = `toppings/${k}.webp`;
for (const k of ['mushroom', 'olive', 'pepperoni', 'basil', 'cheese', 'tomato']) IMAGES[`top_${k}`] = `toppings/${k}.webp`;
/** renovation props: prop_<task>_<option> (see RENOVATION in data/gameData.ts) */
export const PROP_TASKS = ['plants', 'tables', 'lights', 'fountain', 'kitchen', 'counter', 'oven', 'garden', 'grand'] as const;
for (const k of PROP_TASKS) for (let i = 0; i < 3; i++) IMAGES[`prop_${k}_${i}`] = `props/${k}_${i}.webp`;
// per-country board ingredients, dish bases, packaging and counter headers
for (const id of ['bun', 'patty', 'lettuce', 'cheddar', 'onion', 'pickle', 'rice', 'salmon', 'tuna', 'nori', 'cucumber', 'shrimp', 'lavash', 'doner', 'parsley', 'green_pepper', 'lemon', 'tortilla', 'beans', 'chicken', 'avocado', 'chili', 'corn', 'crepe', 'strawberry', 'chocolate', 'banana', 'cream', 'blueberry', 'noodles', 'dumpling', 'bokchoy', 'egg', 'springonion', 'shiitake', 'naan', 'paneer', 'chickpea', 'curry_leaf', 'mango', 'pepper', ...['acai', 'granola', 'kiwi', 'coconut', 'papaya', 'passionfruit', 'kimchi', 'bulgogi', 'sprouts', 'carrot', 'gochujang', 'fried_egg']]) IMAGES[`ing_${id}`] = `ingredients/${id}.webp`;
for (const c of ['usa', 'japan', 'turkey', 'mexico', 'france', 'china', 'india', 'brazil', 'korea']) {
  IMAGES[`dish_${c}`] = `food/${c}/dish.webp`;
  IMAGES[`pack_${c}`] = `food/${c}/pack.webp`;
  IMAGES[`hdr_${c}`] = `backgrounds/v2/headers/${c}.webp`;
}

// Codex art that replaces the old code-drawn pieces: loaded as cx_<key>, swapped in under <key> when loading ends (PreloadScene)
export const CX_REPLACE: Record<string, string> = { check: 'check', clip: 'clip', ice_crack: 'ice_crack', arrow: 'arrow', hand: 'hand', lock: 'lock_small', node_green: 'node_green', node_gold: 'node_gold', node_gray: 'node_gray' };
for (const k of Object.keys(CX_REPLACE)) IMAGES[`cx_${k}`] = `ui/cx/${k}.webp`;
for (const k of ['ad', 'medal_bronze', 'medal_silver', 'medal_gold', 'update']) IMAGES[k === 'ad' ? 'ui_ad' : k === 'update' ? 'ui_update' : k] = `ui/${k}.webp`;
for (const c of ['italy', 'usa', 'japan', 'turkey', 'mexico', 'france', 'china', 'india', 'brazil', 'korea']) { IMAGES[`flag_${c}`] = `flags/${c}.webp`; IMAGES[`goal_${c}`] = `food/${c === 'italy' ? 'pizza' : c}/goal.webp`; }
for (const k of ['wheel', 'wheel_stand', 'wheel_pointer', 'icon_wheel', 'icon_memory', 'card_back', 'card_front']) IMAGES[`mini_${k}`] = `mini/${k}.webp`;
IMAGES.bg_mini = 'backgrounds/v2/mini.webp';
for (const k of ['road', 'rider', 'cone', 'puddle', 'crate', 'icon_dash', 'pan', 'bone', 'rotten', 'chili_bomb', 'icon_catch', 'icon_stack', 'icon_slice', 'icon_simon', 'tray', 'dough', 'knife']) IMAGES[`arc_${k}`] = `arcade/${k}.webp`;

/** the selected courier's poses; screens that show the other couriers load just their _stand */
export const courierArt = (id: string) => POSES.map((p) => `${id}_${p}`);

/** loaded on demand by the screen that needs them (keeps start-up fast and memory low) */
export const isLazy = (k: string) => /_(happy|sad|stand|ride)$/.test(k) || /^(arc_|bg_(?!main_menu|gameplay_header)|rl_|mini_wheel|mini_card|cup_|prop_|dish_|pack_|hdr_|coins_|gems_|veh_|int_|lay_|rest_|cprop_|cust_|goal_)/.test(k) || (/^top_/.test(k) && !['top_mushroom', 'top_olive', 'top_pepperoni', 'top_basil', 'top_cheese', 'top_tomato'].includes(k)) || (k.startsWith('ing_') && !['ing_mushroom', 'ing_olive', 'ing_pepperoni', 'ing_basil', 'ing_cheese', 'ing_tomato', 'ing_salt'].includes(k));
