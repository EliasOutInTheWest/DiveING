import { live } from '@/lib/i18n';

// What to take along, for the packing list on the start page. One list per sport of lib/activities.ts.
// Diving has two lists (wetsuit and drysuit), they are in components/landing/GearTools.tsx together with the weights.

export type Packing = {
  items: string[];
  tips: string[]; // good to know before you go
};

export const PACKING: Record<string, Packing> = live({
  snorkeling: {
    items: ['Mask and snorkel', 'Fins', 'Wetsuit, rash guard or snorkel vest', 'Bright cap or surface buoy so boats see you', 'Water shoes', 'Defog', 'Towel, water and sun protection'],
    tips: ['Check wind, waves, tide and current at the spot first.', 'Go with a buddy and stay close to shore.', 'Look, but leave corals and animals alone.'],
  },
  swimming: {
    items: ['Swimsuit and towel', 'Goggles and cap', 'Flip-flops', 'Open water: bright cap and a tow buoy', 'Open water: wetsuit for cold water', 'Water bottle and a snack', 'Coin or lock for the locker'],
    tips: ['Open the spot on the map for waves, tide and current.', 'Never swim alone in open water.', 'Swim along the shore, not straight out.'],
  },
  rowing: {
    items: ['Life jacket', 'Tight clothes that do not catch on the oars', 'Extra dry clothes in a dry bag', 'Water bottle', 'Cap and sunglasses with a strap', 'Phone in a waterproof case, whistle', 'Light when it can get dark'],
    tips: ['Flat water matters most, so check the wind for the next hours.', 'Start against the current and come back with it.', 'Tell somebody when you will be back.'],
  },
  paddling: {
    items: ['Life jacket, worn and closed', 'Paddle and a spare one', 'Spray skirt or leash (board)', 'Dry bag with warm clothes', 'Whistle and phone in a waterproof case', 'Bilge pump or sponge', 'Water, snack and sun protection', 'Map or saved area of the DiveING map'],
    tips: ['Dress for the water, not for the air.', 'Check wind, tide and current before you push off.', 'Plan a place where you can get out early.'],
  },
  surfing: {
    items: ['Board and leash', 'Wetsuit, boots and gloves for cold water', 'Wax for the water temperature', 'Fins and fin key', 'Zinc or sun cream', 'Towel or changing robe', 'Repair tape, water and a snack'],
    tips: ['Look at wave height, period and tide of the spot.', 'Watch the break for ten minutes before you paddle out.', 'Caught in a rip? Do not fight it, paddle to the side.'],
  },
  sailing: {
    items: ['Life jacket', 'Windproof jacket and trousers', 'Shoes with a light sole', 'Sailing gloves', 'Cap and sunglasses with a strap', 'Sun cream, water and snacks', 'VHF radio or phone in a waterproof case', 'Knife or multitool'],
    tips: ['Look at gusts, not only at the wind.', 'Check the tide for harbours and shallow channels.', 'Tell somebody on land your plan.'],
  },
  fishing: {
    items: ['Fishing licence', 'Rod, reel and line', 'Hooks, weights and lures or bait', 'Landing net and pliers', 'Knife and measuring tape', 'Cool bag', 'Rain jacket, cap and polarised sunglasses', 'Bag for your rubbish and old line'],
    tips: ['Check licence, seasons and size limits for your area.', 'The hours around high tide are often the best.', 'On rocks, watch the swell and never turn your back to the sea.'],
  },
  hiking: {
    items: ['Worn-in shoes and good socks', 'Rain jacket and a warm layer', 'Water, more than you think', 'Food and an emergency snack', 'Offline map and full phone, power bank', 'First-aid kit with blister plasters', 'Headlamp', 'Sun protection'],
    tips: ['Look at the forecast hour by hour, thunderstorms often come in the afternoon.', 'Turn around in time, the way back takes long too.', 'Tell somebody your route.'],
  },
  camping: {
    items: ['Tent with all poles and pegs', 'Sleeping bag and mat', 'Stove, fuel and lighter', 'Pot, cup and cutlery', 'Water and food', 'Headlamp and batteries', 'Warm and rain clothes', 'Toiletries and first-aid kit', 'Bags for your rubbish'],
    tips: ['Set the tent up once at home.', 'Check if fires are allowed.', 'Store food away from the tent where there are bears.'],
  },
  biking: {
    items: ['Helmet', 'Gloves and glasses', 'Spare tube, tyre levers and pump', 'Multitool and quick link', 'Lights, front and back', 'Water and snacks', 'Rain or wind jacket', 'Lock'],
    tips: ['Check brakes and tyre pressure before you start.', 'Ride the trail once slowly before you go fast.', 'Look at the rain of the last days, wet trails get damaged.'],
  },
  climbing: {
    items: ['Harness and helmet', 'Climbing shoes', 'Belay device and locking carabiner', 'Rope, long enough for the route', 'Quickdraws and slings', 'Chalk bag', 'Topo or guidebook', 'Tape, water and a snack'],
    tips: ['Check each other before every climb: knot, harness, belay device.', 'Tie a knot in the end of the rope.', 'Wet sandstone breaks, give it time to dry.'],
  },
  running: {
    items: ['Running shoes that fit the ground', 'Socks without seams', 'Clothes for ten degrees warmer than it is', 'Water or a flask', 'Phone and key', 'Headlamp or reflector in the dark', 'Snack for more than an hour'],
    tips: ['Warm up for five minutes.', 'In summer, run early or late.', 'Tracks can be closed for clubs, look at the opening hours.'],
  },
  skiing: {
    items: ['Skis or board, boots and poles', 'Helmet and goggles', 'Warm layers and a waterproof jacket', 'Gloves and a spare pair', 'Lift pass', 'Sun cream and lip balm', 'Snack and water', 'Off the piste: transceiver, shovel and probe'],
    tips: ['Look at snow, wind and visibility for the day.', 'Off the piste, read the avalanche report first.', 'Have the bindings set by a shop.'],
  },
  riding: {
    items: ['Riding helmet', 'Boots with a small heel', 'Riding trousers or leggings without thick seams', 'Gloves', 'Body protector for jumping', 'Hoof pick and brush', 'Water, and a treat for the horse'],
    tips: ['Check the girth again after a few minutes.', 'Tell the stable how much experience you have.', 'Give people on the trail time to see you.'],
  },
  tennis: {
    items: ['Racket, and a spare one', 'New balls (pickleball: paddle and plastic balls)', 'Shoes for the surface', 'Water and a towel', 'Cap or headband', 'Extra shirt and socks', 'Spare grip tape'],
    tips: ['Look at the surface and the lights in the details of the court.', 'Many tennis courts have pickleball lines too, some need your own net.', 'Check if you have to book.'],
  },
  volleyball: {
    items: ['Volleyball (beach or indoor)', 'Knee pads for the hall', 'Net and lines, when the court has none', 'Sunglasses and cap for the beach', 'Sun cream', 'Water and a towel', 'Ball pump'],
    tips: ['Sand gets hot, take sand socks in summer.', 'More than 20 km/h of wind makes the beach game hard.', 'Look at the lights when you play in the evening.'],
  },
  basketball: {
    items: ['Ball for the ground (rubber outside)', 'Shoes with ankle support', 'Water and a towel', 'Extra shirt in another colour for teams', 'Ball pump', 'Tape for fingers'],
    tips: ['Wet asphalt is slippery, wait until it is dry.', 'Look at the lights when you play in the evening.', 'Early in the morning the courts are free.'],
  },
  soccer: {
    items: ['Boots for the ground (grass, turf or hall)', 'Shin pads', 'Ball and pump', 'Two shirts in different colours or bibs', 'Water', 'Cones or something for goals', 'Goalkeeper gloves'],
    tips: ['Check if the field is open to everyone or belongs to a club.', 'No metal studs on artificial grass.', 'Leave the grass alone after heavy rain.'],
  },
  baseball: {
    items: ['Glove', 'Bat and balls', 'Batting helmet', 'Cleats', 'Catcher gear', 'Cap and sun cream', 'Water', 'Bases, when the field has none'],
    tips: ['Oil a new glove and play it in first.', 'Warm up your arm with short throws.', 'Check if the field is booked by a league.'],
  },
  tabletennis: {
    items: ['Two bats', 'Balls, more than one', 'Net, when the table has none', 'Cloth to wipe the table', 'Shoes that grip', 'Water'],
    tips: ['Outside, look for a table behind trees or walls: wind is the enemy.', 'Take outdoor balls, they are a bit heavier.', 'Do not leave your bats in the sun.'],
  },
  golf: {
    items: ['Clubs, 14 at most', 'Balls and tees', 'Glove', 'Golf shoes', 'Pitch fork and ball marker', 'Rain jacket and umbrella', 'Water, snack and sun protection', 'Handicap card, if the course asks for it'],
    tips: ['Book a tee time and be there 20 minutes early.', 'Leave the course at the first thunder.', 'Many clubs have a dress code.'],
  },
  skateboarding: {
    items: ['Board', 'Helmet', 'Knee, elbow and wrist pads', 'Flat shoes that grip', 'Skate tool and spare bearings', 'Water', 'Plasters'],
    tips: ['Wet concrete is slippery, wait until it is dry.', 'Watch the lines of the others before you drop in.', 'Mornings are the quiet time for beginners.'],
  },
  iceskating: {
    items: ['Skates, sharpened', 'Thin warm socks', 'Gloves, also against cuts', 'Helmet for beginners and children', 'Warm layers', 'Blade guards and a cloth to dry them', 'Coin or lock for the locker'],
    tips: ['Check the hours for public skating.', 'Only go on a lake when the local authority says the ice is safe.', 'Bend your knees and fall to the side.'],
  },
}, 'items', 'tips');
